// ===== DATA STORE =====
const DB = {
  menus: [
    { id: 1, name: 'Croissant Butter', category: 'roti', emoji: '🥐', price: 18000, desc: 'Croissant renyah dengan mentega premium', badge: 'bestseller' },
    { id: 2, name: 'Roti Tawar Gandum', category: 'roti', emoji: '🍞', price: 12000, desc: 'Roti tawar lembut dari tepung gandum pilihan', badge: '' },
    { id: 3, name: 'Baguette Klasik', category: 'roti', emoji: '🥖', price: 22000, desc: 'Baguette renyah ala Perancis', badge: '' },
    { id: 4, name: 'Roti Coklat Keju', category: 'roti', emoji: '🥐', price: 16000, desc: 'Perpaduan coklat dan keju yang sempurna', badge: 'new' },
    { id: 5, name: 'Kue Tart Stroberi', category: 'kue', emoji: '🍰', price: 25000, desc: 'Tart lembut dengan selai stroberi segar', badge: 'bestseller' },
    { id: 6, name: 'Black Forest Slice', category: 'kue', emoji: '🎂', price: 28000, desc: 'Kue coklat dengan krim dan ceri asli', badge: '' },
    { id: 7, name: 'Macaron Assorted', category: 'kue', emoji: '🍬', price: 20000, desc: 'Macaron aneka rasa isi 3 pcs', badge: 'promo' },
    { id: 8, name: 'Tiramisu Cup', category: 'kue', emoji: '🍮', price: 22000, desc: 'Tiramisu creamy dengan espresso Italia', badge: '' },
    { id: 9, name: 'Cappuccino', category: 'minuman', emoji: '☕', price: 28000, desc: 'Cappuccino susu berbusa lembut', badge: '' },
    { id: 10, name: 'Matcha Latte', category: 'minuman', emoji: '🍵', price: 30000, desc: 'Green tea Jepang dengan susu segar', badge: 'bestseller' },
    { id: 11, name: 'Fresh Orange Juice', category: 'minuman', emoji: '🍊', price: 20000, desc: 'Jus jeruk segar diperas langsung', badge: '' },
    { id: 12, name: 'Es Coklat Belgia', category: 'minuman', emoji: '🍫', price: 26000, desc: 'Minuman coklat premium dengan es batu', badge: 'new' },
  ],
  orders: [],
  nextId: 1,
  currentUser: null,
  loginTarget: null,
};

// Load from localStorage
function loadDB() {
  try {
    const saved = localStorage.getItem('bakeryorder_db');
    if (saved) {
      const data = JSON.parse(saved);
      if (data.menus) DB.menus = data.menus;
      if (data.orders) DB.orders = data.orders;
      if (data.nextId) DB.nextId = data.nextId;
    }
  } catch(e) {}
}
function saveDB() {
  try {
    localStorage.setItem('bakeryorder_db', JSON.stringify({ menus: DB.menus, orders: DB.orders, nextId: DB.nextId }));
  } catch(e) {}
}
loadDB();

// ===== CART =====
let cart = [];

function updateCartBadge() {
  const total = cart.reduce((s, i) => s + i.qty, 0);
  const badge = document.getElementById('cartBadge');
  if (total > 0) {
    badge.style.display = 'flex';
    badge.textContent = total;
  } else {
    badge.style.display = 'none';
  }
}

function addToCart(id) {
  const menu = DB.menus.find(m => m.id === id);
  if (!menu) return;
  const existing = cart.find(i => i.id === id);
  if (existing) existing.qty++;
  else cart.push({ ...menu, qty: 1 });
  updateCartBadge();
  showToast(`${menu.emoji} ${menu.name} ditambahkan ke keranjang!`);
  renderCart();
}

function changeQty(id, delta) {
  const idx = cart.findIndex(i => i.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) cart.splice(idx, 1);
  updateCartBadge();
  renderCart();
}

function getCartTotals() {
  const sub = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const tax = Math.round(sub * 0.1);
  return { sub, tax, total: sub + tax };
}

function renderCart() {
  const container = document.getElementById('cartItems');
  const footer = document.getElementById('cartFooter');
  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <div class="empty-icon">🛒</div>
        <strong>Keranjang Kosong</strong>
        <p>Tambahkan menu favorit Anda untuk memulai pesanan</p>
      </div>`;
    footer.style.display = 'none';
    return;
  }
  footer.style.display = 'block';
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-emoji">${item.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">${fmtPrice(item.price * item.qty)}</div>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="changeQty(${item.id},-1)">−</button>
        <span class="qty-display">${item.qty}</span>
        <button class="qty-btn" onclick="changeQty(${item.id},1)">+</button>
      </div>
    </div>
  `).join('');

  const { sub, tax, total } = getCartTotals();
  document.getElementById('cartSubtotal').textContent = fmtPrice(sub);
  document.getElementById('cartTax').textContent = fmtPrice(tax);
  document.getElementById('cartTotal').textContent = fmtPrice(total);
}

function openCart() {
  document.getElementById('cartSidebar').classList.add('open');
  document.getElementById('cartOverlay').classList.add('open');
  renderCart();
}
function closeCart() {
  document.getElementById('cartSidebar').classList.remove('open');
  document.getElementById('cartOverlay').classList.remove('open');
}

// ===== ORDER MODAL =====
function openOrderModal() {
  if (cart.length === 0) { showToast('⚠️ Keranjang masih kosong!'); return; }
  const { sub, tax, total } = getCartTotals();
  document.getElementById('modalSummary').innerHTML = `
    <h4>🧾 Ringkasan Pesanan</h4>
    ${cart.map(i => `
      <div class="order-summary-line">
        <span>${i.emoji} ${i.name} × ${i.qty}</span>
        <span>${fmtPrice(i.price * i.qty)}</span>
      </div>`).join('')}
    <div class="order-summary-line bold">
      <span>Total Bayar</span><span>${fmtPrice(total)}</span>
    </div>
  `;
  document.getElementById('orderModal').classList.add('open');
  closeCart();
}
function closeOrderModal() {
  document.getElementById('orderModal').classList.remove('open');
}

function placeOrder() {
  const name = document.getElementById('custName').value.trim();
  const table = document.getElementById('custTable').value;
  const payment = document.getElementById('custPayment').value;
  const note = document.getElementById('custNote').value.trim();

  if (!name) { showToast('⚠️ Nama pelanggan wajib diisi!'); return; }
  if (!table) { showToast('⚠️ Pilih nomor meja!'); return; }
  if (!payment) { showToast('⚠️ Pilih metode pembayaran!'); return; }

  const { sub, tax, total } = getCartTotals();
  const orderId = 'BO' + String(DB.nextId++).padStart(4, '0');
  const order = {
    id: orderId,
    customer: name,
    table,
    note,
    payment,
    items: [...cart],
    subtotal: sub,
    tax,
    total,
    status: 'pending',
    time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    date: new Date().toLocaleDateString('id-ID'),
  };
  DB.orders.unshift(order);
  saveDB();

  // Show success
  closeOrderModal();
  document.getElementById('successContent').innerHTML = `
    <div style="text-align:center;padding:16px 0">
      <div style="font-size:72px;margin-bottom:16px">🎉</div>
      <h3 style="font-size:22px;color:var(--brown-dark);margin-bottom:8px">Pesanan Terkirim!</h3>
      <p style="color:var(--text-muted);margin-bottom:24px">Pesanan Anda sedang diproses oleh kasir</p>
    </div>
    <div class="receipt">
      <div class="receipt-header">
        <div style="font-size:24px;margin-bottom:4px">🥐 BakeryOrder</div>
        <div style="font-size:13px;color:var(--text-muted)">Cafe Digital</div>
        <hr class="receipt-divider">
        <div style="font-size:12px">No. Pesanan: <strong>${orderId}</strong></div>
        <div style="font-size:12px">${order.date} – ${order.time}</div>
        <div style="font-size:12px">${table} | ${payment}</div>
      </div>
      <hr class="receipt-divider">
      ${order.items.map(i => `
        <div class="receipt-line">
          <span>${i.emoji} ${i.name} × ${i.qty}</span>
          <span>${fmtPrice(i.price * i.qty)}</span>
        </div>`).join('')}
      <hr class="receipt-divider">
      <div class="receipt-line"><span>Subtotal</span><span>${fmtPrice(sub)}</span></div>
      <div class="receipt-line"><span>PPN 10%</span><span>${fmtPrice(tax)}</span></div>
      <hr class="receipt-divider">
      <div class="receipt-line receipt-total"><span>TOTAL</span><span>${fmtPrice(total)}</span></div>
      ${note ? `<hr class="receipt-divider"><div style="font-size:12px">📝 ${note}</div>` : ''}
    </div>
    <button onclick="closeSuccessModal()" class="btn-primary" style="width:100%;justify-content:center;margin-top:20px;">
      🏠 Kembali ke Menu
    </button>
  `;
  document.getElementById('successModal').classList.add('open');

  // Reset
  cart = [];
  updateCartBadge();
  document.getElementById('custName').value = '';
  document.getElementById('custTable').value = '';
  document.getElementById('custNote').value = '';
  document.getElementById('custPayment').value = '';
}

function closeSuccessModal() {
  document.getElementById('successModal').classList.remove('open');
}

// ===== MENU RENDERING =====
let currentCat = 'semua';
let searchQuery = '';

function filterCat(cat) {
  currentCat = cat;
  document.querySelectorAll('.cat-tab').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  renderMenuGrid();
}

function filterMenu() {
  searchQuery = document.getElementById('searchInput').value.toLowerCase();
  renderMenuGrid();
}

function renderMenuGrid() {
  const grid = document.getElementById('menuGrid');
  let items = DB.menus;
  if (currentCat === 'promo') {
    items = items.filter(m => m.badge === 'promo' || m.badge === 'bestseller');
  } else if (currentCat !== 'semua') {
    items = items.filter(m => m.category === currentCat);
  }
  if (searchQuery) {
    items = items.filter(m => m.name.toLowerCase().includes(searchQuery) || m.desc.toLowerCase().includes(searchQuery));
  }
  if (items.length === 0) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--text-muted);font-size:16px">😕 Tidak ada menu ditemukan</div>`;
    return;
  }
  grid.innerHTML = items.map(menu => {
    const badgeHtml = menu.badge
      ? `<div class="menu-badge ${menu.badge === 'new' ? 'new' : ''}">${menu.badge === 'bestseller' ? '🏆 Bestseller' : menu.badge === 'new' ? '✨ Baru' : '🔥 Promo'}</div>`
      : '';
    return `
      <div class="menu-card">
        <div class="menu-card-img">${menu.emoji}${badgeHtml}</div>
        <div class="menu-card-body">
          <div class="menu-card-name">${menu.name}</div>
          <div class="menu-card-desc">${menu.desc || ''}</div>
          <div class="menu-card-footer">
            <div class="menu-price">${fmtPrice(menu.price)}<small>/pcs</small></div>
            <button class="add-to-cart" onclick="addToCart(${menu.id})" title="Tambah ke keranjang">+</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

// ===== KASIR PAGE =====
let orderFilter = 'semua';

function renderKasir() {
  renderOrderStats();
  renderOrdersTable();
}

function renderOrderStats() {
  const total = DB.orders.length;
  const pending = DB.orders.filter(o => o.status === 'pending').length;
  const done = DB.orders.filter(o => o.status === 'done').length;
  const revenue = DB.orders.filter(o => o.status === 'done').reduce((s, o) => s + o.total, 0);

  document.getElementById('ordersStats').innerHTML = `
    <div class="stat-card">
      <div class="stat-icon brown">📋</div>
      <div><div class="stat-label">Total Pesanan</div><div class="stat-value">${total}</div></div>
    </div>
    <div class="stat-card">
      <div class="stat-icon gold">⏳</div>
      <div><div class="stat-label">Menunggu</div><div class="stat-value">${pending}</div></div>
    </div>
    <div class="stat-card">
      <div class="stat-icon green">✅</div>
      <div><div class="stat-label">Selesai</div><div class="stat-value">${done}</div></div>
    </div>
    <div class="stat-card">
      <div class="stat-icon blue">💰</div>
      <div><div class="stat-label">Total Pendapatan</div><div class="stat-value" style="font-size:16px">${fmtPrice(revenue)}</div></div>
    </div>
  `;
}

function filterOrders(status, btn) {
  orderFilter = status;
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderOrdersTable();
}

function renderOrdersTable() {
  let orders = orderFilter === 'semua'
    ? DB.orders
    : DB.orders.filter(o => o.status === orderFilter);

  const statusMap = {
    pending: ['pending', '⏳ Baru'],
    confirmed: ['confirmed', '✅ Dikonfirmasi'],
    ready: ['ready', '🍽️ Siap'],
    done: ['done', '✔️ Selesai'],
  };

  const nextAction = {
    pending: ['confirm', 'Konfirmasi', 'Konfirmasi'],
    confirmed: ['ready', 'Siap', 'Tandai Siap'],
    ready: ['done', 'done', 'Selesai'],
    done: null,
  };

  document.getElementById('ordersBody').innerHTML = orders.length === 0
    ? `<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-muted)">Tidak ada pesanan</td></tr>`
    : orders.map(order => {
        const [cls, label] = statusMap[order.status] || ['pending', '?'];
        const action = nextAction[order.status];
        const itemsSummary = order.items.map(i => `${i.emoji}${i.qty}`).join(' ');
        return `
          <tr>
            <td><strong>${order.id}</strong></td>
            <td>${order.customer}</td>
            <td>${order.table}</td>
            <td title="${order.items.map(i => `${i.name} x${i.qty}`).join(', ')}">${itemsSummary}</td>
            <td><strong>${fmtPrice(order.total)}</strong></td>
            <td>${order.time}</td>
            <td><span class="status-badge ${cls}">${label}</span></td>
            <td>
              ${action ? `<button class="action-btn ${action[0]}" onclick="updateOrderStatus('${order.id}','${action[0]}')">${action[2]}</button>` : '<span style="color:var(--text-muted);font-size:12px">–</span>'}
            </td>
          </tr>`;
      }).join('');
}

function updateOrderStatus(id, status) {
  const order = DB.orders.find(o => o.id === id);
  if (order) {
    order.status = status;
    saveDB();
    renderKasir();
    showToast(`✅ Status pesanan ${id} diperbarui!`);
  }
}

function refreshOrders() {
  renderKasir();
  showToast('🔄 Data diperbarui!');
}

// ===== ADMIN PAGE =====
function renderAdminPage() {
  renderAdminMenuList();
  updateMenuCount();
}

function updateMenuCount() {
  document.getElementById('menuCount').textContent = `${DB.menus.length} item`;
}

function renderAdminMenuList() {
  const container = document.getElementById('adminMenuList');
  container.innerHTML = DB.menus.map(menu => `
    <div class="admin-menu-item">
      <div class="admin-menu-emoji">${menu.emoji}</div>
      <div class="admin-menu-info">
        <div class="admin-menu-name">${menu.name}</div>
        <div class="admin-menu-meta">
          <span class="tag tag-${menu.category}">${menu.category}</span>
          ${menu.badge ? ` • ${menu.badge}` : ''}
        </div>
      </div>
      <div class="admin-menu-price">${fmtPrice(menu.price)}</div>
      <div class="admin-actions">
        <button class="btn-edit" onclick="editMenu(${menu.id})">✏️</button>
        <button class="btn-delete" onclick="deleteMenu(${menu.id})">🗑️</button>
      </div>
    </div>
  `).join('');
}

function saveMenu() {
  const name = document.getElementById('menuName').value.trim();
  const category = document.getElementById('menuCategory').value;
  const emoji = document.getElementById('menuEmoji').value.trim() || '🍞';
  const price = parseInt(document.getElementById('menuPrice').value);
  const desc = document.getElementById('menuDesc').value.trim();
  const badge = document.getElementById('menuBadge').value;
  const editId = document.getElementById('editId').value;

  if (!name) { showToast('⚠️ Nama menu wajib diisi!'); return; }
  if (!price || price < 1) { showToast('⚠️ Harga tidak valid!'); return; }

  if (editId) {
    const menu = DB.menus.find(m => m.id === parseInt(editId));
    if (menu) { Object.assign(menu, { name, category, emoji, price, desc, badge }); }
    showToast('✅ Menu berhasil diperbarui!');
    cancelEdit();
  } else {
    const newId = Math.max(0, ...DB.menus.map(m => m.id)) + 1;
    DB.menus.push({ id: newId, name, category, emoji, price, desc, badge });
    showToast('✅ Menu baru berhasil ditambahkan!');
    clearAdminForm();
  }
  saveDB();
  renderAdminPage();
  renderMenuGrid();
}

function editMenu(id) {
  const menu = DB.menus.find(m => m.id === id);
  if (!menu) return;
  document.getElementById('editId').value = id;
  document.getElementById('menuName').value = menu.name;
  document.getElementById('menuCategory').value = menu.category;
  document.getElementById('menuEmoji').value = menu.emoji;
  document.getElementById('menuPrice').value = menu.price;
  document.getElementById('menuDesc').value = menu.desc || '';
  document.getElementById('menuBadge').value = menu.badge || '';
  document.getElementById('formModeIcon').textContent = '✏️';
  document.getElementById('formModeTitle').textContent = 'Edit Menu: ' + menu.name;
  document.getElementById('saveBtn').textContent = '💾 Update Menu';
  document.getElementById('cancelBtn').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit() {
  document.getElementById('editId').value = '';
  document.getElementById('formModeIcon').textContent = '➕';
  document.getElementById('formModeTitle').textContent = 'Tambah Menu Baru';
  document.getElementById('saveBtn').textContent = '➕ Simpan Menu';
  document.getElementById('cancelBtn').style.display = 'none';
  clearAdminForm();
}

function clearAdminForm() {
  ['menuName','menuEmoji','menuPrice','menuDesc'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('menuCategory').value = 'roti';
  document.getElementById('menuBadge').value = '';
}

function deleteMenu(id) {
  const menu = DB.menus.find(m => m.id === id);
  if (!menu) return;
  if (!confirm(`Hapus menu "${menu.name}"?`)) return;
  DB.menus = DB.menus.filter(m => m.id !== id);
  saveDB();
  renderAdminPage();
  renderMenuGrid();
  showToast('🗑️ Menu dihapus!');
}

// ===== AUTH =====
const USERS = {
  kasir: { user: 'kasir', pass: 'kasir123' },
  admin: { user: 'admin', pass: 'admin123' },
};
let selectedRole = 'kasir';

function selectRole(role, btn) {
  selectedRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function requireAuth(target) {
  if (DB.currentUser === target || (DB.currentUser === 'admin' && target === 'kasir')) {
    goPage(target === 'kasir' ? 'kasir' : 'admin');
    return;
  }
  DB.loginTarget = target;
  goPage('login');
  if (target === 'admin') {
    document.getElementById('role-admin').click();
  } else {
    document.getElementById('role-kasir').click();
  }
}

function doLogin() {
  const user = document.getElementById('loginUser').value.trim();
  const pass = document.getElementById('loginPass').value;
  const expected = USERS[selectedRole];
  if (!expected || user !== expected.user || pass !== expected.pass) {
    showToast('❌ Username atau password salah!');
    return;
  }
  DB.currentUser = selectedRole;
  showToast(`✅ Selamat datang, ${selectedRole}!`);
  document.getElementById('loginUser').value = '';
  document.getElementById('loginPass').value = '';
  goPage(DB.loginTarget || selectedRole);
}

// ===== NAVIGATION =====
function goPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const navMap = { home: 'nav-home', kasir: 'nav-kasir', admin: 'nav-admin' };
  const navEl = document.getElementById(navMap[name]);
  if (navEl) navEl.classList.add('active');
  if (name === 'kasir') renderKasir();
  if (name === 'admin') renderAdminPage();
  window.scrollTo({ top: 0 });
}

// ===== UTILITIES =====
function fmtPrice(n) {
  return 'Rp ' + n.toLocaleString('id-ID');
}

let toastTimeout;
function showToast(msg) {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

// ===== INIT =====
renderMenuGrid();