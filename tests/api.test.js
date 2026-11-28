'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');
const { adapters, freshRepo, GURUGRAM, MUMBAI } = require('./helpers');

describe.each(adapters)('API on %s repository', (_name, makeRepo) => {
  let repo;
  let app;

  beforeAll(async () => {
    repo = await makeRepo();
    app = createApp(async () => repo);
  });

  beforeEach(async () => {
    await freshRepo(repo);
  });

  afterAll(async () => {
    await repo.close();
  });

  async function cartWith(items) {
    const { body: cart } = await request(app).post('/carts').expect(201);
    for (const item of items) {
      await request(app).put(`/carts/${cart.id}/items`).send(item).expect(200);
    }
    return cart.id;
  }

  describe('health and errors', () => {
    test('GET /health reports the store kind', async () => {
      const res = await request(app).get('/health').expect(200);
      expect(res.body).toEqual({ status: 'ok', store: repo.kind });
    });

    test('every response carries a request id, and a valid incoming one is echoed', async () => {
      const res = await request(app).get('/health').set('x-request-id', 'abc-123');
      expect(res.headers['x-request-id']).toBe('abc-123');
      const res2 = await request(app).get('/health');
      expect(res2.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    test('unknown routes return a JSON 404', async () => {
      const res = await request(app).get('/nope').expect(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    test('malformed JSON returns 400 BAD_JSON', async () => {
      const res = await request(app).post('/orders').set('content-type', 'application/json').send('{bad').expect(400);
      expect(res.body.error.code).toBe('BAD_JSON');
    });

    test('GET / serves the API explorer page', async () => {
      const res = await request(app).get('/').expect(200);
      expect(res.headers['content-type']).toMatch(/html/);
      expect(res.text).toContain('Quick-Commerce Order API');
    });
  });

  describe('catalog', () => {
    test('lists all products sorted by name with a total', async () => {
      const res = await request(app).get('/products?limit=100').expect(200);
      expect(res.body.total).toBe(12);
      const names = res.body.items.map((p) => p.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
      expect(res.body.items[0]).toHaveProperty('id');
      expect(res.body.items[0]).not.toHaveProperty('_id');
    });

    test('filters by category and age group', async () => {
      const res = await request(app).get('/products?category=toys&ageGroup=1-3y').expect(200);
      expect(res.body.items.map((p) => p.id).sort()).toEqual(['p-shape-sorter', 'p-stacking-cups']);
    });

    test('searches names case-insensitively', async () => {
      const res = await request(app).get('/products?q=DIAPER').expect(200);
      expect(res.body.total).toBe(2);
    });

    test('search input is treated as text, not a regex', async () => {
      const res = await request(app).get('/products?q=.*').expect(200);
      expect(res.body.total).toBe(0);
    });

    test('paginates with limit and skip', async () => {
      const first = await request(app).get('/products?limit=5&skip=0').expect(200);
      const second = await request(app).get('/products?limit=5&skip=5').expect(200);
      expect(first.body.items).toHaveLength(5);
      expect(second.body.items).toHaveLength(5);
      expect(first.body.items[0].id).not.toBe(second.body.items[0].id);
    });

    test('rejects unknown filters values', async () => {
      await request(app).get('/products?category=cars').expect(400);
      await request(app).get('/products?limit=1000').expect(400);
    });

    test('gets one product, 404 for a missing one', async () => {
      const res = await request(app).get('/products/p-wipes').expect(200);
      expect(res.body.stock).toBe(50);
      await request(app).get('/products/missing').expect(404);
    });

    test('creates a product and refuses a duplicate id', async () => {
      const body = { id: 'p-teether', name: 'Silicone Teether', category: 'toys', ageGroup: '0-6m', price: 24900, stock: 10 };
      const res = await request(app).post('/products').send(body).expect(201);
      expect(res.headers.location).toBe('/products/p-teether');
      await request(app).post('/products').send(body).expect(409);
    });

    test('validates a new product and lists every problem', async () => {
      const res = await request(app).post('/products').send({ id: 'X', price: -1 }).expect(400);
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('carts', () => {
    test('adds, updates and removes items', async () => {
      const id = await cartWith([{ productId: 'p-wipes', qty: 2 }]);
      let res = await request(app).put(`/carts/${id}/items`).send({ productId: 'p-wipes', qty: 3 }).expect(200);
      expect(res.body.items).toEqual([{ productId: 'p-wipes', qty: 3 }]);
      res = await request(app).put(`/carts/${id}/items`).send({ productId: 'p-wipes', qty: 0 }).expect(200);
      expect(res.body.items).toEqual([]);
      res = await request(app).get(`/carts/${id}`).expect(200);
      expect(res.body.status).toBe('OPEN');
    });

    test('rejects more than the available stock', async () => {
      const { body: cart } = await request(app).post('/carts').expect(201);
      const res = await request(app).put(`/carts/${cart.id}/items`).send({ productId: 'p-sipper', qty: 2 }).expect(409);
      expect(res.body.error).toMatchObject({ code: 'OUT_OF_STOCK', details: { available: 1 } });
    });

    test('rejects bad quantities and unknown products', async () => {
      const { body: cart } = await request(app).post('/carts').expect(201);
      await request(app).put(`/carts/${cart.id}/items`).send({ productId: 'p-wipes', qty: 1.5 }).expect(400);
      await request(app).put(`/carts/${cart.id}/items`).send({ productId: 'p-wipes', qty: 21 }).expect(400);
      await request(app).put(`/carts/${cart.id}/items`).send({ productId: 'nope', qty: 1 }).expect(404);
      await request(app).put('/carts/nope/items').send({ productId: 'p-wipes', qty: 1 }).expect(404);
    });
  });

  describe('orders', () => {
    test('places an order, reserves stock and totals in paise', async () => {
      const cartId = await cartWith([
        { productId: 'p-wipes', qty: 2 },
        { productId: 'p-board-book', qty: 1 }
      ]);
      const res = await request(app).post('/orders').send({ cartId, ...GURUGRAM }).expect(201);
      expect(res.body.status).toBe('PLACED');
      expect(res.body.totalPaise).toBe(2 * 39900 + 19900);
      expect(res.body.store).toMatchObject({ id: 's-ggn-29', serviceable: true });
      expect(res.body.store.etaMinutes).toBeGreaterThan(0);

      expect((await request(app).get('/products/p-wipes')).body.stock).toBe(48);
      expect((await request(app).get('/products/p-board-book')).body.stock).toBe(34);
      expect((await request(app).get(`/carts/${cartId}`)).body.status).toBe('ORDERED');
      expect((await request(app).get(`/orders/${res.body.id}`)).body.id).toBe(res.body.id);
    });

    test('a cart can only be ordered once', async () => {
      const cartId = await cartWith([{ productId: 'p-wipes', qty: 1 }]);
      await request(app).post('/orders').send({ cartId }).expect(201);
      const res = await request(app).post('/orders').send({ cartId }).expect(409);
      expect(res.body.error.code).toBe('CART_CLOSED');
      await request(app).put(`/carts/${cartId}/items`).send({ productId: 'p-wipes', qty: 2 }).expect(409);
    });

    test('rolls back earlier lines when a later line is out of stock', async () => {
      const cartA = await cartWith([{ productId: 'p-sipper', qty: 1 }]);
      const cartB = await cartWith([
        { productId: 'p-wipes', qty: 5 },
        { productId: 'p-sipper', qty: 1 }
      ]);
      await request(app).post('/orders').send({ cartId: cartA }).expect(201);

      const res = await request(app).post('/orders').send({ cartId: cartB }).expect(409);
      expect(res.body.error).toMatchObject({ code: 'OUT_OF_STOCK', details: { productId: 'p-sipper', available: 0 } });
      expect((await request(app).get('/products/p-wipes')).body.stock).toBe(50);
      expect((await request(app).get(`/carts/${cartB}`)).body.status).toBe('OPEN');
    });

    test('refuses locations no store delivers to, without touching stock', async () => {
      const cartId = await cartWith([{ productId: 'p-wipes', qty: 1 }]);
      const res = await request(app).post('/orders').send({ cartId, ...MUMBAI }).expect(409);
      expect(res.body.error.code).toBe('NOT_SERVICEABLE');
      expect((await request(app).get('/products/p-wipes')).body.stock).toBe(50);
      expect((await request(app).get(`/carts/${cartId}`)).body.status).toBe('OPEN');
    });

    test('rejects empty carts, missing carts and bad input', async () => {
      const { body: cart } = await request(app).post('/carts').expect(201);
      await request(app).post('/orders').send({ cartId: cart.id }).expect(400);
      await request(app).post('/orders').send({ cartId: 'cart_missing' }).expect(404);
      await request(app).post('/orders').send({}).expect(400);
      await request(app).post('/orders').send({ cartId: cart.id, lat: 200, lng: 0 }).expect(400);
    });

    test('cancelling returns stock once and cannot be repeated', async () => {
      const cartId = await cartWith([{ productId: 'p-building-blocks', qty: 2 }]);
      const { body: order } = await request(app).post('/orders').send({ cartId }).expect(201);
      expect((await request(app).get('/products/p-building-blocks')).body.stock).toBe(4);

      const res = await request(app).post(`/orders/${order.id}/cancel`).expect(200);
      expect(res.body.status).toBe('CANCELLED');
      expect((await request(app).get('/products/p-building-blocks')).body.stock).toBe(6);

      const again = await request(app).post(`/orders/${order.id}/cancel`).expect(409);
      expect(again.body.error.code).toBe('INVALID_STATE');
      expect((await request(app).get('/products/p-building-blocks')).body.stock).toBe(6);
      await request(app).post('/orders/ord_missing/cancel').expect(404);
    });
  });

  describe('stores', () => {
    test('returns the k nearest stores, nearest first', async () => {
      const res = await request(app).get(`/stores/nearest?lat=${GURUGRAM.lat}&lng=${GURUGRAM.lng}&k=3`).expect(200);
      const d = res.body.items.map((s) => s.distanceKm);
      expect(res.body.items).toHaveLength(3);
      expect(res.body.items[0].id).toBe('s-ggn-29');
      expect(d).toEqual([...d].sort((a, b) => a - b));
    });

    test('marks far-away stores as not serviceable', async () => {
      const res = await request(app).get(`/stores/nearest?lat=${MUMBAI.lat}&lng=${MUMBAI.lng}&k=1`).expect(200);
      expect(res.body.items[0].serviceable).toBe(false);
    });

    test('requires valid coordinates', async () => {
      await request(app).get('/stores/nearest').expect(400);
      await request(app).get('/stores/nearest?lat=abc&lng=77').expect(400);
    });
  });

  describe('demo reset', () => {
    test('restores seed data only in demo mode', async () => {
      const cartId = await cartWith([{ productId: 'p-sipper', qty: 1 }]);
      await request(app).post('/orders').send({ cartId }).expect(201);
      const res = await request(app).post('/demo/reset');
      if (repo.kind === 'memory') {
        expect(res.status).toBe(200);
        expect((await request(app).get('/products/p-sipper')).body.stock).toBe(1);
      } else {
        expect(res.status).toBe(403);
      }
    });
  });
});
