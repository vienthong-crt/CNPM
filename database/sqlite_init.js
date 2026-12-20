const bcrypt = require('bcryptjs');

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  user_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  status INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS user_addresses (
  address_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT 'Nhà riêng',
  full_address TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_phones (
  phone_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  label TEXT NOT NULL DEFAULT 'Số chính',
  phone_number TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categories (
  category_id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS products (
  product_id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL,
  product_name TEXT NOT NULL,
  price REAL NOT NULL CHECK (price > 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  description TEXT,
  image_url TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS cart_items (
  cart_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS orders (
  order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  note TEXT,
  total_amount REAL NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'COD' CHECK (payment_method IN ('COD', 'Bank')),
  payment_status TEXT NOT NULL DEFAULT 'Unpaid' CHECK (payment_status IN ('Unpaid', 'Paid')),
  order_status TEXT NOT NULL DEFAULT 'ChoDuyet' CHECK (order_status IN ('ChoDuyet', 'DangChuanBi', 'DangGiao', 'DaGiao', 'DaHuy')),
  paid_at TEXT,
  cancel_reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS order_details (
  order_detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price REAL NOT NULL CHECK (unit_price > 0),
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS reviews (
  review_id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS inventory_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  order_id INTEGER,
  change_quantity INTEGER NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('NhapKho', 'TruTonKho', 'HoanTonKho')),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE SET NULL
);
`;

function initSqlite(sqliteDb) {
  sqliteDb.exec(SCHEMA_SQL);
  const countRow = sqliteDb.prepare('SELECT COUNT(*) AS cnt FROM users').get();
  if (countRow && countRow.cnt > 0) return;

  const adminHash = bcrypt.hashSync('admin123', 10);
  const userHash = bcrypt.hashSync('123456', 10);

  sqliteDb.exec('BEGIN');
  try {
    const insUser = sqliteDb.prepare(
      'INSERT INTO users (full_name, email, password, phone, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insUser.run('Quản trị viên Techbox', 'admin@techbox.vn', adminHash, '0901234567', 'admin', 1, '2026-11-25 08:00:00');
    insUser.run('Nguyễn Văn An', 'nguyenvana@techbox.vn', userHash, '0912345678', 'customer', 1, '2026-11-28 09:10:00');
    insUser.run('Trần Thị Bình', 'tranthib@techbox.vn', userHash, '0923456789', 'customer', 1, '2026-12-01 11:20:00');
    insUser.run('Lê Văn Cường', 'levanc@techbox.vn', userHash, '0934567890', 'customer', 1, '2026-12-03 14:45:00');
    insUser.run('Phạm Thu Dung', 'phamthudung@techbox.vn', userHash, '0945678901', 'customer', 0, '2026-12-04 16:00:00');

    const insAddr = sqliteDb.prepare('INSERT INTO user_addresses (user_id, label, full_address, is_default) VALUES (?, ?, ?, ?)');
    insAddr.run(2, 'Nhà riêng', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 1);
    insAddr.run(2, 'Cơ quan', 'Khu Công Nghệ Cao, P. Tăng Nhơn Phú A, TP. Thủ Đức, TP.HCM', 0);
    insAddr.run(3, 'Nhà riêng', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', 1);
    insAddr.run(4, 'Nhà riêng', '48 Đỗ Xuân Hợp, P. Phước Long B, TP. Thủ Đức, TP.HCM', 1);

    const insPhone = sqliteDb.prepare('INSERT INTO user_phones (user_id, label, phone_number, is_default) VALUES (?, ?, ?, ?)');
    insPhone.run(2, 'Số chính', '0912345678', 1);
    insPhone.run(2, 'Số phụ', '0987654321', 0);
    insPhone.run(3, 'Số chính', '0923456789', 1);
    insPhone.run(4, 'Số chính', '0934567890', 1);

    const insCat = sqliteDb.prepare('INSERT INTO categories (category_name, description) VALUES (?, ?)');
    insCat.run('Điện thoại', 'Điện thoại thông minh chính hãng các phân khúc phổ thông đến cận cao cấp.');
    insCat.run('Laptop', 'Laptop học tập, văn phòng mỏng nhẹ và laptop gaming hiệu năng cao.');
    insCat.run('Tai nghe', 'Tai nghe không dây True Wireless, chụp tai Bluetooth chống ồn chủ động.');
    insCat.run('Phụ kiện', 'Củ sạc nhanh GaN, cáp sạc, chuột không dây và phụ kiện công nghệ.');

    const insProd = sqliteDb.prepare(
      'INSERT INTO products (category_id, product_name, price, stock_quantity, description, image_url, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insProd.run(2, 'Laptop TechBook Air 14 inch', 18990000, 12, 'CPU: Intel Core i5-1340P | RAM: 16GB LPDDR5 | Ổ cứng: SSD 512GB NVMe | Màn hình: 14" FHD+ IPS | Pin: 56Wh | Bảo hành: 12 tháng chính hãng.', '/images/products/laptop-air.svg', 1);
    insProd.run(2, 'Laptop Gaming NitroPro 15.6 inch', 25490000, 4, 'CPU: AMD Ryzen 7 7735HS | RAM: 16GB DDR5 | GPU: RTX 4050 6GB | SSD: 512GB | Màn hình: 15.6" FHD 144Hz | Bảo hành: 24 tháng.', '/images/products/laptop-gaming.svg', 1);
    insProd.run(1, 'Điện thoại NeoPhone OLED 6.7" 256GB', 12990000, 20, 'Màn hình: OLED 6.7" 120Hz | RAM: 8GB | Bộ nhớ: 256GB | Camera: 50MP OIS | Pin: 5000mAh sạc nhanh 67W | Bảo hành: 12 tháng.', '/images/products/phone-oled.svg', 1);
    insProd.run(1, 'Điện thoại LitePhone 6.5" 128GB', 5490000, 35, 'Màn hình: IPS 6.5" 90Hz | RAM: 6GB | Bộ nhớ: 128GB | Camera: 50MP AI | Pin: 5000mAh sạc 33W | Bảo hành: 12 tháng.', '/images/products/phone-lite.svg', 1);
    insProd.run(1, 'Điện thoại ProMax Ultra 512GB', 22490000, 3, 'Màn hình: AMOLED 6.8" LTPO 120Hz | RAM: 12GB | Bộ nhớ: 512GB | Khung titan | Chống nước IP68 | Bảo hành: 12 tháng.', '/images/products/phone-ultra.svg', 1);
    insProd.run(3, 'Tai nghe SoundPro ANC Bluetooth', 2390000, 18, 'Chống ồn chủ động ANC 42dB | Pin: 30 giờ | Bluetooth 5.3 đa điểm | Cổng sạc USB-C | Bảo hành: 12 tháng.', '/images/products/headphone-anc.svg', 1);
    insProd.run(3, 'Tai nghe AirPods Mini True Wireless', 1190000, 0, 'Thiết kế nhỏ gọn | Pin tổng 24 giờ | Kháng nước IPX4 | Mic lọc ồn đàm thoại | Bảo hành: 12 tháng.', '/images/products/earbuds-tws.svg', 1);
    insProd.run(4, 'Sạc nhanh GaN 65W 3 cổng', 590000, 48, 'Công nghệ GaN nhỏ gọn | 2 cổng USB-C + 1 USB-A | Hỗ trợ PD 3.0 & QC 4.0 | Bảo hành: 18 tháng.', '/images/products/charger-gan.svg', 1);
    insProd.run(4, 'Chuột không dây đa kết nối M300', 350000, 3, 'Kết nối 2.4GHz & Bluetooth 5.1 | DPI 800-3200 | Phím bấm êm | Pin dùng 12 tháng | Bảo hành: 12 tháng.', '/images/products/mouse-wireless.svg', 1);
    insProd.run(4, 'Cáp sạc bọc dù USB-C 100W (2m)', 190000, 60, 'Công suất tối đa 100W | Dây bọc dù chống đứt | Chiều dài 2 mét | Bảo hành: 12 tháng.', '/images/products/cable-usbc.svg', 1);

    const insCart = sqliteDb.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)');
    insCart.run(2, 1, 1);
    insCart.run(2, 8, 2);

    const insOrd = sqliteDb.prepare(
      'INSERT INTO orders (order_code, user_id, recipient_name, recipient_phone, shipping_address, note, total_amount, payment_method, payment_status, order_status, paid_at, cancel_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insOrd.run('ORD2026001', 2, 'Nguyễn Văn An', '0912345678', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 'Giao giờ hành chính', 18990000, 'COD', 'Paid', 'DaGiao', '2026-12-10 15:30:00', null, '2026-12-08 09:15:00');
    insOrd.run('ORD2026002', 4, 'Lê Văn Cường', '0934567890', '48 Đỗ Xuân Hợp, P. Phước Long B, TP. Thủ Đức, TP.HCM', null, 2390000, 'COD', 'Unpaid', 'DangGiao', null, null, '2026-12-16 14:20:00');
    insOrd.run('ORD2026003', 2, 'Nguyễn Văn An', '0912345678', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 'Gọi trước khi giao 15 phút', 22560000, 'Bank', 'Unpaid', 'ChoDuyet', null, null, '2026-12-19 10:05:00');
    insOrd.run('ORD2026004', 3, 'Trần Thị Bình', '0923456789', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', null, 25490000, 'COD', 'Unpaid', 'ChoDuyet', null, null, '2026-12-19 16:40:00');
    insOrd.run('ORD2026005', 3, 'Trần Thị Bình', '0923456789', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', 'Đã thanh toán chuyển khoản', 12990000, 'Bank', 'Paid', 'DangChuanBi', '2026-12-18 11:20:00', null, '2026-12-18 10:45:00');
    insOrd.run('ORD2025099', 5, 'Phạm Thu Dung', '0945678901', '12 Kha Vạn Cân, TP. Thủ Đức, TP.HCM', null, 350000, 'COD', 'Unpaid', 'DaHuy', null, 'Khách đổi ý khi đang chờ duyệt', '2026-12-05 18:10:00');

    const insOd = sqliteDb.prepare('INSERT INTO order_details (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)');
    insOd.run(1, 1, 1, 18990000);
    insOd.run(2, 6, 1, 2390000);
    insOd.run(3, 1, 1, 18990000);
    insOd.run(3, 6, 1, 2390000);
    insOd.run(3, 8, 2, 590000);
    insOd.run(4, 2, 1, 25490000);
    insOd.run(5, 3, 1, 12990000);
    insOd.run(6, 9, 1, 350000);

    const insRev = sqliteDb.prepare('INSERT INTO reviews (product_id, user_id, order_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    insRev.run(1, 2, 1, 5, 'Máy nhẹ, chạy mượt các tác vụ học tập và văn phòng. Đóng gói cẩn thận, giao đúng hẹn.', '2026-12-11 20:15:00');
    insRev.run(1, 3, 5, 4, 'Cấu hình tốt trong tầm giá, màn hình sắc nét, pin dùng thoải mái cả buổi học.', '2026-12-14 09:40:00');

    const insLog = sqliteDb.prepare('INSERT INTO inventory_logs (product_id, order_id, change_quantity, action_type, note, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    insLog.run(1, null, 14, 'NhapKho', 'Nhập lô hàng đầu kỳ tháng 12', '2026-12-01 08:30:00');
    insLog.run(2, null, 5, 'NhapKho', 'Nhập lô hàng đầu kỳ tháng 12', '2026-12-01 08:35:00');
    insLog.run(1, 1, -1, 'TruTonKho', 'Khách đặt đơn ORD2026001', '2026-12-08 09:15:00');
    insLog.run(6, 2, -1, 'TruTonKho', 'Khách đặt đơn ORD2026002', '2026-12-16 14:20:00');
    insLog.run(1, 3, -1, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00');
    insLog.run(6, 3, -1, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00');
    insLog.run(8, 3, -2, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00');
    insLog.run(2, 4, -1, 'TruTonKho', 'Khách đặt đơn ORD2026004', '2026-12-19 16:40:00');
    insLog.run(3, 5, -1, 'TruTonKho', 'Khách đặt đơn ORD2026005', '2026-12-18 10:45:00');
    insLog.run(9, 6, -1, 'TruTonKho', 'Khách đặt đơn ORD2025099', '2026-12-05 18:10:00');
    insLog.run(9, 6, 1, 'HoanTonKho', 'Hoàn kho đơn ORD2025099 bị hủy', '2026-12-05 19:00:00');

    sqliteDb.exec('COMMIT');
  } catch (err) {
    sqliteDb.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { initSqlite, SCHEMA_SQL };
