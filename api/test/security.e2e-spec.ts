import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProductsService } from '../src/products/products.service.js';
import { resetDatabase } from '../prisma/seed-data.js';

// Week 9 security checklist, run on Petal: one test per attack (see docs/AUDIT.md).
describe('Security (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
    await resetDatabase(app.get(PrismaService));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    return app.close();
  });

  describe('A03 Injection', () => {
    it.each(["' OR '1'='1", "x' OR 1=1) --", 'x\'); DROP TABLE "Product"; --'])(
      'a product search for %j is just text: 200 and no products',
      async (search) => {
        const res = await http.get('/products').query({ search }).expect(200);
        expect(res.body).toEqual([]);
      },
    );

    it('the tables are still there afterwards', async () => {
      await http
        .get('/products')
        .query({ search: 'x\'); DROP TABLE "Product"; --' });
      expect((await http.get('/products').expect(200)).body).toHaveLength(10);
    });
  });

  describe('A02 Sensitive data exposure', () => {
    it('no response contains a password hash', async () => {
      const login = await http
        .post('/auth/login')
        .send({ email: 'admin@flower.test', password: 'admin123' })
        .expect(200);
      const auth = `Bearer ${login.body.accessToken}`;
      const bodies = [
        login.body,
        (await http.get('/auth/me').set('Authorization', auth).expect(200))
          .body,
        (await http.get('/users').set('Authorization', auth).expect(200)).body,
        (await http.get('/users/2').set('Authorization', auth).expect(200))
          .body,
        (
          await http
            .post('/auth/register')
            .send({
              email: 'new@flower.test',
              password: 'new-pass-123',
              fullName: 'New One',
            })
            .expect(201)
        ).body,
      ];
      for (const body of bodies) {
        expect(JSON.stringify(body)).not.toMatch(/passwordHash|\$argon2/);
      }
    });

    it('an unexpected error returns a plain 500, without the message or stack', async () => {
      vi.spyOn(app.get(ProductsService), 'findAll').mockRejectedValue(
        new Error('connect ECONNREFUSED db.internal:5432 user=flower'),
      );
      const res = await http.get('/products').expect(500);
      expect(res.body).toEqual({
        statusCode: 500,
        message: 'Internal server error',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|stack|flower/);
    });
  });

  describe('A07 Authentication failures', () => {
    it('the 6th login attempt in a minute gets 429 Too Many Requests', async () => {
      const guess = { email: 'customer@flower.test', password: 'wrong-guess' };
      for (let i = 0; i < 5; i++) {
        await http.post('/auth/login').send(guess).expect(401);
      }
      await http.post('/auth/login').send(guess).expect(429);
      // Even the right password is refused until the minute is over
      await http
        .post('/auth/login')
        .send({ ...guess, password: 'customer123' })
        .expect(429);
    });

    it('register is limited too (mass account creation)', async () => {
      for (let i = 0; i < 5; i++) {
        await http
          .post('/auth/register')
          .send({
            email: `bot${i}@spam.test`,
            password: 'bot-pass-123',
            fullName: 'Bot',
          })
          .expect(201);
      }
      await http
        .post('/auth/register')
        .send({
          email: 'bot9@spam.test',
          password: 'bot-pass-123',
          fullName: 'Bot',
        })
        .expect(429);
    });

    it('browsing the catalogue is not rate limited', async () => {
      for (let i = 0; i < 10; i++) await http.get('/products').expect(200);
    });
  });

  describe('A05 Security misconfiguration', () => {
    it('sends security headers and hides the framework', async () => {
      const res = await http.get('/products').expect(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['content-security-policy']).toContain(
        "default-src 'self'",
      );
      expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('CORS: only our Vue app may read responses in a browser', async () => {
      const evil = await http
        .get('/products')
        .set('Origin', 'https://evil.example')
        .expect(200);
      expect(evil.headers['access-control-allow-origin']).toBeUndefined();
      const ours = await http
        .get('/products')
        .set('Origin', 'http://localhost:5173')
        .expect(200);
      expect(ours.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173',
      );
    });
  });
});
