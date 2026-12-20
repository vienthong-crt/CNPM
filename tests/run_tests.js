const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Use isolated temp SQLite database for tests so demo DB stays clean
const tmpDb = path.join(os.tmpdir(), `techbox_test_${Date.now()}.sqlite`);
process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_PATH = tmpDb;
process.env.PORT = '0';

const app = require('../app');
const db = require('../config/db');

class Client {
  constructor(baseUrl) {
    this.base = baseUrl;
    this.cookie = '';
  }
  async req(urlPath, { method = 'GET', form = null } = {}) {
    const headers = {};
    if (this.cookie) headers['Cookie'] = this.cookie;
    let body;
    if (form) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(form).toString();
    }
    const res = await fetch(this.base + urlPath, { method, headers, body, redirect: 'manual' });
    const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of sc) {
      const kv = c.split(';')[0];
      if (kv.startsWith('connect.sid=')) this.cookie = kv;
    }
    const text = await res.text();
    return { status: res.status, location: res.headers.get('location') || '', text };
  }
}

async function run() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const results = [];

  async function tc(code, name, fn) {
    try {
      const note = await fn();
      results.push({ code, name, status: 'Đạt (Pass)', note: note || '' });
      console.log(`PASS ${code}: ${name}`);
    } catch (err) {
      results.push({ code, name, status: 'Lỗi (Fail)', note: err.message });
      console.error(`FAIL ${code}: ${name} -> ${err.message}`);
    }
  }

  const guest = new Client(base);
  const cust = new Client(base);
  const admin = new Client(base);

  try {
    await tc('TC01', 'Khách vãng lai xem, tìm kiếm, lọc và xem chi tiết SP (UC01)', async () => {
      const r1 = await guest.req('/');
      assert.equal(r1.status, 200);
      assert.ok(r1.text.includes('Techbox'));
      const r2 = await guest.req('/?q=Laptop&category=2&price=over15&inStock=1');
      assert.equal(r2.status, 200);
      assert.ok(r2.text.includes('Laptop TechBook Air 14 inch'));
      const r3 = await guest.req('/products/1');
      assert.equal(r3.status, 200);
      assert.ok(r3.text.includes('Thông số kỹ thuật'));
      return 'Hiển thị đủ danh sách, lọc kết hợp và trang chi tiết.';
    });

    await tc('TC02', 'Đăng ký hợp lệ và chặn trùng Email/SĐT (UC02)', async () => {
      const dup = await guest.req('/register', {
        method: 'POST',
        form: { full_name: 'Test Dup', email: 'nguyenvana@techbox.vn', phone: '0999888777', password: 'password1', confirm_password: 'password1' },
      });
      assert.equal(dup.status, 409);
      const ok = await guest.req('/register', {
        method: 'POST',
        form: { full_name: 'Hoàng Minh Test', email: 'hoangminh@techbox.vn', phone: '0977666555', password: 'password1', confirm_password: 'password1' },
      });
      assert.equal(ok.status, 302);
      assert.equal(ok.location, '/login');
      const row = await db.queryOne('SELECT role, status FROM users WHERE email = ?', ['hoangminh@techbox.vn']);
      assert.equal(row.role, 'customer');
      assert.equal(Number(row.status), 1);
      return 'Chặn trùng 409; tạo mới role=customer, status=1.';
    });

    await tc('TC03', 'Đăng nhập đúng/sai mật khẩu và phân quyền (UC03)', async () => {
      const bad = await cust.req('/login', { method: 'POST', form: { email: 'nguyenvana@techbox.vn', password: 'wrong' } });
      assert.equal(bad.status, 401);
      const ok = await cust.req('/login', { method: 'POST', form: { email: 'nguyenvana@techbox.vn', password: '123456' } });
      assert.equal(ok.status, 302);
      assert.equal(ok.location, '/');
      const denied = await cust.req('/admin/dashboard');
      assert.equal(denied.status, 403);
      const aok = await admin.req('/login', { method: 'POST', form: { email: 'admin@techbox.vn', password: 'admin123' } });
      assert.equal(aok.status, 302);
      assert.equal(aok.location, '/admin/dashboard');
      return 'Sai MK trả 401; customer truy cập /admin trả 403.';
    });

    await tc('TC04', 'Tài khoản bị khóa bị từ chối đăng nhập (UC03/UC12)', async () => {
      const locked = new Client(base);
      const r = await locked.req('/login', { method: 'POST', form: { email: 'phamthudung@techbox.vn', password: '123456' } });
      assert.equal(r.status, 403);
      assert.ok(r.text.includes('bị khóa'));
      return 'Tài khoản status=0 bị chặn 403.';
    });

    await tc('TC05', 'Cập nhật hồ sơ, đổi mật khẩu và sổ địa chỉ/SĐT (UC04)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password1' } });
      await u.req('/profile/info', { method: 'POST', form: { full_name: 'Hoàng Minh Updated' } });
      await u.req('/profile/addresses', { method: 'POST', form: { label: 'Nhà riêng', full_address: '10 Võ Văn Ngân, Thủ Đức' } });
      await u.req('/profile/phones', { method: 'POST', form: { label: 'Số phụ', phone_number: '0966555444' } });
      await u.req('/profile/password', { method: 'POST', form: { old_password: 'password1', new_password: 'password2', confirm_password: 'password2' } });
      const user = await db.queryOne('SELECT full_name, user_id FROM users WHERE email = ?', ['hoangminh@techbox.vn']);
      assert.equal(user.full_name, 'Hoàng Minh Updated');
      const addrs = await db.query('SELECT * FROM user_addresses WHERE user_id = ?', [user.user_id]);
      assert.equal(addrs.length, 1);
      assert.equal(Number(addrs[0].is_default), 1);
      const u2 = new Client(base);
      const relogin = await u2.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      assert.equal(relogin.status, 302);
      return 'Cập nhật tên, MK, địa chỉ mặc định & SĐT thành công.';
    });

    await tc('TC06', 'Thêm giỏ hàng, cộng dồn và chặn vượt tồn kho (UC05)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      await u.req('/cart/add', { method: 'POST', form: { product_id: 9, quantity: 2 } });
      await u.req('/cart/add', { method: 'POST', form: { product_id: 9, quantity: 1 } });
      // stock for product 9 is 3, adding 1 more must fail
      await u.req('/cart/add', { method: 'POST', form: { product_id: 9, quantity: 1 } });
      const ci = await db.queryOne(
        'SELECT ci.quantity FROM cart_items ci JOIN users u ON u.user_id = ci.user_id WHERE u.email = ? AND ci.product_id = 9',
        ['hoangminh@techbox.vn']
      );
      assert.equal(Number(ci.quantity), 3);
      return 'Cộng dồn đúng 3 và chặn thêm vượt tồn kho.';
    });

    let codOrderId = null;
    await tc('TC07', 'Đặt hàng COD: tạo đơn, trừ kho & xóa giỏ hàng (UC06)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      const stockBefore = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 9')).stock_quantity);
      const r = await u.req('/checkout', {
        method: 'POST',
        form: { recipient_name: 'Hoàng Minh', recipient_phone: '0977666555', shipping_address: '10 Võ Văn Ngân, Thủ Đức', payment_method: 'COD' },
      });
      assert.equal(r.status, 302);
      const stockAfter = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 9')).stock_quantity);
      assert.equal(stockAfter, stockBefore - 3);
      const ord = await db.queryOne(
        'SELECT o.* FROM orders o JOIN users u ON u.user_id = o.user_id WHERE u.email = ? ORDER BY o.order_id DESC LIMIT 1',
        ['hoangminh@techbox.vn']
      );
      codOrderId = ord.order_id;
      assert.equal(ord.order_status, 'ChoDuyet');
      assert.equal(ord.payment_status, 'Unpaid');
      const log = await db.queryOne("SELECT * FROM inventory_logs WHERE order_id = ? AND action_type = 'TruTonKho'", [codOrderId]);
      assert.ok(log && Number(log.change_quantity) === -3);
      const cartLeft = await db.queryOne('SELECT COUNT(*) AS cnt FROM cart_items WHERE user_id = ?', [ord.user_id]);
      assert.equal(Number(cartLeft.cnt), 0);
      return `Tạo ${ord.order_code}, trừ 3 kho, ghi TruTonKho, xóa giỏ.`;
    });

    let bankOrderId = null;
    await tc('TC08', 'Đặt hàng Bank: giữ kho và chặn duyệt khi chưa Paid (UC06/UC11)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      await u.req('/cart/add', { method: 'POST', form: { product_id: 4, quantity: 1 } });
      await u.req('/checkout', {
        method: 'POST',
        form: { recipient_name: 'Hoàng Minh', recipient_phone: '0977666555', shipping_address: '10 Võ Văn Ngân, Thủ Đức', payment_method: 'Bank' },
      });
      const ord = await db.queryOne(
        'SELECT o.* FROM orders o JOIN users u ON u.user_id = o.user_id WHERE u.email = ? ORDER BY o.order_id DESC LIMIT 1',
        ['hoangminh@techbox.vn']
      );
      bankOrderId = ord.order_id;
      await admin.req(`/admin/orders/${bankOrderId}/status`, { method: 'POST', form: { action: 'approve' } });
      const after = await db.queryOne('SELECT order_status FROM orders WHERE order_id = ?', [bankOrderId]);
      assert.equal(after.order_status, 'ChoDuyet');
      return 'Đơn Bank Unpaid bị chặn chuyển sang DangChuanBi.';
    });

    await tc('TC09', 'Admin xác nhận đã thanh toán chuyển khoản (UC11)', async () => {
      await admin.req(`/admin/orders/${bankOrderId}/confirm-paid`, { method: 'POST' });
      const ord = await db.queryOne('SELECT payment_status, paid_at FROM orders WHERE order_id = ?', [bankOrderId]);
      assert.equal(ord.payment_status, 'Paid');
      assert.ok(ord.paid_at);
      return 'Cập nhật payment_status=Paid và ghi paid_at.';
    });

    await tc('TC10', 'Vòng đời đơn: Duyệt → Đang giao → Đã giao & khóa (UC10)', async () => {
      const stockBeforeApprove = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 4')).stock_quantity);
      await admin.req(`/admin/orders/${bankOrderId}/status`, { method: 'POST', form: { action: 'approve' } });
      const stockAfterApprove = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 4')).stock_quantity);
      assert.equal(stockAfterApprove, stockBeforeApprove); // no double deduction
      await admin.req(`/admin/orders/${bankOrderId}/status`, { method: 'POST', form: { action: 'ship' } });
      await admin.req(`/admin/orders/${bankOrderId}/status`, { method: 'POST', form: { action: 'deliver' } });
      const ord = await db.queryOne('SELECT order_status, payment_status FROM orders WHERE order_id = ?', [bankOrderId]);
      assert.equal(ord.order_status, 'DaGiao');
      assert.equal(ord.payment_status, 'Paid');
      return 'Không trừ kho lần 2; khóa DaGiao + Paid.';
    });

    await tc('TC11', 'Khách hủy đơn ChoDuyet hoàn kho; chặn hủy đơn DaGiao (UC07)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      const before = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 9')).stock_quantity);
      await u.req(`/orders/${codOrderId}/cancel`, { method: 'POST', form: { reason: 'Đổi ý' } });
      const after = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 9')).stock_quantity);
      assert.equal(after, before + 3);
      const log = await db.queryOne("SELECT * FROM inventory_logs WHERE order_id = ? AND action_type = 'HoanTonKho'", [codOrderId]);
      assert.ok(log && Number(log.change_quantity) === 3);
      await u.req(`/orders/${bankOrderId}/cancel`, { method: 'POST' });
      const stillDone = await db.queryOne('SELECT order_status FROM orders WHERE order_id = ?', [bankOrderId]);
      assert.equal(stillDone.order_status, 'DaGiao');
      return 'Hoàn +3 tồn kho, ghi HoanTonKho; chặn hủy DaGiao.';
    });

    await tc('TC12', 'Admin từ chối đơn và hủy giao thất bại hoàn kho (UC10)', async () => {
      const ord4 = await db.queryOne("SELECT order_id FROM orders WHERE order_code = 'ORD2026004'");
      const sBefore = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 2')).stock_quantity);
      await admin.req(`/admin/orders/${ord4.order_id}/status`, { method: 'POST', form: { action: 'reject' } });
      const sAfter = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 2')).stock_quantity);
      assert.equal(sAfter, sBefore + 1);
      const ord2 = await db.queryOne("SELECT order_id FROM orders WHERE order_code = 'ORD2026002'");
      const s6Before = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 6')).stock_quantity);
      await admin.req(`/admin/orders/${ord2.order_id}/status`, { method: 'POST', form: { action: 'fail_cancel' } });
      const s6After = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 6')).stock_quantity);
      assert.equal(s6After, s6Before + 1);
      return 'Cả 2 nhánh từ chối & giao thất bại đều hoàn +1 kho.';
    });

    await tc('TC13', 'Đánh giá SP chỉ cho đơn DaGiao (UC07)', async () => {
      const u = new Client(base);
      await u.req('/login', { method: 'POST', form: { email: 'hoangminh@techbox.vn', password: 'password2' } });
      const cntBefore = Number((await db.queryOne('SELECT COUNT(*) AS cnt FROM reviews')).cnt);
      await u.req(`/orders/${codOrderId}/review`, { method: 'POST', form: { product_id: 9, rating: 5, comment: 'Không hợp lệ' } });
      assert.equal(Number((await db.queryOne('SELECT COUNT(*) AS cnt FROM reviews')).cnt), cntBefore);
      await u.req(`/orders/${bankOrderId}/review`, { method: 'POST', form: { product_id: 4, rating: 5, comment: 'Pin tốt, giao nhanh!' } });
      assert.equal(Number((await db.queryOne('SELECT COUNT(*) AS cnt FROM reviews')).cnt), cntBefore + 1);
      return 'Chặn đánh giá đơn hủy; lưu đánh giá 5 sao đơn DaGiao.';
    });

    await tc('TC14', 'Chặn xóa danh mục có SP; xóa SP đã bán chuyển Ẩn (UC08)', async () => {
      await admin.req('/admin/categories/1/delete', { method: 'POST' });
      const cat1 = await db.queryOne('SELECT * FROM categories WHERE category_id = 1');
      assert.ok(cat1);
      await admin.req('/admin/products/1/delete', { method: 'POST' });
      const p1 = await db.queryOne('SELECT is_active FROM products WHERE product_id = 1');
      assert.equal(Number(p1.is_active), 0);
      return 'Giữ nguyên danh mục 1; SP 1 chuyển is_active=0.';
    });

    await tc('TC15', 'Nhập kho bổ sung kiểm tra số nguyên dương (UC09)', async () => {
      const before = Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 7')).stock_quantity);
      await admin.req('/admin/inventory/import', { method: 'POST', form: { product_id: 7, quantity: -5, note: 'Lỗi' } });
      assert.equal(Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 7')).stock_quantity), before);
      await admin.req('/admin/inventory/import', { method: 'POST', form: { product_id: 7, quantity: 10, note: 'Nhập lô mới' } });
      assert.equal(Number((await db.queryOne('SELECT stock_quantity FROM products WHERE product_id = 7')).stock_quantity), before + 10);
      const log = await db.queryOne("SELECT * FROM inventory_logs WHERE product_id = 7 AND action_type = 'NhapKho' ORDER BY log_id DESC LIMIT 1");
      assert.ok(log && Number(log.change_quantity) === 10);
      return 'Từ chối -5; nhập +10 và ghi NhapKho.';
    });

    await tc('TC16', 'Dashboard thống kê doanh thu đơn DaGiao khớp DB (UC13)', async () => {
      const r = await admin.req('/admin/dashboard');
      assert.equal(r.status, 200);
      const expected = await db.queryOne("SELECT SUM(total_amount) AS rev FROM orders WHERE order_status = 'DaGiao'");
      const formatted = Number(expected.rev).toLocaleString('vi-VN') + '₫';
      assert.ok(r.text.includes(formatted), `Expected ${formatted} on dashboard`);
      return `Doanh thu khớp chính xác ${formatted}.`;
    });

    const passed = results.filter((x) => x.status.startsWith('Đạt')).length;
    console.log(`\nSUMMARY: ${passed}/${results.length} PASSED`);
    const outJson = path.join(os.tmpdir(), 'techbox_test_results.json');
    fs.writeFileSync(outJson, JSON.stringify(results, null, 2), 'utf8');
    if (passed !== results.length) process.exitCode = 1;
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
