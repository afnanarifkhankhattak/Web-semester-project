const Database = require('better-sqlite3');
const db = new Database('grocery.db');

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    phone TEXT,
    is_admin INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL,
    image_url TEXT,
    stock INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    product_id INTEGER,
    quantity INTEGER DEFAULT 1,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(product_id) REFERENCES products(id),
    UNIQUE(user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total_amount REAL NOT NULL,
    status TEXT DEFAULT 'Pending',
    shipping_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    price REAL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  );
`);

// Insert sample products if table is empty
// Insert 15 sample products if table is empty
const count = db.prepare('SELECT COUNT(*) AS cnt FROM products').get();
if (count.cnt === 0) {
  const insert = db.prepare('INSERT INTO products (name, description, price, image_url, stock) VALUES (?,?,?,?,?)');
  
  insert.run('Organic Bananas', 'Fresh organic bananas (1 dozen)', 3.99, 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08b?w=400&h=300&fit=crop', 100);
  insert.run('Whole Wheat Bread', 'Healthy whole wheat bread loaf', 2.49, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&h=300&fit=crop', 50);
  insert.run('Almond Milk', 'Unsweetened almond milk 1L', 4.29, 'https://images.unsplash.com/photo-1600788907416-456578634209?w=400&h=300&fit=crop', 75);
  insert.run('Eggs (12 pack)', 'Farm fresh large eggs', 5.99, 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400&h=300&fit=crop', 200);
  insert.run('Chicken Breast', 'Boneless skinless chicken breast 500g', 7.99, 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&h=300&fit=crop', 30);
  insert.run('Fresh Strawberries', 'Sweet and juicy strawberries 250g', 4.49, 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400&h=300&fit=crop', 60);
  insert.run('Greek Yogurt', 'Creamy Greek yogurt 500g', 3.79, 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&h=300&fit=crop', 80);
  insert.run('Baby Spinach', 'Organic baby spinach leaves 200g', 2.99, 'https://images.unsplash.com/photo-1576045057995-9d6f0f8c76b4?w=400&h=300&fit=crop', 120);
  insert.run('Pasta Spaghetti', 'Durum wheat spaghetti 500g', 1.99, 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?w=400&h=300&fit=crop', 90);
  insert.run('Tomato Sauce', 'Rich tomato & basil pasta sauce 350g', 2.79, 'https://images.unsplash.com/photo-1563898678-7a4313c11cb8?w=400&h=300&fit=crop', 70);
  insert.run('Cheddar Cheese', 'Mature cheddar cheese block 200g', 5.49, 'https://images.unsplash.com/photo-1618164436241-4473940d2e5f?w=400&h=300&fit=crop', 45);
  insert.run('Orange Juice', 'Freshly squeezed orange juice 1L', 3.29, 'https://images.unsplash.com/photo-1600271886742-fcf5a02a1d5e?w=400&h=300&fit=crop', 85);
  insert.run('Ground Coffee', 'Premium Arabica ground coffee 250g', 8.99, 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=400&h=300&fit=crop', 40);
  insert.run('Honey', 'Pure natural honey jar 500g', 7.49, 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=400&h=300&fit=crop', 55);
  insert.run('Oatmeal Cookies', 'Whole grain oatmeal cookies 300g', 3.99, 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=400&h=300&fit=crop', 65);
}

// Create an admin user if not exists (password: admin123)
const adminExists = db.prepare('SELECT * FROM users WHERE email = ?').get('admin@grocery.com');
if (!adminExists) {
  const bcrypt = require('bcrypt');
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (name, email, password, phone, is_admin) VALUES (?,?,?,?,?)')
    .run('Admin', 'admin@grocery.com', hash, '+1234567890', 1);
}

module.exports = db;