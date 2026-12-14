import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from '../prisma/seed-data.js';

// M3: register, login, the token, and who may do what.
//   users:  1 admin@flower.test (ADMIN), 2 customer@flower.test Sokha, 3 mey@flower.test Mey
//   orders: 1, 2, 4 belong to Sokha; 3 belongs to Mey; 4 is PENDING
describe('Auth, roles and ownership (e2e)', () => {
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
  afterEach(() => app.close());

  const inDays = (n: number) =>
    new Date(Date.now() + n * 86_400_000).toISOString();
  const pickupOrder = () => ({
    deliveryMethod: 'PICKUP',
    scheduledTime: inDays(2),
    items: [{ productId: 1, quantity: 1 }],
  });

  async function login(email: string, password: string): Promise<string> {
    const res = await http
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return `Bearer ${res.body.accessToken}`;
  }
  const loginAdmin = () => login('admin@flower.test', 'admin123');
  const loginSokha = () => login('customer@flower.test', 'customer123');
  const loginMey = () => login('mey@flower.test', 'customer456');

  // ------------------------------------------------------------ register
  describe('POST /auth/register', () => {
    const lina = {
      email: 'Lina@Flower.Test',
      password: 'lina-pass-1',
      fullName: 'Lina Heng',
    };

    it('creates a CUSTOMER (201) without any hash in the answer, who can then log in', async () => {
      const res = await http.post('/auth/register').send(lina).expect(201);
      expect(res.body).toMatchObject({
        id: 4,
        email: 'lina@flower.test',
        role: 'CUSTOMER',
      });
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$argon2/);
      await login('lina@flower.test', 'lina-pass-1');
    });

    it('a client cannot choose its own role (400), and nothing is created', async () => {
      await http
        .post('/auth/register')
        .send({ ...lina, role: 'ADMIN' })
        .expect(400);
      const count = await app.get(PrismaService).user.count();
      expect(count).toBe(3);
    });

    it('a taken email is 409; invalid data is 400', async () => {
      await http
        .post('/auth/register')
        .send({ ...lina, email: 'CUSTOMER@flower.test' })
        .expect(409);
      await http
        .post('/auth/register')
        .send({ email: 'x', password: 'short' })
        .expect(400);
    });
  });

  // --------------------------------------------------------------- login
  describe('POST /auth/login', () => {
    it('returns a token and the public user (200)', async () => {
      const res = await http
        .post('/auth/login')
        .send({ email: 'Customer@Flower.test', password: 'customer123' })
        .expect(200);
      expect(res.body.accessToken.split('.')).toHaveLength(3); // header.payload.signature
      expect(res.body.user).toMatchObject({ id: 2, role: 'CUSTOMER' });
      expect(res.body.user).not.toHaveProperty('passwordHash');
      // The payload is readable by anyone, so it holds no secrets
      const payload = JSON.parse(
        Buffer.from(res.body.accessToken.split('.')[1], 'base64url').toString(),
      );
      expect(payload).toMatchObject({
        sub: 2,
        email: 'customer@flower.test',
        role: 'CUSTOMER',
      });
      expect(payload.exp - payload.iat).toBe(3600);
    });

    it('a wrong password and an unknown email get the same 401 message', async () => {
      const wrong = await http
        .post('/auth/login')
        .send({ email: 'customer@flower.test', password: 'nope-nope' })
        .expect(401);
      const unknown = await http
        .post('/auth/login')
        .send({ email: 'nobody@flower.test', password: 'nope-nope' })
        .expect(401);
      expect(wrong.body.message).toBe('Invalid email or password');
      expect(unknown.body.message).toBe(wrong.body.message);
    });
  });

  // ------------------------------------------------------------ the token
  describe('GET /auth/me and the token', () => {
    it('200 with a valid token, 401 without one', async () => {
      const res = await http
        .get('/auth/me')
        .set('Authorization', await loginMey())
        .expect(200);
      expect(res.body).toMatchObject({ id: 3, fullName: 'Mey Lim' });
      expect(res.body).not.toHaveProperty('passwordHash');
      await http.get('/auth/me').expect(401);
      await http
        .get('/auth/me')
        .set('Authorization', 'Bearer not-a-token')
        .expect(401);
    });

    it('a customer who edits the payload to ADMIN is refused (401): the signature no longer matches', async () => {
      const [header, payload, signature] = (await loginSokha())
        .slice(7)
        .split('.');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
      const forged = Buffer.from(
        JSON.stringify({ ...claims, role: 'ADMIN' }),
      ).toString('base64url');
      const token = `Bearer ${header}.${forged}.${signature}`;
      await http.get('/auth/me').set('Authorization', token).expect(401);
      await http.get('/orders').set('Authorization', token).expect(401);
    });

    it('a token signed with another secret is refused (401)', async () => {
      const fake = await app
        .get(JwtService)
        .signAsync(
          { sub: 1, email: 'admin@flower.test', role: 'ADMIN' },
          { secret: 'a-guessed-secret-a-guessed-secret-123' },
        );
      await http
        .get('/orders')
        .set('Authorization', `Bearer ${fake}`)
        .expect(401);
    });

    it('an expired token is refused (401)', async () => {
      const old = await app
        .get(JwtService)
        .signAsync(
          { sub: 2, email: 'customer@flower.test', role: 'CUSTOMER' },
          { expiresIn: -10 },
        );
      await http
        .get('/auth/me')
        .set('Authorization', `Bearer ${old}`)
        .expect(401);
    });
  });

  // ---------------------------------------------------------------- roles
  describe('roles: 401 without a login, 403 with the wrong role', () => {
    const product = { name: 'Orchid Pot', price: 12.5, category: 'ADD_ON' };

    it('the catalogue is public to read; only the ADMIN may change it', async () => {
      await http.get('/products').expect(200);
      await http.post('/products').send(product).expect(401);
      await http
        .post('/products')
        .set('Authorization', await loginSokha())
        .send(product)
        .expect(403);
      await http
        .patch('/products/1')
        .set('Authorization', await loginSokha())
        .send({ price: 1 })
        .expect(403);
      await http
        .delete('/products/7')
        .set('Authorization', await loginSokha())
        .expect(403);
      await http
        .post('/products')
        .set('Authorization', await loginAdmin())
        .send(product)
        .expect(201);
    });

    it('only the ADMIN may list every user or every order', async () => {
      const sokha = await loginSokha();
      await http.get('/users').set('Authorization', sokha).expect(403);
      await http.get('/orders').set('Authorization', sokha).expect(403);
      await http.get('/orders').expect(401);
      const admin = await loginAdmin();
      await http.get('/users').set('Authorization', admin).expect(200);
      await http.get('/orders').set('Authorization', admin).expect(200);
    });

    it('only the ADMIN may delete orders and users', async () => {
      const sokha = await loginSokha();
      await http.delete('/orders/4').set('Authorization', sokha).expect(403);
      await http.delete('/users/3').set('Authorization', sokha).expect(403);
    });
  });

  // ------------------------------------------------------------ ownership
  describe('ownership: a customer only sees and changes their own data', () => {
    it('GET /orders/my-orders returns only the caller’s orders', async () => {
      const sokha = await http
        .get('/orders/my-orders')
        .set('Authorization', await loginSokha())
        .expect(200);
      expect(sokha.body.map((o: { id: number }) => o.id).sort()).toEqual([
        1, 2, 4,
      ]);
      const mey = await http
        .get('/orders/my-orders?status=COMPLETED')
        .set('Authorization', await loginMey())
        .expect(200);
      expect(mey.body.map((o: { id: number }) => o.id)).toEqual([3]);
      await http.get('/orders/my-orders').expect(401);
    });

    it('my-orders cannot be pointed at another user (userId is 400)', async () => {
      await http
        .get('/orders/my-orders?userId=3')
        .set('Authorization', await loginSokha())
        .expect(400);
    });

    it('IDOR: Sokha cannot read Mey’s order by changing the id (403); a missing order is 404', async () => {
      const sokha = await loginSokha();
      await http.get('/orders/4').set('Authorization', sokha).expect(200); // her own
      await http.get('/orders/3').set('Authorization', sokha).expect(403); // Mey's
      await http.get('/orders/99').set('Authorization', sokha).expect(404);
      await http
        .get('/orders/3')
        .set('Authorization', await loginAdmin())
        .expect(200);
    });

    it('IDOR: a customer cannot read or change another user’s account', async () => {
      const sokha = await loginSokha();
      await http.get('/users/2').set('Authorization', sokha).expect(200);
      await http.get('/users/3').set('Authorization', sokha).expect(403);
      await http
        .patch('/users/3')
        .set('Authorization', sokha)
        .send({ fullName: 'Hacked' })
        .expect(403);
      await http
        .patch('/users/2')
        .set('Authorization', sokha)
        .send({ role: 'ADMIN' })
        .expect(400);
    });

    it('a new order always belongs to the caller, whatever the body says', async () => {
      const mey = await loginMey();
      await http.post('/orders').send(pickupOrder()).expect(401);
      await http
        .post('/orders')
        .set('Authorization', mey)
        .send({ ...pickupOrder(), userId: 2 })
        .expect(400);
      const res = await http
        .post('/orders')
        .set('Authorization', mey)
        .send(pickupOrder())
        .expect(201);
      expect(res.body.userId).toBe(3);
    });

    it('a customer may cancel their own order, but not move it forward or touch someone else’s', async () => {
      const sokha = await loginSokha();
      const mey = await loginMey();
      await http
        .patch('/orders/4')
        .set('Authorization', sokha)
        .send({ status: 'PREPARING' })
        .expect(403);
      await http
        .patch('/orders/4')
        .set('Authorization', mey)
        .send({ status: 'CANCELLED' })
        .expect(403);
      const res = await http
        .patch('/orders/4')
        .set('Authorization', sokha)
        .send({ status: 'CANCELLED' })
        .expect(200);
      expect(res.body.status).toBe('CANCELLED');
      // A COMPLETED order cannot be cancelled: the normal status rule still applies (409)
      await http
        .patch('/orders/1')
        .set('Authorization', sokha)
        .send({ status: 'CANCELLED' })
        .expect(409);
    });

    it('the ADMIN moves any order forward', async () => {
      const res = await http
        .patch('/orders/4')
        .set('Authorization', await loginAdmin())
        .send({ status: 'PREPARING' })
        .expect(200);
      expect(res.body.status).toBe('PREPARING');
    });
  });
});
