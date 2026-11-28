'use strict';

const seed = require('../seed');
const { createMemoryRepo } = require('./memory');
const { createMongoRepo } = require('./mongo');

let pending = null;

/**
 * One repository per process (and per warm serverless instance).
 * MONGODB_URI set   -> MongoDB, seeded only if the catalog is empty.
 * MONGODB_URI unset -> seeded in-memory store (demo mode).
 */
function getRepo() {
  if (!pending) {
    pending = (async () => {
      const uri = process.env.MONGODB_URI;
      if (uri) {
        const repo = await createMongoRepo(uri, process.env.MONGODB_DB || 'quickcommerce');
        const { total } = await repo.products.list({}, { limit: 1 });
        if (total === 0) await repo.reset({ products: seed.products(), stores: seed.stores() });
        return repo;
      }
      const repo = createMemoryRepo();
      await repo.reset({ products: seed.products(), stores: seed.stores() });
      return repo;
    })().catch((err) => {
      pending = null;
      throw err;
    });
  }
  return pending;
}

module.exports = { getRepo };
