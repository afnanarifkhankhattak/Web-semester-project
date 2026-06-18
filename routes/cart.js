const express = require('express');
const router = express.Router();
const db = require('../db');

function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

router.use(requireAuth);

// Add to cart
router.post('/add', (req, res) => {
  const { product_id, quantity } = req.body;
  const userId = req.session.user.id;
  const qty = parseInt(quantity) || 1;
  const existing = db.prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?').get(userId, product_id);
  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?').run(qty, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?,?,?)').run(userId, product_id, qty);
  }
  res.redirect('/cart');
});

// View cart
router.get('/', (req, res) => {
  const userId = req.session.user.id;
  const items = db.prepare(`
    SELECT c.id as cart_id, c.quantity, p.id, p.name, p.price, p.image_url, (p.price * c.quantity) AS subtotal
    FROM cart_items c JOIN products p ON c.product_id = p.id
    WHERE c.user_id = ?
  `).all(userId);
  const total = items.reduce((sum, i) => sum + i.subtotal, 0);
  res.render('cart', { items, total });
});

// Update quantity
router.post('/update/:id', (req, res) => {
  const { quantity } = req.body;
  const cartId = req.params.id;
  db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?').run(quantity, cartId, req.session.user.id);
  res.redirect('/cart');
});

// Remove item
router.post('/remove/:id', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(req.params.id, req.session.user.id);
  res.redirect('/cart');
});

// Checkout page
router.get('/checkout', (req, res) => {
  const userId = req.session.user.id;
  const items = db.prepare(`
    SELECT c.quantity, p.name, p.price, (p.price * c.quantity) AS subtotal, p.stock
    FROM cart_items c JOIN products p ON c.product_id = p.id
    WHERE c.user_id = ?
  `).all(userId);
  const total = items.reduce((s, i) => s + i.subtotal, 0);
  // check stock
  for (let item of items) {
    if (item.stock < item.quantity) {
      return res.send(`Not enough stock for ${item.name}`);
    }
  }
  res.render('checkout', { items, total });
});

// Place order
router.post('/place-order', (req, res) => {
  const userId = req.session.user.id;
  const { shipping_address, payment_method } = req.body;
  const cartItems = db.prepare(`
    SELECT c.product_id, c.quantity, p.price, p.stock
    FROM cart_items c JOIN products p ON c.product_id = p.id
    WHERE c.user_id = ?
  `).all(userId);
  
  if (cartItems.length === 0) return res.send('Cart empty');
  
  // Check stock again
  for (let item of cartItems) {
    if (item.stock < item.quantity) return res.send(`Insufficient stock for product ID ${item.product_id}`);
  }
  
  const total = cartItems.reduce((s, i) => s + (i.price * i.quantity), 0);
  const insertOrder = db.prepare('INSERT INTO orders (user_id, total_amount, shipping_address) VALUES (?,?,?)');
  const result = insertOrder.run(userId, total, shipping_address || 'Default address');
  const orderId = result.lastInsertRowid;
  
  const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?,?,?,?)');
  const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
  
  const orderDetails = [];
  for (let item of cartItems) {
    insertItem.run(orderId, item.product_id, item.quantity, item.price);
    updateStock.run(item.quantity, item.product_id);
    orderDetails.push({ product_id: item.product_id, quantity: item.quantity, price: item.price });
  }
  
  // Clear cart
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
  
  // Send email (async, don't block)
  const { sendOrderConfirmation } = require('../mailer');
  const user = db.prepare('SELECT email, phone FROM users WHERE id = ?').get(userId);
  sendOrderConfirmation(user.email, orderId, total, orderDetails);
  
  // Send SMS
  const { sendSMS } = require('../sms');
  if (user.phone) sendSMS(user.phone, `Your order #${orderId} has been placed. Total: $${total}. Thank you!`);
  
  res.redirect('/orders');
});

module.exports = router;