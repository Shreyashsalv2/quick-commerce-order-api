'use strict';

// Vercel serverless entry: every path is rewritten here (see vercel.json).
const { createApp } = require('../src/app');
const { getRepo } = require('../src/repo');

module.exports = createApp(getRepo);
