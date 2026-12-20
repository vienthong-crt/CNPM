const { query, queryOne, withTransaction } = require('../config/db');

function genOrderCode(seq) {
  const year = new Date().getFullYear();
  return `ORD${year}${String(seq).padStart(3, '0')}`;
}

async function placeOrder(userId, { recipient_name, recipient_phone, shipping_address, note, payment_method }) {
  if (!['COD', 'Bank'].includes(payment_method)) {
    throw new Error('Phương thức thanh toán không hợp lệ.');
  }

  return withTransaction(async (tx) => {
    const cartRows = await tx.query(
      `SELECT ci.cart_item_id, ci.product_id, ci.quantity, p.product_name, p.price, p.stock_quantity, p.is_active
       FROM cart_items ci
       JOIN products p ON p.product_id = ci.product_id
       WHERE ci.user_id = ? FOR UPDATE`,
      [userId]
    );
    if (!cartRows.length) {
      throw new Error('Giỏ hàng của bạn đang trống.');
    }

    let totalAmount = 0;
    for (const row of cartRows) {
      if (Number(row.is_active) !== 1) {
        throw new Error(`Sản phẩm "${row.product_name}" đã ngừng kinh doanh.`);
      }
      if (Number(row.quantity) > Number(row.stock_quantity)) {
        throw new Error(`Sản phẩm "${row.product_name}" không đủ tồn kho (còn ${row.stock_quantity}).`);
      }
      totalAmount += Number(row.quantity) * Number(row.price);
    }

    const maxRow = await tx.queryOne('SELECT COALESCE(MAX(order_id), 0) AS max_id FROM orders');
    const seq = Number(maxRow.max_id) + 1;
    let orderCode = genOrderCode(seq);
    const dup = await tx.queryOne('SELECT order_id FROM orders WHERE order_code = ?', [orderCode]);
    if (dup) orderCode = `ORD${Date.now().toString().slice(-8)}`;

    const ins = await tx.query(
      `INSERT INTO orders (order_code, user_id, recipient_name, recipient_phone, shipping_address, note, total_amount, payment_method, payment_status, order_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Unpaid', 'ChoDuyet')`,
      [orderCode, userId, recipient_name, recipient_phone, shipping_address, note || null, totalAmount, payment_method]
    );
    const orderId = ins.insertId;

    for (const row of cartRows) {
      await tx.query(
        'INSERT INTO order_details (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, row.product_id, row.quantity, row.price]
      );
      await tx.query(
        'UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ?',
        [row.quantity, row.product_id]
      );
      await tx.query(
        "INSERT INTO inventory_logs (product_id, order_id, change_quantity, action_type, note) VALUES (?, ?, ?, 'TruTonKho', ?)",
        [row.product_id, orderId, -Number(row.quantity), `Khách đặt đơn ${orderCode}`]
      );
    }

    await tx.query('DELETE FROM cart_items WHERE user_id = ?', [userId]);

    return { order_id: orderId, order_code: orderCode, total_amount: totalAmount, payment_method };
  });
}

async function getOrdersByUser(userId) {
  return query('SELECT * FROM orders WHERE user_id = ? ORDER BY order_id DESC', [userId]);
}

async function getOrderById(orderId) {
  return queryOne(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.user_id = o.user_id
     WHERE o.order_id = ?`,
    [orderId]
  );
}

async function getOrderDetails(orderId) {
  return query(
    `SELECT od.*, p.product_name, p.image_url,
            (SELECT COUNT(*) FROM reviews r WHERE r.order_id = od.order_id AND r.product_id = od.product_id) AS reviewed_count
     FROM order_details od
     JOIN products p ON p.product_id = od.product_id
     WHERE od.order_id = ?
     ORDER BY od.order_detail_id ASC`,
    [orderId]
  );
}

async function restoreStockForOrder(tx, order, reasonNote) {
  const details = await tx.query('SELECT product_id, quantity FROM order_details WHERE order_id = ?', [order.order_id]);
  for (const d of details) {
    await tx.query('UPDATE products SET stock_quantity = stock_quantity + ? WHERE product_id = ?', [d.quantity, d.product_id]);
    await tx.query(
      "INSERT INTO inventory_logs (product_id, order_id, change_quantity, action_type, note) VALUES (?, ?, ?, 'HoanTonKho', ?)",
      [d.product_id, order.order_id, Number(d.quantity), reasonNote]
    );
  }
}

async function customerCancelOrder(userId, orderId, reason = 'Khách hàng hủy đơn khi chờ duyệt') {
  return withTransaction(async (tx) => {
    const order = await tx.queryOne('SELECT * FROM orders WHERE order_id = ? AND user_id = ?', [orderId, userId]);
    if (!order) throw new Error('Không tìm thấy đơn hàng.');
    if (order.order_status !== 'ChoDuyet') {
      throw new Error('Không thể hủy đơn hàng đã được cửa hàng duyệt hoặc đang giao.');
    }
    await tx.query("UPDATE orders SET order_status = 'DaHuy', cancel_reason = ? WHERE order_id = ?", [reason, orderId]);
    await restoreStockForOrder(tx, order, `Hoàn kho do khách hủy đơn ${order.order_code}`);
    return { refundedNeeded: order.payment_status === 'Paid', order_code: order.order_code };
  });
}

async function addReview(userId, orderId, productId, rating, comment) {
  const order = await queryOne('SELECT * FROM orders WHERE order_id = ? AND user_id = ?', [orderId, userId]);
  if (!order) throw new Error('Không tìm thấy đơn hàng.');
  if (order.order_status !== 'DaGiao') {
    throw new Error('Chỉ được đánh giá sản phẩm khi đơn hàng đã giao thành công.');
  }
  const od = await queryOne('SELECT * FROM order_details WHERE order_id = ? AND product_id = ?', [orderId, productId]);
  if (!od) throw new Error('Sản phẩm không thuộc đơn hàng này.');
  const rt = Number(rating);
  if (!Number.isInteger(rt) || rt < 1 || rt > 5) {
    throw new Error('Điểm đánh giá phải từ 1 đến 5 sao.');
  }
  return query(
    'INSERT INTO reviews (product_id, user_id, order_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
    [Number(productId), userId, Number(orderId), rt, (comment || '').trim() || null]
  );
}

async function listOrdersAdmin({ status = 'all', pay = 'all', q = '' } = {}) {
  const conds = [];
  const params = [];
  if (status && status !== 'all') {
    conds.push('o.order_status = ?');
    params.push(status);
  }
  if (pay && pay !== 'all') {
    conds.push('o.payment_status = ?');
    params.push(pay);
  }
  if (q && q.trim()) {
    conds.push('o.order_code LIKE ?');
    params.push(`%${q.trim()}%`);
  }
  const whereSql = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  return query(
    `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.user_id = o.user_id
     ${whereSql}
     ORDER BY o.order_id DESC`,
    params
  );
}

async function confirmBankPaid(orderId) {
  const order = await queryOne('SELECT * FROM orders WHERE order_id = ?', [orderId]);
  if (!order) throw new Error('Không tìm thấy đơn hàng.');
  if (order.order_status !== 'ChoDuyet' || order.payment_method !== 'Bank' || order.payment_status !== 'Unpaid') {
    throw new Error('Chỉ xác nhận thanh toán cho đơn chuyển khoản đang Chờ duyệt và Chưa thanh toán.');
  }
  return query("UPDATE orders SET payment_status = 'Paid', paid_at = NOW() WHERE order_id = ?", [orderId]);
}

async function adminUpdateOrderStatus(orderId, action, reason = '') {
  return withTransaction(async (tx) => {
    const order = await tx.queryOne('SELECT * FROM orders WHERE order_id = ?', [orderId]);
    if (!order) throw new Error('Không tìm thấy đơn hàng.');

    if (action === 'approve') {
      if (order.order_status !== 'ChoDuyet') throw new Error('Chỉ duyệt được đơn đang Chờ duyệt.');
      if (order.payment_method === 'Bank' && order.payment_status !== 'Paid') {
        throw new Error('Đơn chuyển khoản cần xác nhận đã thanh toán trước khi duyệt.');
      }
      await tx.query("UPDATE orders SET order_status = 'DangChuanBi' WHERE order_id = ?", [orderId]);
      return { message: `Đã duyệt đơn ${order.order_code}: chuyển sang Đang chuẩn bị hàng (tồn kho đã được giữ khi đặt).` };
    }
    if (action === 'reject') {
      if (order.order_status !== 'ChoDuyet') throw new Error('Chỉ từ chối được đơn đang Chờ duyệt.');
      await tx.query("UPDATE orders SET order_status = 'DaHuy', cancel_reason = ? WHERE order_id = ?", [reason || 'Quản trị viên từ chối đơn hàng', orderId]);
      await restoreStockForOrder(tx, order, `Hoàn kho do từ chối đơn ${order.order_code}`);
      return { message: `Đã từ chối đơn ${order.order_code} và tự động hoàn lại tồn kho.${order.payment_status === 'Paid' ? ' Lưu ý liên hệ khách hoàn tiền chuyển khoản.' : ''}` };
    }
    if (action === 'ship') {
      if (order.order_status !== 'DangChuanBi') throw new Error('Chỉ bàn giao vận chuyển khi đơn Đang chuẩn bị.');
      await tx.query("UPDATE orders SET order_status = 'DangGiao' WHERE order_id = ?", [orderId]);
      return { message: `Đơn ${order.order_code} đã chuyển sang Đang giao hàng.` };
    }
    if (action === 'deliver') {
      if (order.order_status !== 'DangGiao') throw new Error('Chỉ xác nhận Đã giao khi đơn Đang giao hàng.');
      await tx.query("UPDATE orders SET order_status = 'DaGiao', payment_status = 'Paid', paid_at = COALESCE(paid_at, NOW()) WHERE order_id = ?", [orderId]);
      return { message: `Đã hoàn tất giao đơn ${order.order_code}, cập nhật Đã thanh toán và khóa trạng thái.` };
    }
    if (action === 'fail_cancel') {
      if (!['DangChuanBi', 'DangGiao'].includes(order.order_status)) {
        throw new Error('Không thể hủy hoàn kho cho đơn ở trạng thái hiện tại.');
      }
      await tx.query("UPDATE orders SET order_status = 'DaHuy', cancel_reason = ? WHERE order_id = ?", [reason || 'Giao hàng thất bại / Hủy đơn hoàn kho', orderId]);
      await restoreStockForOrder(tx, order, `Hoàn kho đơn ${order.order_code} bị hủy/giao thất bại`);
      return { message: `Đã hủy đơn ${order.order_code} và tự động hoàn tồn kho.${order.payment_status === 'Paid' ? ' Lưu ý hoàn tiền cho khách.' : ''}` };
    }
    throw new Error('Thao tác trạng thái đơn hàng không hợp lệ.');
  });
}

module.exports = {
  placeOrder, getOrdersByUser, getOrderById, getOrderDetails,
  customerCancelOrder, addReview,
  listOrdersAdmin, confirmBankPaid, adminUpdateOrderStatus,
};
