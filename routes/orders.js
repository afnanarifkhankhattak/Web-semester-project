const express = require('express');
const router = express.Router();
const db = require('../db');

function requireAuth(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}
router.use(requireAuth);

// View user orders
router.get('/', (req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.session.user.id);
  // get items for each order
  const getItems = db.prepare('SELECT oi.*, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?');
  const ordersWithItems = orders.map(o => ({
    ...o,
    items: getItems.all(o.id)
  }));
  res.render('orders', { orders: ordersWithItems });
});

// Cancel order by user (only if pending)
router.post('/cancel/:id', (req, res) => {
  const orderId = req.params.id;
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.session.user.id);
  if (!order) return res.send('Order not found');
  if (order.status !== 'Pending') return res.send('Only pending orders can be cancelled');
  
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('Cancelled', orderId);
  // Restore stock
  const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
  const restore = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
  for (let item of items) restore.run(item.quantity, item.product_id);
  
  // SMS alert
  const { sendSMS } = require('../sms');
  const user = db.prepare('SELECT phone FROM users WHERE id = ?').get(order.user_id);
  if (user && user.phone) sendSMS(user.phone, `Your order #${orderId} has been cancelled.`);
  
  res.redirect('/orders');
});

module.exports = router;