const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'restaurant.db');
const db = new DatabaseSync(dbPath);

// Enable foreign keys
db.exec('PRAGMA foreign_keys = ON;');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('admin', 'staff', 'customer')),
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL,
      image_url TEXT,
      is_available INTEGER DEFAULT 1,
      is_featured INTEGER DEFAULT 0,
      prep_time_mins INTEGER DEFAULT 15,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_number TEXT UNIQUE NOT NULL,
      capacity INTEGER NOT NULL DEFAULT 4,
      status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'occupied', 'reserved')),
      location TEXT DEFAULT 'Main Hall'
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_email TEXT,
      customer_phone TEXT NOT NULL,
      table_id INTEGER,
      party_size INTEGER NOT NULL,
      reservation_date TEXT NOT NULL,
      reservation_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'seated', 'completed', 'cancelled')),
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      order_type TEXT NOT NULL DEFAULT 'dine_in' CHECK(order_type IN ('dine_in', 'takeaway', 'delivery')),
      table_id INTEGER,
      delivery_address TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
      subtotal REAL NOT NULL DEFAULT 0,
      tax REAL NOT NULL DEFAULT 0,
      delivery_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid', 'paid')),
      payment_method TEXT DEFAULT 'cash',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (table_id) REFERENCES tables(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      menu_item_id INTEGER,
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      special_instructions TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL
    );
  `);

  seedData();
}

function seedData() {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount > 0) return;

  // 1. Settings (Restaurant Name and Logo intentionally left blank/placeholder as requested)
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insertSetting.run('restaurant_name', '');
  insertSetting.run('restaurant_logo', '');
  insertSetting.run('currency', 'PKR');
  insertSetting.run('currency_symbol', 'Rs.');
  insertSetting.run('tax_rate', '0.08');
  insertSetting.run('delivery_fee', '150');
  insertSetting.run('opening_hours', '11:00 AM - 11:30 PM');

  // 2. Users (Admin, Staff, Customer)
  const adminHash = bcrypt.hashSync('admin123', 10);
  const staffHash = bcrypt.hashSync('staff123', 10);
  const customerHash = bcrypt.hashSync('customer123', 10);

  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)');
  insertUser.run('Admin Manager', 'admin@restaurant.local', adminHash, 'admin', '0300-1112233');
  insertUser.run('Kitchen Staff', 'staff@restaurant.local', staffHash, 'staff', '0300-4445566');
  insertUser.run('Ali Raza', 'ali@example.com', customerHash, 'customer', '0321-9876543');

  // 3. Categories
  const insertCategory = db.prepare('INSERT INTO categories (name, description, sort_order) VALUES (?, ?, ?)');
  const catStarters = insertCategory.run('Starters & Appetizers', 'Crispy bites and warm soups to begin your meal', 1).lastInsertRowid;
  const catMains = insertCategory.run('Main Course', 'Signature curries, grills, and chef specials', 2).lastInsertRowid;
  const catBurgers = insertCategory.run('Burgers & Wraps', 'Handcrafted gourmet burgers and loaded wraps', 3).lastInsertRowid;
  const catSides = insertCategory.run('Sides & Breads', 'Freshly baked naan, fries, and salads', 4).lastInsertRowid;
  const catDesserts = insertCategory.run('Desserts', 'Sweet treats to finish on a high note', 5).lastInsertRowid;
  const catDrinks = insertCategory.run('Beverages', 'Refreshing shakes, mocktails, and hot drinks', 6).lastInsertRowid;

  // 4. Menu Items
  const insertItem = db.prepare(`
    INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, is_featured, prep_time_mins)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertItem.run(catStarters, 'Crispy Dynamite Prawns', 'Tempura battered prawns tossed in spicy creamy dynamite sauce', 950, 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&q=80', 1, 1, 15);
  insertItem.run(catStarters, 'Loaded Cheese Fries', 'Golden fries topped with melted cheddar, jalapenos, and ranch', 550, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&q=80', 1, 0, 10);
  insertItem.run(catMains, 'Chicken Karahi (Half)', 'Traditional wok-cooked chicken with tomatoes, ginger, and green chilies', 1450, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80', 1, 1, 25);
  insertItem.run(catMains, 'Charcoal Malai Boti Platter', 'Creamy marinated boneless chicken grilled over charcoal with mint chutney', 1250, 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&q=80', 1, 1, 20);
  insertItem.run(catMains, 'Grilled Alfredo Pasta', 'Fettuccine in rich parmesan cream sauce with herb-grilled chicken', 1150, 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600&q=80', 1, 0, 20);
  insertItem.run(catBurgers, 'Double Smash Beef Burger', 'Two seared beef patties, aged cheddar, caramelized onions, house sauce', 980, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80', 1, 1, 15);
  insertItem.run(catBurgers, 'Crispy Zinger Wrap', 'Crunchy spiced chicken fillet, lettuce, garlic mayo in tortilla wrap', 650, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=600&q=80', 1, 0, 12);
  insertItem.run(catSides, 'Garlic Butter Naan', 'Tandoor-baked flatbread brushed with roasted garlic butter', 150, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80', 1, 0, 8);
  insertItem.run(catDesserts, 'Molten Lava Cake', 'Warm chocolate cake with a gooey center, served with vanilla ice cream', 680, 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=600&q=80', 1, 1, 15);
  insertItem.run(catDrinks, 'Mint Margarita', 'Chilled fresh mint, lime, and sparkling soda slush', 350, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&q=80', 1, 0, 5);

  // 5. Tables
  const insertTable = db.prepare('INSERT INTO tables (table_number, capacity, status, location) VALUES (?, ?, ?, ?)');
  insertTable.run('T-01', 2, 'available', 'Window Side');
  insertTable.run('T-02', 4, 'occupied', 'Main Hall');
  insertTable.run('T-03', 4, 'available', 'Main Hall');
  insertTable.run('T-04', 6, 'reserved', 'Family Lounge');
  insertTable.run('T-05', 8, 'available', 'VIP Section');

  // 6. Sample Reservation
  db.prepare(`
    INSERT INTO reservations (customer_name, customer_email, customer_phone, table_id, party_size, reservation_date, reservation_time, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('Sara Khan', 'sara@example.com', '0333-5556677', 4, 6, new Date().toISOString().split('T')[0], '20:00', 'confirmed', 'Birthday dinner');

  // 7. Sample Order
  const orderRes = db.prepare(`
    INSERT INTO orders (order_number, customer_name, customer_phone, order_type, table_id, status, subtotal, tax, delivery_fee, total, payment_status, payment_method)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('ORD-1001', 'Walk-in Guest', '0300-0000000', 'dine_in', 2, 'preparing', 2400, 192, 0, 2592, 'unpaid', 'cash');

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price, total_price)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertOrderItem.run(orderRes.lastInsertRowid, 3, 'Chicken Karahi (Half)', 1, 1450, 1450);
  insertOrderItem.run(orderRes.lastInsertRowid, 1, 'Crispy Dynamite Prawns', 1, 950, 950);
}

module.exports = { db, initDb };
