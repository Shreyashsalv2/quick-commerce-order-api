'use strict';

const { createApp } = require('./app');
const { getRepo } = require('./repo');

const port = Number(process.env.PORT) || 3000;

createApp(getRepo).listen(port, () => {
  const mode = process.env.MONGODB_URI ? 'MongoDB' : 'in-memory demo store';
  console.log(`quick-commerce-order-api listening on http://localhost:${port} (${mode})`);
});
