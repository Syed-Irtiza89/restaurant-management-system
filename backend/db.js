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

  // 1. Settings (Berenjak branding)
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insertSetting.run('restaurant_name', 'Berenjak');
  insertSetting.run('restaurant_logo', '');
  insertSetting.run('currency', 'GBP');
  insertSetting.run('currency_symbol', '£');
  insertSetting.run('tax_rate', '0.10');
  insertSetting.run('delivery_fee', '4.50');
  insertSetting.run('opening_hours', '12:00 PM - 11:30 PM');

  // 2. Users (Admin, Staff, Customer)
  const adminHash = bcrypt.hashSync('admin123', 10);
  const staffHash = bcrypt.hashSync('staff123', 10);
  const customerHash = bcrypt.hashSync('customer123', 10);

  const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)');
  insertUser.run('Admin Manager', 'admin@restaurant.local', adminHash, 'admin', '+44 20 7946 0100');
  insertUser.run('Kitchen Staff', 'staff@restaurant.local', staffHash, 'staff', '+44 20 7946 0101');
  insertUser.run('Kian Guest', 'guest@example.com', customerHash, 'customer', '+44 7700 900123');

  // 3. Categories (Authentic Berenjak Menu Sections)
  const insertCategory = db.prepare('INSERT INTO categories (name, description, sort_order) VALUES (?, ?, ?)');
  const catMazeh = insertCategory.run('Mazeh & Dips', 'Traditional Iranian small plates, smoked dips, and warm breads', 1).lastInsertRowid;
  const catKababs = insertCategory.run('Charcoal Kababs', 'Hand-skewered meats grilled over glowing oak charcoal', 2).lastInsertRowid;
  const catKhoresht = insertCategory.run('Khoresht & Feasts', 'Slow-simmered Persian stews and house specials', 3).lastInsertRowid;
  const catSides = insertCategory.run('Rice & Sides', 'Saffron steamed rice, crispy tahdig, and fresh herb salads', 4).lastInsertRowid;
  const catDesserts = insertCategory.run('Desserts', 'Sweet Persian pastries, saffron ice cream, and baklava', 5).lastInsertRowid;
  const catDrinks = insertCategory.run('Drinks & Cocktails', 'Signature cocktails, sharbat, and traditional Persian tea', 6).lastInsertRowid;

  // 4. Menu Items (Authentic Berenjak Dishes)
  const insertItem = db.prepare(`
    INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, is_featured, prep_time_mins)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertItem.run(catMazeh, 'Kashk e Bademjoon', 'Charcoal-smoked aubergine with whey, crispy shallots, walnuts, and mint oil', 9.5, 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?w=600&q=80', 1, 1, 10);
  insertItem.run(catMazeh, 'Mirza Ghasemi', 'Smoked aubergine dip with roasted tomatoes, garlic, and poached egg', 9.0, 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=600&q=80', 1, 1, 10);
  insertItem.run(catMazeh, 'Mast o Khiar', 'Strained yogurt with cucumber, dried rose petals, and wild mint', 6.5, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80', 1, 0, 5);
  insertItem.run(catMazeh, 'Taftoon Flatbread', 'Freshly baked tandoor sourdough flatbread brushed with sesame', 4.0, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&q=80', 1, 0, 6);
  insertItem.run(catKababs, 'Koobideh Kabab', 'Hand-minced lamb shoulder and onion skewers grilled over charcoal with sumac', 18.5, 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&q=80', 1, 1, 18);
  insertItem.run(catKababs, 'Jujeh Kabab', 'Corn-fed chicken marinated in saffron, lemon, and yogurt over open fire', 17.5, 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&q=80', 1, 1, 18);
  insertItem.run(catKababs, 'Chenjeh Kabab', 'Prime marinated lamb rump skewers with charred tomato and green chili', 22.0, 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&q=80', 1, 1, 20);
  insertItem.run(catKhoresht, 'Ghormeh Sabzi', 'Slow-cooked herb stew with kidney beans, dried lime, and tender lamb', 19.0, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&q=80', 1, 1, 20);
  insertItem.run(catSides, 'Chelow Saffron Rice & Tahdig', 'Steamed basmati rice with saffron and crispy golden buttered crust', 7.5, 'https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?w=600&q=80', 1, 1, 12);
  insertItem.run(catSides, 'Salad Shirazi', 'Finely diced cucumber, tomato, red onion, fresh mint, and verjuice dressing', 6.0, 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80', 1, 0, 6);
  insertItem.run(catDesserts, 'Baklava Ice Cream Sandwich', 'Pistachio and cardamom ice cream between crisp honeyed baklava pastry', 8.5, 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=600&q=80', 1, 1, 8);
  insertItem.run(catDrinks, 'Preserved Lemon Margarita', 'Tequila, house-preserved Persian lemon, agave, and sumac salt rim', 12.5, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&q=80', 1, 0, 5);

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
  insertOrderItem.run(orderRes.lastInsertRowid, 5, 'Koobideh Kabab', 1, 18.5, 18.5);
  insertOrderItem.run(orderRes.lastInsertRowid, 1, 'Kashk e Bademjoon', 1, 9.5, 9.5);
}

module.exports = { db, initDb };
