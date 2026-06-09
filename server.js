// ============================================================
// BakeryOrder – Backend Server (Node.js + Express + MySQL)
// ============================================================
// Install: npm install express mysql2 cors jsonwebtoken dotenv
// Jalankan: node server.js
// ============================================================

require('dotenv').config();
const express = require('express');
const mysql2 = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bakeryorder_secret_2024';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// ===== DATABASE CONNECTION =====
const pool = mysql2.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'bakeryorder',
  waitForConnections: true,
  connectionLimit: 10,
});

// ===== AUTH MIDDLEWARE =====
function authMiddleware(role) {
  return (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token tidak ditemukan' });
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (role && decoded.role !== role && decoded.role !== 'admin') {
        return res.status(403).json({ error: 'Akses ditolak' });
      }
      req.user = decoded;
      next();
    } catch (e) {
      return res.status(401).json({ error: 'Token tidak valid' });
    }
  };
}

// ===== AUTH ROUTES =====
// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { username, password, role } = req.body;
  const USERS = {
    kasir:  { username: 'kasir', password: 'kasir123', role: 'kasir' },
    admin:  { username: 'admin', password: 'admin123', role: 'admin' },
  };
  const user = Object.values(USERS).find(
    u => u.username === username && u.password === password && u.role === role
  );
  if (!user) return res.status(401).json({ error: 'Username atau password salah' });
  const token = jwt.sign({ username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, role: user.role, username: user.username });
});

// ===== MENU ROUTES =====
// GET /api/menus
app.get('/api/menus', async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = 'SELECT * FROM menus WHERE is_active = 1';
    const params = [];
    if (category && category !== 'semua') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      query += ' AND (name LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    query += ' ORDER BY category, name';
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/menus/:id
app.get('/api/menus/:id', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM menus WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Menu tidak ditemukan' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/menus (admin only)
app.post('/api/menus', authMiddleware('admin'), async (req, res) => {
  try {
    const { name, category, emoji, price, description, badge } = req.body;
    if (!name || !category || !price) {
      return res.status(400).json({ error: 'Nama, kategori, dan harga wajib diisi' });
    }
    const [result] = await pool.execute(
      'INSERT INTO menus (name, category, emoji, price, description, badge, is_active) VALUES (?,?,?,?,?,?,1)',
      [name, category, emoji || '🍞', price, description || '', badge || '']
    );
    res.status(201).json({ id: result.insertId, message: 'Menu berhasil ditambahkan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/menus/:id (admin only)
app.put('/api/menus/:id', authMiddleware('admin'), async (req, res) => {
  try {
    const { name, category, emoji, price, description, badge, is_active } = req.body;
    await pool.execute(
      'UPDATE menus SET name=?, category=?, emoji=?, price=?, description=?, badge=?, is_active=? WHERE id=?',
      [name, category, emoji, price, description, badge, is_active ?? 1, req.params.id]
    );
    res.json({ message: 'Menu berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/menus/:id (admin only) – soft delete
app.delete('/api/menus/:id', authMiddleware('admin'), async (req, res) => {
  try {
    await pool.execute('UPDATE menus SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Menu berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== ORDER ROUTES =====
// POST /api/orders (pelanggan)
app.post('/api/orders', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { customer_name, table_number, note, payment_method, items } = req.body;
    if (!customer_name || !table_number || !payment_method || !items?.length) {
      return res.status(400).json({ error: 'Data pesanan tidak lengkap' });
    }

    // Hitung total
    let subtotal = 0;
    for (const item of items) {
      const [rows] = await conn.execute('SELECT price FROM menus WHERE id = ? AND is_active = 1', [item.menu_id]);
      if (!rows.length) throw new Error(`Menu ID ${item.menu_id} tidak ditemukan`);
      subtotal += rows[0].price * item.qty;
    }
    const tax = Math.round(subtotal * 0.1);
    const total = subtotal + tax;

    // Generate order ID
    const orderId = 'BO' + Date.now().toString().slice(-6);

    // Insert order
    const [orderResult] = await conn.execute(
      `INSERT INTO orders (order_id, customer_name, table_number, note, payment_method, subtotal, tax, total, status)
       VALUES (?,?,?,?,?,?,?,?,'pending')`,
      [orderId, customer_name, table_number, note || '', payment_method, subtotal, tax, total]
    );

    // Insert order items
    for (const item of items) {
      const [menuRows] = await conn.execute('SELECT name, price FROM menus WHERE id = ?', [item.menu_id]);
      await conn.execute(
        'INSERT INTO order_items (order_id, menu_id, menu_name, qty, price) VALUES (?,?,?,?,?)',
        [orderResult.insertId, item.menu_id, menuRows[0].name, item.qty, menuRows[0].price]
      );
    }

    await conn.commit();
    res.status(201).json({ order_id: orderId, total, message: 'Pesanan berhasil dikirim!' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/orders (kasir/admin)
app.get('/api/orders', authMiddleware('kasir'), async (req, res) => {
  try {
    const { status } = req.query;
    let query = `
      SELECT o.*, GROUP_CONCAT(CONCAT(oi.qty,'×',oi.menu_name) SEPARATOR ', ') as items_summary
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
    `;
    const params = [];
    if (status && status !== 'semua') {
      query += ' WHERE o.status = ?';
      params.push(status);
    }
    query += ' GROUP BY o.id ORDER BY o.created_at DESC';
    const [rows] = await pool.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/:id (detail pesanan)
app.get('/api/orders/:id', authMiddleware('kasir'), async (req, res) => {
  try {
    const [orders] = await pool.execute('SELECT * FROM orders WHERE order_id = ?', [req.params.id]);
    if (!orders.length) return res.status(404).json({ error: 'Pesanan tidak ditemukan' });
    const [items] = await pool.execute('SELECT * FROM order_items WHERE order_id = ?', [orders[0].id]);
    res.json({ ...orders[0], items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/orders/:id/status (kasir/admin)
app.patch('/api/orders/:id/status', authMiddleware('kasir'), async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'ready', 'done', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Status tidak valid' });
    }
    await pool.execute(
      'UPDATE orders SET status = ?, updated_at = NOW() WHERE order_id = ?',
      [status, req.params.id]
    );
    res.json({ message: 'Status diperbarui' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== DASHBOARD STATS (admin) =====
app.get('/api/stats', authMiddleware('kasir'), async (req, res) => {
  try {
    const [[totals]] = await pool.execute(`
      SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) as done,
        SUM(CASE WHEN status='done' THEN total ELSE 0 END) as revenue
      FROM orders
    `);
    res.json(totals);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===== SERVE FRONTEND =====
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ===== START =====
app.listen(PORT, () => {
  console.log(`\n🥐 BakeryOrder Server running at http://localhost:${PORT}`);
  console.log(`📋 API Docs: http://localhost:${PORT}/api`);
  console.log(`🗄️  Database: ${process.env.DB_NAME || 'bakeryorder'}\n`);
});
