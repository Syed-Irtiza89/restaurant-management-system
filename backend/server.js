const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'rms_super_secret_key_change_in_prod';

app.use(cors());
app.use(express.json());

// Initialize database & seed data
initDb();

// --- Auth Middleware ---
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

function requireAdminOrStaff(req, res, next) {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'staff')) {
    return res.status(403).json({ error: 'Admin or staff access required' });
  }
  next();
}

// --- Health Check ---
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// --- Auth Routes ---
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '24h' });
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone }
  });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password required' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
    .run(name, email, hash, 'customer', phone || null);

  const token = jwt.sign({ id: result.lastInsertRowid, email, role: 'customer', name }, JWT_SECRET, { expiresIn: '24h' });
  res.status(201).json({
    token,
    user: { id: result.lastInsertRowid, name, email, role: 'customer', phone: phone || null }
  });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, name, email, role, phone, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// --- Settings Routes ---
app.get('/api/settings', (req, res) => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

app.put('/api/settings', authenticateToken, requireAdminOrStaff, (req, res) => {
  const updates = req.body;
  const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [key, value] of Object.entries(updates)) {
    upsert.run(key, String(value ?? ''));
  }
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = {};
  for (const row of rows) settings[row.key] = row.value;
  res.json(settings);
});

// --- Categories Routes ---
app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
  res.json(categories);
});

app.post('/api/categories', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { name, description, sort_order, is_active } = req.body;
  if (!name) return res.status(400).json({ error: 'Category name is required' });
  const result = db.prepare('INSERT INTO categories (name, description, sort_order, is_active) VALUES (?, ?, ?, ?)')
    .run(name, description || '', sort_order || 0, is_active !== undefined ? (is_active ? 1 : 0) : 1);
  const created = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

app.put('/api/categories/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { name, description, sort_order, is_active } = req.body;
  db.prepare('UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description), sort_order = COALESCE(?, sort_order), is_active = COALESCE(?, is_active) WHERE id = ?')
    .run(name ?? null, description ?? null, sort_order ?? null, is_active !== undefined ? (is_active ? 1 : 0) : null, req.params.id);
  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Category not found' });
  res.json(updated);
});

app.delete('/api/categories/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const info = db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Category not found' });
  res.json({ deleted: true });
});

// --- Menu Items Routes ---
app.get('/api/menu', (req, res) => {
  const { category_id, available_only, search } = req.query;
  let sql = `
    SELECT m.*, c.name as category_name 
    FROM menu_items m 
    JOIN categories c ON m.category_id = c.id 
    WHERE 1=1
  `;
  const params = [];
  if (category_id) {
    sql += ' AND m.category_id = ?';
    params.push(category_id);
  }
  if (available_only === 'true') {
    sql += ' AND m.is_available = 1';
  }
  if (search) {
    sql += ' AND (m.name LIKE ? OR m.description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY c.sort_order ASC, m.is_featured DESC, m.id ASC';
  const items = db.prepare(sql).all(...params);
  res.json(items);
});

app.post('/api/menu', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { category_id, name, description, price, image_url, is_available, is_featured, prep_time_mins } = req.body;
  if (!category_id || !name || price === undefined) {
    return res.status(400).json({ error: 'category_id, name, and price are required' });
  }
  const result = db.prepare(`
    INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, is_featured, prep_time_mins)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    category_id,
    name,
    description || '',
    Number(price),
    image_url || '',
    is_available !== undefined ? (is_available ? 1 : 0) : 1,
    is_featured ? 1 : 0,
    prep_time_mins || 15
  );
  const created = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

app.put('/api/menu/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { category_id, name, description, price, image_url, is_available, is_featured, prep_time_mins } = req.body;
  db.prepare(`
    UPDATE menu_items SET
      category_id = COALESCE(?, category_id),
      name = COALESCE(?, name),
      description = COALESCE(?, description),
      price = COALESCE(?, price),
      image_url = COALESCE(?, image_url),
      is_available = COALESCE(?, is_available),
      is_featured = COALESCE(?, is_featured),
      prep_time_mins = COALESCE(?, prep_time_mins)
    WHERE id = ?
  `).run(
    category_id ?? null,
    name ?? null,
    description ?? null,
    price !== undefined ? Number(price) : null,
    image_url ?? null,
    is_available !== undefined ? (is_available ? 1 : 0) : null,
    is_featured !== undefined ? (is_featured ? 1 : 0) : null,
    prep_time_mins ?? null,
    req.params.id
  );
  const updated = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Menu item not found' });
  res.json(updated);
});

app.delete('/api/menu/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const info = db.prepare('DELETE FROM menu_items WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Menu item not found' });
  res.json({ deleted: true });
});

// --- Tables Routes ---
app.get('/api/tables', (req, res) => {
  const tables = db.prepare('SELECT * FROM tables ORDER BY table_number ASC').all();
  res.json(tables);
});

app.post('/api/tables', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { table_number, capacity, status, location } = req.body;
  if (!table_number) return res.status(400).json({ error: 'table_number is required' });
  const result = db.prepare('INSERT INTO tables (table_number, capacity, status, location) VALUES (?, ?, ?, ?)')
    .run(table_number, capacity || 4, status || 'available', location || 'Main Hall');
  res.status(201).json(db.prepare('SELECT * FROM tables WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/tables/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { table_number, capacity, status, location } = req.body;
  db.prepare('UPDATE tables SET table_number = COALESCE(?, table_number), capacity = COALESCE(?, capacity), status = COALESCE(?, status), location = COALESCE(?, location) WHERE id = ?')
    .run(table_number ?? null, capacity ?? null, status ?? null, location ?? null, req.params.id);
  const updated = db.prepare('SELECT * FROM tables WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Table not found' });
  res.json(updated);
});

app.delete('/api/tables/:id', authenticateToken, requireAdminOrStaff, (req, res) => {
  const info = db.prepare('DELETE FROM tables WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Table not found' });
  res.json({ deleted: true });
});

// --- Reservations Routes ---
app.get('/api/reservations', authenticateToken, requireAdminOrStaff, (req, res) => {
  const reservations = db.prepare(`
    SELECT r.*, t.table_number 
    FROM reservations r 
    LEFT JOIN tables t ON r.table_id = t.id 
    ORDER BY r.reservation_date DESC, r.reservation_time DESC
  `).all();
  res.json(reservations);
});

app.post('/api/reservations', (req, res) => {
  const { customer_name, customer_email, customer_phone, party_size, reservation_date, reservation_time, notes } = req.body;
  if (!customer_name || !customer_phone || !party_size || !reservation_date || !reservation_time) {
    return res.status(400).json({ error: 'Missing required reservation fields' });
  }
  const result = db.prepare(`
    INSERT INTO reservations (customer_name, customer_email, customer_phone, party_size, reservation_date, reservation_time, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(customer_name, customer_email || '', customer_phone, Number(party_size), reservation_date, reservation_time, notes || '');

  const created = db.prepare('SELECT * FROM reservations WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

app.put('/api/reservations/:id/status', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { status, table_id } = req.body;
  db.prepare('UPDATE reservations SET status = COALESCE(?, status), table_id = COALESCE(?, table_id) WHERE id = ?')
    .run(status ?? null, table_id ?? null, req.params.id);
  const updated = db.prepare('SELECT * FROM reservations WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Reservation not found' });
  res.json(updated);
});

// --- Orders Routes ---
app.get('/api/orders', authenticateToken, requireAdminOrStaff, (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, t.table_number 
    FROM orders o 
    LEFT JOIN tables t ON o.table_id = t.id 
    ORDER BY o.created_at DESC
  `).all();

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  for (const order of orders) {
    order.items = getItems.all(order.id);
  }
  res.json(orders);
});

// Public order tracking by order_number
app.get('/api/orders/track/:orderNumber', (req, res) => {
  const order = db.prepare(`
    SELECT o.*, t.table_number 
    FROM orders o 
    LEFT JOIN tables t ON o.table_id = t.id 
    WHERE o.order_number = ?
  `).get(req.params.orderNumber.toUpperCase());

  if (!order) return res.status(404).json({ error: 'Order not found' });
  order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
  res.json(order);
});

app.post('/api/orders', (req, res) => {
  const { customer_name, customer_phone, order_type, table_id, delivery_address, payment_method, notes, items } = req.body;
  if (!customer_name || !customer_phone || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Customer details and at least one item are required' });
  }

  // Fetch tax_rate and delivery_fee from settings
  const taxSetting = db.prepare("SELECT value FROM settings WHERE key = 'tax_rate'").get();
  const deliverySetting = db.prepare("SELECT value FROM settings WHERE key = 'delivery_fee'").get();
  const taxRate = taxSetting ? parseFloat(taxSetting.value) : 0.08;
  const baseDeliveryFee = deliverySetting ? parseFloat(deliverySetting.value) : 150;

  let subtotal = 0;
  const resolvedItems = [];
  const getMenuItem = db.prepare('SELECT id, name, price FROM menu_items WHERE id = ?');

  for (const item of items) {
    const dbItem = getMenuItem.get(item.menu_item_id);
    if (!dbItem) return res.status(400).json({ error: `Invalid menu_item_id: ${item.menu_item_id}` });
    const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
    const total_price = dbItem.price * qty;
    subtotal += total_price;
    resolvedItems.push({
      menu_item_id: dbItem.id,
      item_name: dbItem.name,
      quantity: qty,
      unit_price: dbItem.price,
      total_price,
      special_instructions: item.special_instructions || ''
    });
  }

  const tax = Math.round(subtotal * taxRate);
  const delivery_fee = order_type === 'delivery' ? baseDeliveryFee : 0;
  const total = subtotal + tax + delivery_fee;
  const orderNumber = 'ORD-' + Math.floor(1000 + Math.random() * 9000) + '-' + Date.now().toString().slice(-3);

  const orderResult = db.prepare(`
    INSERT INTO orders (order_number, customer_name, customer_phone, order_type, table_id, delivery_address, status, subtotal, tax, delivery_fee, total, payment_method, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)
  `).run(
    orderNumber,
    customer_name,
    customer_phone,
    order_type || 'dine_in',
    table_id || null,
    delivery_address || null,
    subtotal,
    tax,
    delivery_fee,
    total,
    payment_method || 'cash',
    notes || ''
  );

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price, total_price, special_instructions)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ri of resolvedItems) {
    insertOrderItem.run(orderResult.lastInsertRowid, ri.menu_item_id, ri.item_name, ri.quantity, ri.unit_price, ri.total_price, ri.special_instructions);
  }

  const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderResult.lastInsertRowid);
  createdOrder.items = resolvedItems;
  res.status(201).json(createdOrder);
});

app.put('/api/orders/:id/status', authenticateToken, requireAdminOrStaff, (req, res) => {
  const { status, payment_status } = req.body;
  db.prepare('UPDATE orders SET status = COALESCE(?, status), payment_status = COALESCE(?, payment_status) WHERE id = ?')
    .run(status ?? null, payment_status ?? null, req.params.id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!updated) return res.status(404).json({ error: 'Order not found' });
  res.json(updated);
});

// --- Dashboard Stats ---
app.get('/api/dashboard/stats', authenticateToken, requireAdminOrStaff, (req, res) => {
  const totalRevenue = db.prepare("SELECT COALESCE(SUM(total), 0) as total FROM orders WHERE status != 'cancelled'").get().total;
  const activeOrders = db.prepare("SELECT COUNT(*) as count FROM orders WHERE status IN ('pending', 'confirmed', 'preparing', 'ready')").get().count;
  const pendingReservations = db.prepare("SELECT COUNT(*) as count FROM reservations WHERE status = 'pending'").get().count;
  const totalMenuItems = db.prepare("SELECT COUNT(*) as count FROM menu_items").get().count;
  const availableTables = db.prepare("SELECT COUNT(*) as count FROM tables WHERE status = 'available'").get().count;
  const totalTables = db.prepare("SELECT COUNT(*) as count FROM tables").get().count;

  res.json({
    totalRevenue,
    activeOrders,
    pendingReservations,
    totalMenuItems,
    availableTables,
    totalTables
  });
});

// Serve frontend build in production
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendDist, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Restaurant Management Backend running on http://localhost:${PORT}`);
});
