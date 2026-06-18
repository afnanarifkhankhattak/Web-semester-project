const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../db');

// Register page
router.get('/register', (req, res) => res.render('register'));
router.post('/register', (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) return res.send('All fields required');
  const hash = bcrypt.hashSync(password, 10);
  try {
    db.prepare('INSERT INTO users (name, email, password, phone) VALUES (?,?,?,?)').run(name, email, hash, phone);
    res.redirect('/login');
  } catch (err) {
    res.send('Email already exists');
  }
});

// Login
router.get('/login', (req, res) => res.render('login'));
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.send('Invalid credentials');
  }
  req.session.user = { id: user.id, name: user.name, email: user.email, phone: user.phone, is_admin: user.is_admin };
  res.redirect('/products');
});

// Logout
router.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/products');
});

module.exports = router;