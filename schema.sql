

CREATE DATABASE IF NOT EXISTS bakeryorder CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bakeryorder;


CREATE TABLE IF NOT EXISTS menus (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  category    ENUM('roti','kue','minuman') NOT NULL DEFAULT 'roti',
  emoji       VARCHAR(10) DEFAULT '🍞',
  price       INT NOT NULL,
  description TEXT,
  badge       VARCHAR(30) DEFAULT '',
  is_active   TINYINT(1) DEFAULT 1,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS orders (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  order_id       VARCHAR(20) NOT NULL UNIQUE,
  customer_name  VARCHAR(100) NOT NULL,
  table_number   VARCHAR(30) NOT NULL,
  note           TEXT,
  payment_method VARCHAR(50) NOT NULL,
  subtotal       INT NOT NULL DEFAULT 0,
  tax            INT NOT NULL DEFAULT 0,
  total          INT NOT NULL DEFAULT 0,
  status         ENUM('pending','confirmed','ready','done','cancelled') DEFAULT 'pending',
  created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS order_items (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  order_id  INT NOT NULL,
  menu_id   INT NOT NULL,
  menu_name VARCHAR(100) NOT NULL,
  qty       INT NOT NULL DEFAULT 1,
  price     INT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (menu_id)  REFERENCES menus(id)
);


INSERT INTO menus (name, category, emoji, price, description, badge) VALUES
('Croissant Butter',   'roti',    '🥐', 18000, 'Croissant renyah dengan mentega premium',          'bestseller'),
('Roti Tawar Gandum',  'roti',    '🍞', 12000, 'Roti tawar lembut dari tepung gandum pilihan',     ''),
('Baguette Klasik',    'roti',    '🥖', 22000, 'Baguette renyah ala Perancis',                     ''),
('Roti Coklat Keju',   'roti',    '🥐', 16000, 'Perpaduan coklat dan keju yang sempurna',          'new'),
('Kue Tart Stroberi',  'kue',     '🍰', 25000, 'Tart lembut dengan selai stroberi segar',          'bestseller'),
('Black Forest Slice', 'kue',     '🎂', 28000, 'Kue coklat dengan krim dan ceri asli',             ''),
('Macaron Assorted',   'kue',     '🍬', 20000, 'Macaron aneka rasa isi 3 pcs',                     'promo'),
('Tiramisu Cup',       'kue',     '🍮', 22000, 'Tiramisu creamy dengan espresso Italia',            ''),
('Cappuccino',         'minuman', '☕', 28000, 'Cappuccino susu berbusa lembut',                   ''),
('Matcha Latte',       'minuman', '🍵', 30000, 'Green tea Jepang dengan susu segar',               'bestseller'),
('Fresh Orange Juice', 'minuman', '🍊', 20000, 'Jus jeruk segar diperas langsung',                 ''),
('Es Coklat Belgia',   'minuman', '🍫', 26000, 'Minuman coklat premium dengan es batu',            'new');


CREATE OR REPLACE VIEW daily_stats AS
SELECT
  DATE(created_at) AS tanggal,
  COUNT(*)         AS total_pesanan,
  SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS pesanan_selesai,
  SUM(CASE WHEN status = 'done' THEN total ELSE 0 END) AS pendapatan
FROM orders
GROUP BY DATE(created_at)
ORDER BY tanggal DESC;


SHOW TABLES;
SELECT CONCAT('✅ Database bakeryorder berhasil dibuat dengan ', COUNT(*), ' menu!') AS status FROM menus;
