'use strict';

const { badRequest } = require('./lib/errors');

const CATEGORIES = ['baby-food', 'diapers', 'bath-care', 'toys', 'books', 'feeding'];
const AGE_GROUPS = ['0-6m', '6-12m', '1-3y', '3-5y', '5-8y'];

const isInt = (v) => Number.isInteger(v);

function intParam(raw, name, { min, max, fallback }) {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!isInt(n) || n < min || n > max) throw badRequest(`${name} must be an integer between ${min} and ${max}`);
  return n;
}

function productFilter(query) {
  const { category, ageGroup, q } = query;
  if (category !== undefined && !CATEGORIES.includes(category)) {
    throw badRequest(`category must be one of: ${CATEGORIES.join(', ')}`);
  }
  if (ageGroup !== undefined && !AGE_GROUPS.includes(ageGroup)) {
    throw badRequest(`ageGroup must be one of: ${AGE_GROUPS.join(', ')}`);
  }
  if (q !== undefined && (typeof q !== 'string' || q.length > 60)) throw badRequest('q must be a string of at most 60 characters');
  return {
    filter: { category, ageGroup, q: q ? q.trim() : undefined },
    page: {
      limit: intParam(query.limit, 'limit', { min: 1, max: 100, fallback: 20 }),
      skip: intParam(query.skip, 'skip', { min: 0, max: 10000, fallback: 0 })
    }
  };
}

function newProduct(body) {
  const errors = [];
  const b = body || {};
  if (typeof b.id !== 'string' || !/^[a-z0-9-]{3,40}$/.test(b.id)) errors.push('id: 3-40 chars, lowercase letters, digits, hyphens');
  if (typeof b.name !== 'string' || b.name.trim().length < 2 || b.name.length > 120) errors.push('name: 2-120 chars');
  if (!CATEGORIES.includes(b.category)) errors.push(`category: one of ${CATEGORIES.join(', ')}`);
  if (!AGE_GROUPS.includes(b.ageGroup)) errors.push(`ageGroup: one of ${AGE_GROUPS.join(', ')}`);
  if (!isInt(b.price) || b.price <= 0) errors.push('price: positive integer in paise');
  if (!isInt(b.stock) || b.stock < 0) errors.push('stock: integer >= 0');
  if (errors.length) throw badRequest('invalid product', errors);
  return { _id: b.id, name: b.name.trim(), category: b.category, ageGroup: b.ageGroup, price: b.price, stock: b.stock };
}

function cartItem(body) {
  const b = body || {};
  if (typeof b.productId !== 'string' || !b.productId) throw badRequest('productId is required');
  if (!isInt(b.qty) || b.qty < 0 || b.qty > 20) throw badRequest('qty must be an integer from 0 to 20 (0 removes the item)');
  return { productId: b.productId, qty: b.qty };
}

function location(src) {
  const s = src || {};
  if (s.lat === undefined && s.lng === undefined) return null;
  const lat = Number(s.lat);
  const lng = Number(s.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw badRequest('lat must be a number between -90 and 90');
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw badRequest('lng must be a number between -180 and 180');
  return { lat, lng };
}

module.exports = { productFilter, newProduct, cartItem, location, CATEGORIES, AGE_GROUPS };
