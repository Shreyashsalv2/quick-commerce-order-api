'use strict';

const { haversineKm, etaMinutes } = require('../lib/geo');
const { kSmallest } = require('../lib/minheap');

/**
 * The k nearest stores to a customer, nearest first, with distance, ETA and
 * whether the customer is inside that store's delivery radius.
 * Uses a min-heap: O(n) to build plus O(k log n) to take the k nearest.
 */
async function nearestStores(repo, point, k = 3) {
  const stores = await repo.stores.list();
  const scored = stores.map((s) => ({ store: s, distanceKm: haversineKm(point, s) }));
  return kSmallest(scored, k, (x) => x.distanceKm).map(({ store, distanceKm }) => ({
    id: store._id,
    name: store.name,
    distanceKm: Math.round(distanceKm * 100) / 100,
    etaMinutes: etaMinutes(distanceKm),
    serviceable: distanceKm <= store.radiusKm
  }));
}

module.exports = { nearestStores };
