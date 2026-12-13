'use strict';
// Vercel runs this for every /api/... request (see vercel.json).
const { handleApi } = require('../lib/app');

module.exports = (req, res) => handleApi(req, res);
