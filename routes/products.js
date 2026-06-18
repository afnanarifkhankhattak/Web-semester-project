const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/products', (req, res) => {
  const products = db.prepare('SELECT * FROM products').all();
  res.render('index', { products });
});

module.exports = router;