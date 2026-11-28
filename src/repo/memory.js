'use strict';

/**
 * In-memory repository with the same interface as the MongoDB one.
 * Each read-check-write runs synchronously (no await in between), so in a
 * single Node.js process it is atomic, just like a conditional update in MongoDB.
 */

const copy = (x) => (x == null ? null : structuredClone(x));

function matches(product, { category, ageGroup, q }) {
  if (category && product.category !== category) return false;
  if (ageGroup && product.ageGroup !== ageGroup) return false;
  if (q && !product.name.toLowerCase().includes(q.toLowerCase())) return false;
  return true;
}

function createMemoryRepo() {
  const db = { products: new Map(), carts: new Map(), orders: new Map(), stores: new Map() };

  const repo = {
    kind: 'memory',

    async reset({ products = [], stores = [] } = {}) {
      for (const m of Object.values(db)) m.clear();
      for (const p of products) db.products.set(p._id, copy(p));
      for (const s of stores) db.stores.set(s._id, copy(s));
    },

    async close() {},

    products: {
      async list(filter = {}, { limit = 50, skip = 0 } = {}) {
        const rows = [...db.products.values()]
          .filter((p) => matches(p, filter))
          .sort((a, b) => a.name.localeCompare(b.name));
        return { total: rows.length, items: rows.slice(skip, skip + limit).map(copy) };
      },
      async get(id) {
        return copy(db.products.get(id));
      },
      async create(product) {
        if (db.products.has(product._id)) return false;
        db.products.set(product._id, copy(product));
        return true;
      },
      /** Decrement stock only if enough is left. Returns true on success. */
      async reserve(id, qty) {
        const p = db.products.get(id);
        if (!p || p.stock < qty) return false;
        p.stock -= qty;
        return true;
      },
      async release(id, qty) {
        const p = db.products.get(id);
        if (p) p.stock += qty;
      }
    },

    carts: {
      async create(cart) {
        db.carts.set(cart._id, copy(cart));
      },
      async get(id) {
        return copy(db.carts.get(id));
      },
      /** Replace the items of an open cart. Returns false if the cart is not open. */
      async setItems(id, items, updatedAt) {
        const c = db.carts.get(id);
        if (!c || c.status !== 'OPEN') return false;
        c.items = copy(items);
        c.updatedAt = updatedAt;
        return true;
      },
      /** Atomically move a cart from one status to another. */
      async transition(id, from, to) {
        const c = db.carts.get(id);
        if (!c || c.status !== from) return false;
        c.status = to;
        return true;
      }
    },

    orders: {
      async create(order) {
        db.orders.set(order._id, copy(order));
      },
      async get(id) {
        return copy(db.orders.get(id));
      },
      async transition(id, from, to, at) {
        const o = db.orders.get(id);
        if (!o || o.status !== from) return false;
        o.status = to;
        o.updatedAt = at;
        return true;
      }
    },

    stores: {
      async list() {
        return [...db.stores.values()].map(copy);
      }
    }
  };

  return repo;
}

module.exports = { createMemoryRepo };
