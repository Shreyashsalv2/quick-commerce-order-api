'use strict';

// Demo data. Prices are stored in paise (integer) to avoid float rounding.
const products = [
  { _id: 'p-rice-cereal', name: 'Organic Baby Rice Cereal 300g', category: 'baby-food', ageGroup: '6-12m', price: 34900, stock: 40 },
  { _id: 'p-fruit-puree', name: 'Apple & Pear Fruit Puree 4-pack', category: 'baby-food', ageGroup: '6-12m', price: 29900, stock: 25 },
  { _id: 'p-diapers-s', name: 'Diaper Pants Small (64 pcs)', category: 'diapers', ageGroup: '0-6m', price: 79900, stock: 30 },
  { _id: 'p-diapers-m', name: 'Diaper Pants Medium (56 pcs)', category: 'diapers', ageGroup: '6-12m', price: 82900, stock: 18 },
  { _id: 'p-wipes', name: 'Water Wipes 3x72', category: 'bath-care', ageGroup: '0-6m', price: 39900, stock: 50 },
  { _id: 'p-baby-wash', name: 'Tear-Free Baby Wash 400ml', category: 'bath-care', ageGroup: '0-6m', price: 31900, stock: 22 },
  { _id: 'p-stacking-cups', name: 'Rainbow Stacking Cups', category: 'toys', ageGroup: '1-3y', price: 44900, stock: 12 },
  { _id: 'p-shape-sorter', name: 'Wooden Shape Sorter', category: 'toys', ageGroup: '1-3y', price: 69900, stock: 8 },
  { _id: 'p-building-blocks', name: 'Big Building Blocks (60 pcs)', category: 'toys', ageGroup: '3-5y', price: 99900, stock: 6 },
  { _id: 'p-board-book', name: 'First Words Board Book', category: 'books', ageGroup: '1-3y', price: 19900, stock: 35 },
  { _id: 'p-story-book', name: 'Bedtime Stories Collection', category: 'books', ageGroup: '5-8y', price: 39900, stock: 14 },
  { _id: 'p-sipper', name: 'Spill-Proof Sipper Cup 240ml', category: 'feeding', ageGroup: '6-12m', price: 34900, stock: 1 }
];

const stores = [
  { _id: 's-ggn-29', name: 'Dark store, Gurugram Sector 29', lat: 28.4685, lng: 77.0646, radiusKm: 6 },
  { _id: 's-ggn-56', name: 'Dark store, Gurugram Sector 56', lat: 28.4231, lng: 77.1015, radiusKm: 6 },
  { _id: 's-dlf-3', name: 'Dark store, DLF Phase 3', lat: 28.4925, lng: 77.0929, radiusKm: 5 },
  { _id: 's-sohna-rd', name: 'Dark store, Sohna Road', lat: 28.4089, lng: 77.0422, radiusKm: 6 },
  { _id: 's-dwarka-12', name: 'Dark store, Dwarka Sector 12', lat: 28.5921, lng: 77.0460, radiusKm: 5 }
];

const clone = (rows) => rows.map((r) => ({ ...r }));

module.exports = {
  products: () => clone(products),
  stores: () => clone(stores)
};
