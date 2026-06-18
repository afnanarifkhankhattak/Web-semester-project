const express = require('express');
const router = express.Router();
const db = require('../db');

function requireAdmin(req, res, next) {
  if (!req.session.user || !req.session.user.is_admin) return res.status(403).send('Access denied');
  next();
}
router.use(requireAdmin);

// ==================== DASHBOARD ====================
router.get('/', (req, res) => {
  const totalOrders = db.prepare('SELECT COUNT(*) AS cnt FROM orders').get().cnt;
  const totalRevenue = db.prepare('SELECT SUM(total_amount) AS rev FROM orders WHERE status != ?').get('Cancelled').rev || 0;
  const totalProducts = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  const totalUsers = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;

  // Last 7 days order counts per day
  const weekData = db.prepare(`
    SELECT DATE(created_at) as day, COUNT(*) as count
    FROM orders
    WHERE created_at >= DATE('now', '-7 days')
    GROUP BY day
    ORDER BY day
  `).all();

  // Format for the chart (fill missing days with 0)
  const days = [];
  const counts = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayStr = d.toISOString().split('T')[0]; // YYYY-MM-DD
    const found = weekData.find(w => w.day === dayStr);
    days.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    counts.push(found ? found.count : 0);
  }

  res.render('admin/dashboard', {
    totalOrders,
    totalRevenue,
    totalProducts,
    totalUsers,
    chartLabels: days,
    chartData: counts
  });
});

// ==================== ORDER MANAGEMENT ====================
// List all orders
router.get('/orders', (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, u.name AS user_name, u.email AS user_email 
    FROM orders o JOIN users u ON o.user_id = u.id 
    ORDER BY o.created_at DESC
  `).all();
  const getItems = db.prepare('SELECT oi.*, p.name FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?');
  const ordersWithItems = orders.map(o => ({ ...o, items: getItems.all(o.id) }));
  res.render('admin/orders', { orders: ordersWithItems });
});

// Update order status
router.post('/orders/update-status', (req, res) => {
  const { order_id, status } = req.body;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order_id);
  if (!order) return res.send('Order not found');
  
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order_id);
  
  // If cancelled, restore stock
  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(order_id);
    const restore = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
    for (let item of items) restore.run(item.quantity, item.product_id);
  }
  
  // SMS notification
  const { sendSMS } = require('../sms');
  const user = db.prepare('SELECT phone FROM users WHERE id = ?').get(order.user_id);
  if (user && user.phone) sendSMS(user.phone, `Your order #${order_id} status is now: ${status}.`);
  
  res.redirect('/admin/orders');
});

// ==================== PRODUCT MANAGEMENT ====================
// List all products (admin only)
router.get('/products', (req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.render('admin/products', { products, message: req.query.msg || null });
});

// Add a new product
router.post('/products/add', (req, res) => {
  const { name, description, price, image_url, stock } = req.body;
  if (!name || !price || !stock) {
    return res.redirect('/admin/products?msg=Name, price and stock are required');
  }
  db.prepare('INSERT INTO products (name, description, price, image_url, stock) VALUES (?,?,?,?,?)')
    .run(name, description, parseFloat(price), image_url || 'https://via.placeholder.com/150?text=Product', parseInt(stock));
  res.redirect('/admin/products?msg=Product added successfully');
});

// Delete a product
router.post('/products/delete/:id', (req, res) => {
  const productId = req.params.id;
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) return res.redirect('/admin/products?msg=Product not found');
  
  db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(productId);
  db.prepare('DELETE FROM order_items WHERE product_id = ?').run(productId);
  db.prepare('DELETE FROM products WHERE id = ?').run(productId);
  
  res.redirect('/admin/products?msg=Product deleted successfully');
});

module.exports = router;