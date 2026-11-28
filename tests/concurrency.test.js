'use strict';

const request = require('supertest');
const { createApp } = require('../src/app');
const { createOrderService, createCartService } = require('../src/services/orders');
const { adapters, freshRepo } = require('./helpers');

describe.each(adapters)('concurrent checkout on %s repository', (_name, makeRepo) => {
  let repo;

  beforeAll(async () => {
    repo = await makeRepo();
  });

  beforeEach(async () => {
    await freshRepo(repo);
  });

  afterAll(async () => {
    await repo.close();
  });

  test('20 parallel orders for the last unit: exactly one wins, stock never goes negative', async () => {
    const carts = createCartService(repo);
    const orders = createOrderService(repo);

    const cartIds = [];
    for (let i = 0; i < 20; i++) {
      const cart = await carts.create();
      await carts.setItem(cart._id, { productId: 'p-sipper', qty: 1 });
      cartIds.push(cart._id);
    }

    const results = await Promise.allSettled(cartIds.map((cartId) => orders.place({ cartId })));
    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');

    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(19);
    lost.forEach((r) => expect(r.reason.code).toBe('OUT_OF_STOCK'));
    expect((await repo.products.get('p-sipper')).stock).toBe(0);
  });

  test('parallel orders over HTTP never sell more than the stock', async () => {
    const app = createApp(async () => repo);
    // p-building-blocks has 6 units; 10 carts each want 1.
    const cartIds = [];
    for (let i = 0; i < 10; i++) {
      const { body } = await request(app).post('/carts');
      await request(app).put(`/carts/${body.id}/items`).send({ productId: 'p-building-blocks', qty: 1 });
      cartIds.push(body.id);
    }
    const responses = await Promise.all(cartIds.map((cartId) => request(app).post('/orders').send({ cartId })));
    const codes = responses.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(6);
    expect(codes.filter((c) => c === 409)).toHaveLength(4);
    expect((await repo.products.get('p-building-blocks')).stock).toBe(0);
  });

  test('the same cart submitted twice at once creates one order', async () => {
    const carts = createCartService(repo);
    const orders = createOrderService(repo);
    const cart = await carts.create();
    await carts.setItem(cart._id, { productId: 'p-wipes', qty: 2 });

    const results = await Promise.allSettled([orders.place({ cartId: cart._id }), orders.place({ cartId: cart._id })]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected').reason.code).toBe('CART_CLOSED');
    expect((await repo.products.get('p-wipes')).stock).toBe(48);
  });
});
