'use strict';

const crypto = require('node:crypto');
const { badRequest, notFound, conflict } = require('../lib/errors');
const { nearestStores } = require('./stores');

const now = () => new Date().toISOString();
const newId = (prefix) => `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

function createCartService(repo) {
  return {
    async create() {
      const at = now();
      const cart = { _id: newId('cart'), status: 'OPEN', items: [], createdAt: at, updatedAt: at };
      await repo.carts.create(cart);
      return cart;
    },

    async get(id) {
      const cart = await repo.carts.get(id);
      if (!cart) throw notFound('cart');
      return cart;
    },

    /** Set an item's quantity (0 removes it). Stock is checked, not reserved. */
    async setItem(id, { productId, qty }) {
      const cart = await this.get(id);
      if (cart.status !== 'OPEN') throw conflict('CART_CLOSED', 'cart is already checked out');
      const product = await repo.products.get(productId);
      if (!product) throw notFound('product');
      if (qty > product.stock) {
        throw conflict('OUT_OF_STOCK', `only ${product.stock} left`, { productId, available: product.stock });
      }
      const items = cart.items.filter((i) => i.productId !== productId);
      if (qty > 0) items.push({ productId, qty });
      const ok = await repo.carts.setItems(id, items, now());
      if (!ok) throw conflict('CART_CLOSED', 'cart is already checked out');
      return { ...cart, items };
    }
  };
}

function createOrderService(repo) {
  async function releaseAll(lines) {
    await Promise.all(lines.map((l) => repo.products.release(l.productId, l.qty)));
  }

  return {
    /**
     * Turn a cart into an order.
     * 1. Claim the cart (OPEN -> CHECKING_OUT) so it can only be ordered once.
     * 2. Reserve stock line by line with a conditional decrement.
     * 3. If any line fails, put back what was reserved and reopen the cart.
     */
    async place({ cartId, location }) {
      const cart = await repo.carts.get(cartId);
      if (!cart) throw notFound('cart');
      if (cart.items.length === 0) throw badRequest('cart is empty');

      let store = null;
      if (location) {
        const [nearest] = await nearestStores(repo, location, 1);
        if (!nearest || !nearest.serviceable) {
          throw conflict('NOT_SERVICEABLE', 'no store delivers to this location', { nearest: nearest || null });
        }
        store = nearest;
      }

      const claimed = await repo.carts.transition(cartId, 'OPEN', 'CHECKING_OUT');
      if (!claimed) throw conflict('CART_CLOSED', 'cart is already checked out');

      const reserved = [];
      const lines = [];
      try {
        for (const item of cart.items) {
          const product = await repo.products.get(item.productId);
          const ok = product && (await repo.products.reserve(item.productId, item.qty));
          if (!ok) {
            throw conflict('OUT_OF_STOCK', `not enough stock for ${item.productId}`, {
              productId: item.productId,
              requested: item.qty,
              available: product ? product.stock : 0
            });
          }
          reserved.push(item);
          lines.push({ productId: item.productId, name: product.name, qty: item.qty, unitPrice: product.price, lineTotal: product.price * item.qty });
        }
      } catch (err) {
        await releaseAll(reserved);
        await repo.carts.transition(cartId, 'CHECKING_OUT', 'OPEN');
        throw err;
      }

      const at = now();
      const order = {
        _id: newId('ord'),
        cartId,
        status: 'PLACED',
        items: lines,
        totalPaise: lines.reduce((sum, l) => sum + l.lineTotal, 0),
        store,
        createdAt: at,
        updatedAt: at
      };
      await repo.orders.create(order);
      await repo.carts.transition(cartId, 'CHECKING_OUT', 'ORDERED');
      return order;
    },

    async get(id) {
      const order = await repo.orders.get(id);
      if (!order) throw notFound('order');
      return order;
    },

    /** Cancel a placed order once and return its stock to the shelf. */
    async cancel(id) {
      const order = await this.get(id);
      const ok = await repo.orders.transition(id, 'PLACED', 'CANCELLED', now());
      if (!ok) throw conflict('INVALID_STATE', `order is ${order.status}, only PLACED orders can be cancelled`);
      await releaseAll(order.items);
      return { ...order, status: 'CANCELLED' };
    }
  };
}

module.exports = { createCartService, createOrderService };
