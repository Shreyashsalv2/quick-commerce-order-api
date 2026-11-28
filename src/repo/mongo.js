'use strict';

const { MongoClient } = require('mongodb');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toQuery({ category, ageGroup, q }) {
  const query = {};
  if (category) query.category = category;
  if (ageGroup) query.ageGroup = ageGroup;
  if (q) query.name = { $regex: escapeRegex(q), $options: 'i' };
  return query;
}

/**
 * MongoDB repository. Stock and status changes are single conditional
 * updates, so they stay correct under concurrent requests without
 * multi-document transactions (works on a standalone mongod).
 */
async function createMongoRepo(uri, dbName) {
  const client = new MongoClient(uri, { maxPoolSize: 10 });
  await client.connect();
  const db = client.db(dbName);
  const col = {
    products: db.collection('products'),
    carts: db.collection('carts'),
    orders: db.collection('orders'),
    stores: db.collection('stores')
  };

  await Promise.all([
    col.products.createIndex({ category: 1, ageGroup: 1 }),
    col.orders.createIndex({ cartId: 1 }),
    col.orders.createIndex({ status: 1, createdAt: -1 })
  ]);

  return {
    kind: 'mongo',

    async reset({ products = [], stores = [] } = {}) {
      await Promise.all(Object.values(col).map((c) => c.deleteMany({})));
      if (products.length) await col.products.insertMany(products);
      if (stores.length) await col.stores.insertMany(stores);
    },

    async close() {
      await client.close();
    },

    products: {
      async list(filter = {}, { limit = 50, skip = 0 } = {}) {
        const query = toQuery(filter);
        const [total, items] = await Promise.all([
          col.products.countDocuments(query),
          col.products.find(query).sort({ name: 1 }).skip(skip).limit(limit).toArray()
        ]);
        return { total, items };
      },
      get: (id) => col.products.findOne({ _id: id }),
      async create(product) {
        try {
          await col.products.insertOne({ ...product });
          return true;
        } catch (err) {
          if (err.code === 11000) return false;
          throw err;
        }
      },
      async reserve(id, qty) {
        const r = await col.products.updateOne({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
        return r.modifiedCount === 1;
      },
      async release(id, qty) {
        await col.products.updateOne({ _id: id }, { $inc: { stock: qty } });
      }
    },

    carts: {
      async create(cart) {
        await col.carts.insertOne({ ...cart });
      },
      get: (id) => col.carts.findOne({ _id: id }),
      async setItems(id, items, updatedAt) {
        const r = await col.carts.updateOne({ _id: id, status: 'OPEN' }, { $set: { items, updatedAt } });
        return r.matchedCount === 1;
      },
      async transition(id, from, to) {
        const r = await col.carts.updateOne({ _id: id, status: from }, { $set: { status: to } });
        return r.modifiedCount === 1;
      }
    },

    orders: {
      async create(order) {
        await col.orders.insertOne({ ...order });
      },
      get: (id) => col.orders.findOne({ _id: id }),
      async transition(id, from, to, at) {
        const r = await col.orders.updateOne({ _id: id, status: from }, { $set: { status: to, updatedAt: at } });
        return r.modifiedCount === 1;
      }
    },

    stores: {
      list: () => col.stores.find({}).toArray()
    }
  };
}

module.exports = { createMongoRepo };
