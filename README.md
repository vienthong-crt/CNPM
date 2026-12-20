# Website bán hàng điện tử Techbox (Nhóm 14 – CNPM)

Hệ thống thương mại điện tử cho cửa hàng bán lẻ thiết bị điện tử quy mô nhỏ, xây dựng theo kiến trúc **MVC** với **Node.js + Express.js + EJS + Bootstrap 5 + MySQL** (hỗ trợ chuyển sang SQLite cục bộ qua `.env` để chạy thử nhanh không cần cài XAMPP).

## 1. Yêu cầu môi trường
- Node.js >= 22 (máy hiện tại chạy Node.js 24 có sẵn `node:sqlite`).
- Tùy chọn: MySQL 8.0 / XAMPP / MariaDB khi chạy chế độ `DB_CLIENT=mysql`.

## 2. Cài đặt và chạy (Chế độ mặc định SQLite – chạy ngay)
```bash
npm install
npm start
```
Mở trình duyệt tại `http://127.0.0.1:3000`. Cơ sở dữ liệu `database/techbox.sqlite` (đủ 10 bảng và dữ liệu mẫu) được tự động tạo khi chạy lần đầu.

## 3. Chạy trên MySQL thật
1. Import `database/schema.sql` rồi `database/seed.sql` vào MySQL Workbench hoặc phpMyAdmin.
2. Đổi trong `.env`:
   ```env
   DB_CLIENT=mysql
   MYSQL_HOST=127.0.0.1
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=mat_khau_cua_ban
   MYSQL_DATABASE=techbox_db
   ```
3. Chạy `npm start`.

## 4. Tài khoản thử nghiệm
- **Khách hàng**: `nguyenvana@techbox.vn` / `123456`
- **Quản trị viên (Admin)**: `admin@techbox.vn` / `admin123`
- **Khách hàng bị khóa (test khóa TK)**: `phamthudung@techbox.vn` / `123456`

## 5. Chạy kiểm thử tự động (16 kịch bản tích hợp)
```bash
npm test
```
