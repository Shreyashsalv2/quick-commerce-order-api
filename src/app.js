'use strict';

const crypto = require('node:crypto');
const express = require('express');
const validate = require('./validate');
const seed = require('./seed');
const { AppError, notFound, conflict } = require('./lib/errors');
const { createCartService, createOrderService } = require('./services/orders');
const { nearestStores } = require('./services/stores');
const explorerHtml = require('./explorer');

/**
 * Build the Express app around a repository.
 * `repoProvider` returns a Promise of a repo (memory or MongoDB).
 */
function createApp(repoProvider) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  app.use((req, res, next) => {
    const incoming = req.get('x-request-id');
    req.id = incoming && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
    res.set('x-request-id', req.id);
    next();
  });

  app.use(async (req, res, next) => {
    const repo = await repoProvider();
    req.repo = repo;
    req.carts = createCartService(repo);
    req.orders = createOrderService(repo);
    next();
  });

  app.get('/', (req, res) => res.type('html').send(explorerHtml));

  app.get('/health', (req, res) => res.json({ status: 'ok', store: req.repo.kind }));

  // Catalog
  app.get('/products', async (req, res) => {
    const { filter, page } = validate.productFilter(req.query);
    const { total, items } = await req.repo.products.list(filter, page);
    res.json({ total, limit: page.limit, skip: page.skip, items: items.map(publicProduct) });
  });

  app.get('/products/:id', async (req, res) => {
    const product = await req.repo.products.get(req.params.id);
    if (!product) throw notFound('product');
    res.json(publicProduct(product));
  });

  app.post('/products', async (req, res) => {
    const product = validate.newProduct(req.body);
    const created = await req.repo.products.create(product);
    if (!created) throw conflict('DUPLICATE', `product ${product._id} already exists`);
    res.status(201).location(`/products/${product._id}`).json(publicProduct(product));
  });

  // Carts
  app.post('/carts', async (req, res) => {
    const cart = await req.carts.create();
    res.status(201).location(`/carts/${cart._id}`).json(publicDoc(cart));
  });

  app.get('/carts/:id', async (req, res) => {
    res.json(publicDoc(await req.carts.get(req.params.id)));
  });

  app.put('/carts/:id/items', async (req, res) => {
    const item = validate.cartItem(req.body);
    res.json(publicDoc(await req.carts.setItem(req.params.id, item)));
  });

  // Orders
  app.post('/orders', async (req, res) => {
    const cartId = req.body && req.body.cartId;
    if (typeof cartId !== 'string' || !cartId) throw new AppError(400, 'BAD_REQUEST', 'cartId is required');
    const order = await req.orders.place({ cartId, location: validate.location(req.body) });
    res.status(201).location(`/orders/${order._id}`).json(publicDoc(order));
  });

  app.get('/orders/:id', async (req, res) => {
    res.json(publicDoc(await req.orders.get(req.params.id)));
  });

  app.post('/orders/:id/cancel', async (req, res) => {
    res.json(publicDoc(await req.orders.cancel(req.params.id)));
  });

  // Stores
  app.get('/stores/nearest', async (req, res) => {
    const point = validate.location(req.query);
    if (!point) throw new AppError(400, 'BAD_REQUEST', 'lat and lng are required');
    const k = Math.min(Math.max(Number.parseInt(req.query.k, 10) || 3, 1), 10);
    res.json({ items: await nearestStores(req.repo, point, k) });
  });

  // Demo only: restore the seed data in the in-memory store.
  app.post('/demo/reset', async (req, res) => {
    if (req.repo.kind !== 'memory') throw new AppError(403, 'FORBIDDEN', 'reset is only available in demo mode');
    await req.repo.reset({ products: seed.products(), stores: seed.stores() });
    res.json({ status: 'reset' });
  });

  app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `no route for ${req.method} ${req.path}` }, requestId: req.id });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') err = new AppError(400, 'BAD_JSON', 'request body is not valid JSON');
    const status = err instanceof AppError ? err.status : 500;
    if (status === 500) console.error(`[${req.id}]`, err);
    const body = {
      error: {
        code: err instanceof AppError ? err.code : 'INTERNAL',
        message: status === 500 ? 'internal server error' : err.message
      },
      requestId: req.id
    };
    if (err.details !== undefined) body.error.details = err.details;
    res.status(status).json(body);
  });

  return app;
}

function publicDoc(doc) {
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
}

const publicProduct = publicDoc;

module.exports = { createApp };
