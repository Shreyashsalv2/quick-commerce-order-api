'use strict';

const seed = require('../src/seed');
const { createMemoryRepo } = require('../src/repo/memory');
const { createMongoRepo } = require('../src/repo/mongo');

/**
 * Repositories to run the suite against. MongoDB is included when
 * MONGODB_URI is set (CI starts a mongo:7 service for this).
 */
const adapters = [['memory', async () => createMemoryRepo()]];
if (process.env.MONGODB_URI) {
  adapters.push(['mongo', async () => createMongoRepo(process.env.MONGODB_URI, `qc_test_${process.pid}`)]);
}

async function freshRepo(repo) {
  await repo.reset({ products: seed.products(), stores: seed.stores() });
  return repo;
}

// A point in central Gurugram, inside the Sector 29 store's radius.
const GURUGRAM = { lat: 28.4595, lng: 77.0266 };
// A point in Mumbai, far from every store.
const MUMBAI = { lat: 19.076, lng: 72.8777 };

module.exports = { adapters, freshRepo, GURUGRAM, MUMBAI };
