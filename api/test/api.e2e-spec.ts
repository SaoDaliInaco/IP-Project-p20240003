import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/setup.js';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from '../prisma/seed-data.js';

// These tests send real HTTP requests to the app, like curl or the Vue app would.
// Since M3 the writing routes need a login: `admin` and `sokha` send a token.
// Login itself, 401/403 and ownership are tested in auth.e2e-spec.ts.
// They run against the flower_shop_test database (see .env.test), which is reset
// to the seed data before every test: 3 users, 10 products, 4 orders.
//   users:    1 admin, 2 Sokha (customer, has orders), 3 Mey (customer, one order)
//   products: 1-5 bouquets, 6-8 single stems, 9-10 add-ons; 1, 2, 3, 6 and 10 are ordered
//   orders:   1 COMPLETED, 2 COMPLETED, 3 COMPLETED, 4 PENDING
describe('Petal API (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let prisma: PrismaService;
  // Logged-in clients (M3): every request sends Authorization: Bearer <token>
  let admin: Client; // user 1, ADMIN
  let sokha: Client; // user 2, CUSTOMER

  type Client = Record<
    'get' | 'post' | 'patch' | 'delete',
    (url: string) => request.Test
  >;
  function as(token: string): Client {
    const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`);
    return {
      get: (url) => auth(http.get(url)),
      post: (url) => auth(http.post(url)),
      patch: (url) => auth(http.patch(url)),
      delete: (url) => auth(http.delete(url)),
    };
  }
  // Signed with the app's own JwtService, like POST /auth/login does (and no rate limit)
  async function tokenFor(
    id: number,
    email: string,
    role: 'ADMIN' | 'CUSTOMER',
  ) {
    return app.get(JwtService).signAsync({ sub: id, email, role });
  }

  async function startApp(): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    http = request(app.getHttpServer());
    prisma = app.get(PrismaService);
    admin = as(await tokenFor(1, 'admin@flower.test', 'ADMIN'));
    sokha = as(await tokenFor(2, 'customer@flower.test', 'CUSTOMER'));
  }

  beforeEach(async () => {
    await startApp();
    await resetDatabase(prisma);
  });
  afterEach(() => app.close());

  // Tests must not break when the calendar moves on, so dates are relative to now
  const inDays = (n: number) =>
    new Date(Date.now() + n * 86_400_000).toISOString();

  // ---------------------------------------------------------------- users
  describe('users', () => {
    const newUser = {
      email: 'Lina@Flower.Test',
      password: 'lina-pass-1',
      fullName: 'Lina Heng',
    };

    it('GET /users returns every user, and never a password or hash', async () => {
      const res = await admin
        .get('/users')
        .expect(200)
        .expect('Content-Type', /json/);
      expect(res.body).toHaveLength(3);
      for (const user of res.body) {
        expect(user).not.toHaveProperty('passwordHash');
        expect(user).not.toHaveProperty('password');
      }
    });

    it('GET /users/2 returns one user; unknown ids are 404; bad ids are 400', async () => {
      const res = await admin.get('/users/2').expect(200);
      expect(res.body).toMatchObject({
        id: 2,
        email: 'customer@flower.test',
        role: 'CUSTOMER',
      });
      await admin.get('/users/99').expect(404);
      await admin.get('/users/abc').expect(400);
    });

    it('POST /users creates a CUSTOMER: 201, email in lower case, no hash in the answer', async () => {
      const res = await admin.post('/users').send(newUser).expect(201);
      expect(res.body).toMatchObject({
        id: 4,
        email: 'lina@flower.test',
        role: 'CUSTOMER',
      });
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('stores an Argon2 hash, not the password', async () => {
      await admin.post('/users').send(newUser).expect(201);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: 4 } });
      expect(row.passwordHash).not.toBe(newUser.password);
      expect(row.passwordHash.startsWith('$argon2')).toBe(true);
      expect(await argon2.verify(row.passwordHash, newUser.password)).toBe(
        true,
      );
    });

    it('POST /users with invalid data is 400 with a message per problem', async () => {
      const res = await admin
        .post('/users')
        .send({ email: 'nope', password: 'short', fullName: 'A' })
        .expect(400);
      expect(res.body.message).toHaveLength(3);
    });

    it('POST /users refuses a role: a client cannot make itself ADMIN', () =>
      admin
        .post('/users')
        .send({ ...newUser, role: 'ADMIN' })
        .expect(400));

    it('POST /users with a taken email is 409, whatever the letter case', async () => {
      await admin
        .post('/users')
        .send({ ...newUser, email: 'CUSTOMER@flower.test' })
        .expect(409);
    });

    it('PATCH /users/2 changes only the fields sent; a taken email is 409', async () => {
      const res = await sokha
        .patch('/users/2')
        .send({ fullName: 'Sokha C.' })
        .expect(200);
      expect(res.body).toMatchObject({
        fullName: 'Sokha C.',
        email: 'customer@flower.test',
      });
      await sokha
        .patch('/users/2')
        .send({ email: 'mey@flower.test' })
        .expect(409);
      await sokha.patch('/users/2').send({ fullName: 'S' }).expect(400);
      await admin.patch('/users/99').send({ fullName: 'Nobody' }).expect(404);
    });

    it('PATCH /users/2 with a password stores a new hash', async () => {
      await sokha
        .patch('/users/2')
        .send({ password: 'brand-new-pass' })
        .expect(200);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: 2 } });
      expect(await argon2.verify(row.passwordHash, 'brand-new-pass')).toBe(
        true,
      );
    });

    it('DELETE /users/:id is 204 with no body, then 404', async () => {
      await admin.delete('/users/1').expect(204).expect('');
      await admin.get('/users/1').expect(404);
    });

    it('DELETE /users/2 is 409: the user still has orders', () =>
      admin.delete('/users/2').expect(409));
  });

  // ------------------------------------------------------------- products
  describe('products', () => {
    const newProduct = { name: 'Orchid Pot', price: 12.5, category: 'ADD_ON' };

    it('GET /products returns all products, with filters', async () => {
      const all = await http
        .get('/products')
        .expect(200)
        .expect('Content-Type', /json/);
      expect(all.body).toHaveLength(10);
      expect(
        (await http.get('/products?category=BOUQUET').expect(200)).body,
      ).toHaveLength(5);
      expect(
        (await http.get('/products?isAvailable=true').expect(200)).body,
      ).toHaveLength(10);
      expect(
        (await http.get('/products?isAvailable=false').expect(200)).body,
      ).toHaveLength(0);
    });

    it('GET /products?search= looks in the name and the description, ignoring case', async () => {
      const res = await http.get('/products?search=ROSE').expect(200);
      expect(res.body.map((p: { name: string }) => p.name)).toEqual([
        'Blush Garden Bouquet',
        'Everlasting Dried Bouquet',
        'Single Rose Stem',
      ]);
    });

    it('bad filters are 400', async () => {
      await http.get('/products?category=TREE').expect(400);
      await http.get('/products?isAvailable=maybe').expect(400);
    });

    it('the price is a JSON number, the shape the Vue app expects', async () => {
      const res = await http.get('/products/3').expect(200);
      expect(res.body).toMatchObject({
        name: 'Sunrise Tulip Bunch',
        price: 18.5,
      });
      expect(typeof res.body.price).toBe('number');
      expect(res.body.materials).toContain('Twine');
    });

    it('unknown ids are 404; bad ids are 400', async () => {
      await http.get('/products/99').expect(404);
      await http.get('/products/abc').expect(400);
    });

    it('POST /products creates: 201 with the new product and its defaults', async () => {
      const res = await admin.post('/products').send(newProduct).expect(201);
      expect(res.body).toMatchObject({
        id: 11,
        name: 'Orchid Pot',
        price: 12.5,
        isAvailable: true,
        materials: [],
      });
      await http.get('/products/11').expect(200);
    });

    it('POST /products with invalid data is 400 with a message per problem', async () => {
      const res = await admin
        .post('/products')
        .send({ name: 'A', price: 0, category: 'TREE' })
        .expect(400);
      expect(res.body.message).toHaveLength(3);
      await admin
        .post('/products')
        .send({ ...newProduct, price: 1.234 })
        .expect(400);
    });

    it('POST /products refuses fields the client may not set (id)', () =>
      admin
        .post('/products')
        .send({ ...newProduct, id: 50 })
        .expect(400));

    it('PATCH /products/1 changes only the fields sent', async () => {
      const res = await admin
        .patch('/products/1')
        .send({ price: 25.5, isAvailable: false })
        .expect(200);
      expect(res.body).toMatchObject({
        price: 25.5,
        isAvailable: false,
        name: 'Blush Garden Bouquet',
      });
      await admin.patch('/products/1').send({ price: -1 }).expect(400);
      await admin.patch('/products/99').send({ price: 5 }).expect(404);
    });

    it('DELETE /products/7 is 204 with no body, then 404', async () => {
      await admin.delete('/products/7').expect(204).expect('');
      await http.get('/products/7').expect(404);
    });

    it('DELETE /products/1 is 409: it is part of an order, hide it instead', async () => {
      const res = await admin.delete('/products/1').expect(409);
      expect(res.body.message).toContain('isAvailable');
    });
  });

  // --------------------------------------------------------------- orders
  describe('orders', () => {
    // No userId: the order belongs to the logged-in user (Sokha, id 2)
    const newOrder = () => ({
      deliveryMethod: 'PICKUP',
      scheduledTime: inDays(3),
      items: [
        {
          productId: 1,
          quantity: 2,
          wrappingColor: 'Lavender',
          ribbonColor: 'Navy',
          cardType: 'PREMIUM',
          customNote: 'For Dara',
        },
      ],
    });

    it('GET /orders returns every order with its items, sorted by scheduled time', async () => {
      const res = await admin
        .get('/orders')
        .expect(200)
        .expect('Content-Type', /json/);
      expect(res.body.map((o: { id: number }) => o.id)).toEqual([2, 3, 1, 4]);
      expect(Array.isArray(res.body[0].orderItems)).toBe(true);
      expect(typeof res.body[0].totalPrice).toBe('number');
    });

    it('GET /orders filters by user and by status', async () => {
      expect(
        (await admin.get('/orders?userId=3').expect(200)).body,
      ).toHaveLength(1);
      expect(
        (await admin.get('/orders?userId=2&status=PENDING').expect(200)).body,
      ).toHaveLength(1);
      await admin.get('/orders?userId=abc').expect(400);
      await admin.get('/orders?status=LOST').expect(400);
    });

    it('GET /orders/1 returns one order with prices calculated by the server', async () => {
      const res = await admin.get('/orders/1').expect(200);
      // Blush Garden Bouquet 24.00 + white ribbon 1.50 + standard card 1.00
      expect(res.body).toMatchObject({
        userId: 2,
        status: 'COMPLETED',
        totalPrice: 26.5,
      });
      expect(res.body.orderItems[0]).toMatchObject({
        productId: 1,
        unitPrice: 26.5,
        customNote: 'Happy birthday, Mom!',
      });
      await admin.get('/orders/99').expect(404);
      await admin.get('/orders/abc').expect(400);
    });

    it('POST /orders creates: 201, PENDING, items stored, the total calculated by the server', async () => {
      const body = newOrder();
      body.items.push({
        productId: 6,
        quantity: 3,
        ribbonColor: 'Pink',
      } as never); // a single stem
      const res = await sokha.post('/orders').send(body).expect(201);
      expect(res.body).toMatchObject({
        id: 5,
        userId: 2,
        status: 'PENDING',
        deliveryAddress: null,
      });
      // bouquet: 24 + 1.50 + 2.50 = 28.00 x 2 = 56.00; stem: 3.00 x 3 = 9.00
      expect(res.body.totalPrice).toBe(65);
      expect(res.body.orderItems).toHaveLength(2);
      expect(res.body.orderItems[0]).toMatchObject({
        unitPrice: 28,
        wrappingColor: 'Lavender',
        cardType: 'PREMIUM',
      });
      // a stem cannot be customised: the ribbon the client sent is ignored
      expect(res.body.orderItems[1]).toMatchObject({
        unitPrice: 3,
        ribbonColor: '-',
        cardType: 'NONE',
      });
      await admin.get('/orders/5').expect(200);
    });

    it('a DELIVERY order needs an address; a PICKUP order stores none', async () => {
      const delivery = { ...newOrder(), deliveryMethod: 'DELIVERY' };
      await sokha.post('/orders').send(delivery).expect(400);
      const ok = await sokha
        .post('/orders')
        .send({ ...delivery, deliveryAddress: '12 Street 240' })
        .expect(201);
      expect(ok.body.deliveryAddress).toBe('12 Street 240');
      const pickup = await sokha
        .post('/orders')
        .send({ ...newOrder(), deliveryAddress: 'ignored street' })
        .expect(201);
      expect(pickup.body.deliveryAddress).toBeNull();
    });

    it('POST /orders with invalid data is 400', async () => {
      const bad = (patch: object) =>
        sokha
          .post('/orders')
          .send({ ...newOrder(), ...patch })
          .expect(400);
      await bad({ items: [] });
      await bad({ scheduledTime: 'tomorrow' });
      await bad({ scheduledTime: '2020-01-01T10:00:00.000Z' }); // in the past
      await bad({ deliveryMethod: 'DRONE' });
      await bad({ items: [{ productId: 1, quantity: 21 }] });
      await bad({
        items: [{ productId: 1, quantity: 1, ribbonColor: 'Green' }],
      });
      await bad({
        items: [{ productId: 1, quantity: 1, customNote: 'No card!' }],
      }); // a note needs a card
    });

    it('POST /orders refuses fields the client may not set (userId, status, totalPrice, unitPrice)', async () => {
      await sokha
        .post('/orders')
        .send({ ...newOrder(), totalPrice: 1 })
        .expect(400);
      await sokha
        .post('/orders')
        .send({ ...newOrder(), status: 'READY' })
        .expect(400);
      const body = newOrder();
      (body.items[0] as Record<string, unknown>).unitPrice = 1;
      await sokha.post('/orders').send(body).expect(400);
    });

    it('POST /orders is 404 for an unknown product, and creates nothing', async () => {
      await sokha
        .post('/orders')
        .send({ ...newOrder(), userId: 3 }) // cannot order for someone else
        .expect(400);
      const body = newOrder();
      body.items.push({ productId: 99, quantity: 1 } as never);
      await sokha.post('/orders').send(body).expect(404);
      expect((await admin.get('/orders')).body).toHaveLength(4);
    });

    it('POST /orders is 409 for a product that is not available', async () => {
      await admin.patch('/products/1').send({ isAvailable: false }).expect(200);
      await sokha.post('/orders').send(newOrder()).expect(409);
    });

    it('PATCH /orders/4 moves the status forward: PENDING, PREPARING, READY, COMPLETED', async () => {
      for (const status of ['PREPARING', 'READY', 'COMPLETED']) {
        const res = await admin.patch('/orders/4').send({ status }).expect(200);
        expect(res.body.status).toBe(status);
      }
    });

    it('PATCH /orders/:id is 409 for a move that is not allowed', async () => {
      await admin.patch('/orders/4').send({ status: 'READY' }).expect(409); // cannot skip PREPARING
      await admin.patch('/orders/1').send({ status: 'PREPARING' }).expect(409); // COMPLETED is final
      await admin.patch('/orders/4').send({ status: 'PENDING' }).expect(409); // not even to itself
    });

    it('PATCH /orders/:id is 400 for an invalid body and 404 for an unknown order', async () => {
      await admin.patch('/orders/4').send({ status: 'LOST' }).expect(400);
      await admin.patch('/orders/4').send({}).expect(400);
      await admin
        .patch('/orders/4')
        .send({ status: 'PREPARING', totalPrice: 0 })
        .expect(400);
      await admin.patch('/orders/99').send({ status: 'PREPARING' }).expect(404);
    });

    it('DELETE /orders/1 is 204 with no body, then 404, and its items are deleted too', async () => {
      await admin.delete('/orders/1').expect(204).expect('');
      await admin.get('/orders/1').expect(404);
      expect(await prisma.orderItem.count({ where: { orderId: 1 } })).toBe(0);
      await admin.delete('/orders/1').expect(404);
    });

    it('data survives a server restart', async () => {
      await sokha.post('/orders').send(newOrder()).expect(201);
      await app.close();
      await startApp();
      await admin.get('/orders/5').expect(200);
    });
  });

  // --------------------------------------------------------- error format
  describe('error JSON', () => {
    it('every error has statusCode, message and error', async () => {
      const responses = [
        await http.get('/products/99').expect(404), // not found
        await admin.post('/users').send({}).expect(400), // validation
        await admin.delete('/users/2').expect(409), // conflict
        await http.get('/nothing-here').expect(404), // unknown route
        await admin
          .post('/products')
          .set('Content-Type', 'application/json')
          .send('{ not json')
          .expect(400),
      ];
      for (const res of responses) {
        expect(res.body).toEqual({
          statusCode: res.status,
          message: expect.anything(),
          error: expect.any(String),
        });
      }
    });

    it('a validation error lists one message per problem; the others use one text', async () => {
      const validation = await admin.post('/users').send({}).expect(400);
      expect(Array.isArray(validation.body.message)).toBe(true);
      const notFound = await admin.get('/users/99').expect(404);
      expect(typeof notFound.body.message).toBe('string');
    });
  });
});
