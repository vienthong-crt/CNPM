USE techbox_db;

-- Tai khoan mac dinh (mat khau: admin123 / 123456)
-- Hash bcryptjs cost 10 duoc tao bang sqlite_init.js hoac script Node
INSERT INTO users (full_name, email, password, phone, role, status) VALUES
('Quản trị viên Techbox', 'admin@techbox.vn', '$2a$10$wX5k2gL0zU7P3v1mQ9rK4e8yB6nT2jF1hD0sC5vW8xA3zE7qR9pO2', '0901234567', 'admin', 1),
('Nguyễn Văn An', 'nguyenvana@techbox.vn', '$2a$10$qT7m4hJ2xP9K1v5nR8wL3e6yB2nT4jF9hD1sC8vW5xA0zE3qR6pO7', '0912345678', 'customer', 1),
('Trần Thị Bình', 'tranthib@techbox.vn', '$2a$10$qT7m4hJ2xP9K1v5nR8wL3e6yB2nT4jF9hD1sC8vW5xA0zE3qR6pO7', '0923456789', 'customer', 1),
('Lê Văn Cường', 'levanc@techbox.vn', '$2a$10$qT7m4hJ2xP9K1v5nR8wL3e6yB2nT4jF9hD1sC8vW5xA0zE3qR6pO7', '0934567890', 'customer', 1),
('Phạm Thu Dung', 'phamthudung@techbox.vn', '$2a$10$qT7m4hJ2xP9K1v5nR8wL3e6yB2nT4jF9hD1sC8vW5xA0zE3qR6pO7', '0945678901', 'customer', 0);

-- Ghi chu: de dang nhap bang mat khau ro (admin123 / 123456) khi chay MySQL thuc te,
-- chay lenh `node database/reset_passwords.js` sau khi import seed.sql de cap nhat hash bcrypt hop le.

INSERT INTO user_addresses (user_id, label, full_address, is_default) VALUES
(2, 'Nhà riêng', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 1),
(2, 'Cơ quan', 'Khu Công Nghệ Cao, P. Tăng Nhơn Phú A, TP. Thủ Đức, TP.HCM', 0),
(3, 'Nhà riêng', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', 1),
(4, 'Nhà riêng', '48 Đỗ Xuân Hợp, P. Phước Long B, TP. Thủ Đức, TP.HCM', 1);

INSERT INTO user_phones (user_id, label, phone_number, is_default) VALUES
(2, 'Số chính', '0912345678', 1),
(2, 'Số phụ', '0987654321', 0),
(3, 'Số chính', '0923456789', 1),
(4, 'Số chính', '0934567890', 1);

INSERT INTO categories (category_name, description) VALUES
('Điện thoại', 'Điện thoại thông minh chính hãng các phân khúc phổ thông đến cận cao cấp.'),
('Laptop', 'Laptop học tập, văn phòng mỏng nhẹ và laptop gaming hiệu năng cao.'),
('Tai nghe', 'Tai nghe không dây True Wireless, chụp tai Bluetooth chống ồn chủ động.'),
('Phụ kiện', 'Củ sạc nhanh GaN, cáp sạc, chuột không dây và phụ kiện công nghệ.');

INSERT INTO products (category_id, product_name, price, stock_quantity, description, image_url, is_active) VALUES
(2, 'Laptop TechBook Air 14 inch', 18990000, 12, 'CPU: Intel Core i5-1340P | RAM: 16GB LPDDR5 | Ổ cứng: SSD 512GB NVMe | Màn hình: 14" FHD+ IPS | Pin: 56Wh | Bảo hành: 12 tháng chính hãng.', '/images/products/laptop-air.svg', 1),
(2, 'Laptop Gaming NitroPro 15.6 inch', 25490000, 4, 'CPU: AMD Ryzen 7 7735HS | RAM: 16GB DDR5 | GPU: RTX 4050 6GB | SSD: 512GB | Màn hình: 15.6" FHD 144Hz | Bảo hành: 24 tháng.', '/images/products/laptop-gaming.svg', 1),
(1, 'Điện thoại NeoPhone OLED 6.7" 256GB', 12990000, 20, 'Màn hình: OLED 6.7" 120Hz | RAM: 8GB | Bộ nhớ: 256GB | Camera: 50MP OIS | Pin: 5000mAh sạc nhanh 67W | Bảo hành: 12 tháng.', '/images/products/phone-oled.svg', 1),
(1, 'Điện thoại LitePhone 6.5" 128GB', 5490000, 35, 'Màn hình: IPS 6.5" 90Hz | RAM: 6GB | Bộ nhớ: 128GB | Camera: 50MP AI | Pin: 5000mAh sạc 33W | Bảo hành: 12 tháng.', '/images/products/phone-lite.svg', 1),
(1, 'Điện thoại ProMax Ultra 512GB', 22490000, 3, 'Màn hình: AMOLED 6.8" LTPO 120Hz | RAM: 12GB | Bộ nhớ: 512GB | Khung titan | Chống nước IP68 | Bảo hành: 12 tháng.', '/images/products/phone-ultra.svg', 1),
(3, 'Tai nghe SoundPro ANC Bluetooth', 2390000, 18, 'Chống ồn chủ động ANC 42dB | Pin: 30 giờ | Bluetooth 5.3 đa điểm | Cổng sạc USB-C | Bảo hành: 12 tháng.', '/images/products/headphone-anc.svg', 1),
(3, 'Tai nghe AirPods Mini True Wireless', 1190000, 0, 'Thiết kế nhỏ gọn | Pin tổng 24 giờ | Kháng nước IPX4 | Mic lọc ồn đàm thoại | Bảo hành: 12 tháng.', '/images/products/earbuds-tws.svg', 1),
(4, 'Sạc nhanh GaN 65W 3 cổng', 590000, 48, 'Công nghệ GaN nhỏ gọn | 2 cổng USB-C + 1 USB-A | Hỗ trợ PD 3.0 & QC 4.0 | Bảo hành: 18 tháng.', '/images/products/charger-gan.svg', 1),
(4, 'Chuột không dây đa kết nối M300', 350000, 3, 'Kết nối 2.4GHz & Bluetooth 5.1 | DPI 800-3200 | Phím bấm êm | Pin dùng 12 tháng | Bảo hành: 12 tháng.', '/images/products/mouse-wireless.svg', 1),
(4, 'Cáp sạc bọc dù USB-C 100W (2m)', 190000, 60, 'Công suất tối đa 100W | Dây bọc dù chống đứt | Chiều dài 2 mét | Bảo hành: 12 tháng.', '/images/products/cable-usbc.svg', 1);

INSERT INTO cart_items (user_id, product_id, quantity) VALUES
(2, 1, 1),
(2, 8, 2);

INSERT INTO orders (order_code, user_id, recipient_name, recipient_phone, shipping_address, note, total_amount, payment_method, payment_status, order_status, paid_at, cancel_reason, created_at) VALUES
('ORD2026001', 2, 'Nguyễn Văn An', '0912345678', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 'Giao giờ hành chính', 18990000, 'COD', 'Paid', 'DaGiao', '2026-12-10 15:30:00', NULL, '2026-12-08 09:15:00'),
('ORD2026002', 4, 'Lê Văn Cường', '0934567890', '48 Đỗ Xuân Hợp, P. Phước Long B, TP. Thủ Đức, TP.HCM', NULL, 2390000, 'COD', 'Unpaid', 'DangGiao', NULL, NULL, '2026-12-16 14:20:00'),
('ORD2026003', 2, 'Nguyễn Văn An', '0912345678', '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM', 'Gọi trước khi giao 15 phút', 22560000, 'Bank', 'Unpaid', 'ChoDuyet', NULL, NULL, '2026-12-19 10:05:00'),
('ORD2026004', 3, 'Trần Thị Bình', '0923456789', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', NULL, 25490000, 'COD', 'Unpaid', 'ChoDuyet', NULL, NULL, '2026-12-19 16:40:00'),
('ORD2026005', 3, 'Trần Thị Bình', '0923456789', '215 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM', 'Đã thanh toán chuyển khoản', 12990000, 'Bank', 'Paid', 'DangChuanBi', '2026-12-18 11:20:00', NULL, '2026-12-18 10:45:00'),
('ORD2025099', 5, 'Phạm Thu Dung', '0945678901', '12 Kha Vạn Cân, TP. Thủ Đức, TP.HCM', NULL, 350000, 'COD', 'Unpaid', 'DaHuy', NULL, 'Khách đổi ý khi đang chờ duyệt', '2026-12-05 18:10:00');

INSERT INTO order_details (order_id, product_id, quantity, unit_price) VALUES
(1, 1, 1, 18990000),
(2, 6, 1, 2390000),
(3, 1, 1, 18990000),
(3, 6, 1, 2390000),
(3, 8, 2, 590000),
(4, 2, 1, 25490000),
(5, 3, 1, 12990000),
(6, 9, 1, 350000);

INSERT INTO reviews (product_id, user_id, order_id, rating, comment, created_at) VALUES
(1, 2, 1, 5, 'Máy nhẹ, chạy mượt các tác vụ học tập và văn phòng. Đóng gói cẩn thận, giao đúng hẹn.', '2026-12-11 20:15:00'),
(1, 3, 5, 4, 'Cấu hình tốt trong tầm giá, màn hình sắc nét, sạc nhanh tiện lợi.', '2026-12-14 09:40:00');

INSERT INTO inventory_logs (product_id, order_id, change_quantity, action_type, note, created_at) VALUES
(1, NULL, 14, 'NhapKho', 'Nhập lô hàng đầu kỳ tháng 12', '2026-12-01 08:30:00'),
(2, NULL, 5, 'NhapKho', 'Nhập lô hàng đầu kỳ tháng 12', '2026-12-01 08:35:00'),
(1, 1, -1, 'TruTonKho', 'Khách đặt đơn ORD2026001', '2026-12-08 09:15:00'),
(6, 2, -1, 'TruTonKho', 'Khách đặt đơn ORD2026002', '2026-12-16 14:20:00'),
(1, 3, -1, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00'),
(6, 3, -1, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00'),
(8, 3, -2, 'TruTonKho', 'Khách đặt đơn ORD2026003', '2026-12-19 10:05:00'),
(2, 4, -1, 'TruTonKho', 'Khách đặt đơn ORD2026004', '2026-12-19 16:40:00'),
(3, 5, -1, 'TruTonKho', 'Khách đặt đơn ORD2026005', '2026-12-18 10:45:00'),
(9, 6, -1, 'TruTonKho', 'Khách đặt đơn ORD2025099', '2026-12-05 18:10:00'),
(9, 6, 1, 'HoanTonKho', 'Hoàn kho đơn ORD2025099 bị hủy', '2026-12-05 19:00:00');
