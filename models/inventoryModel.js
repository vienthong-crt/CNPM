const { query, withTransaction } = require('../config/db');

async function getCurrentStocks() {
  return query(
    `SELECT p.product_id, p.product_name, p.stock_quantity, p.is_active, c.category_name
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     ORDER BY p.stock_quantity ASC, p.product_id ASC`
  );
}

async function getLogs(limit = 50) {
  return query(
    `SELECT l.*, p.product_name, o.order_code
     FROM inventory_logs l
     JOIN products p ON p.product_id = l.product_id
     LEFT JOIN orders o ON o.order_id = l.order_id
     ORDER BY l.log_id DESC
     LIMIT ${Number(limit)}`
  );
}

async function importStock(productId, qty, note) {
  const n = Number(qty);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error('Số lượng nhập kho phải là số nguyên dương.');
  }
  return withTransaction(async (tx) => {
    const product = await tx.queryOne('SELECT product_id, product_name, stock_quantity FROM products WHERE product_id = ?', [productId]);
    if (!product) throw new Error('Không tìm thấy sản phẩm.');
    await tx.query('UPDATE products SET stock_quantity = stock_quantity + ? WHERE product_id = ?', [n, productId]);
    await tx.query(
      "INSERT INTO inventory_logs (product_id, order_id, change_quantity, action_type, note) VALUES (?, NULL, ?, 'NhapKho', ?)",
      [productId, n, (note || '').trim() || 'Nhập kho bổ sung']
    );
    return { product_name: product.product_name, new_stock: Number(product.stock_quantity) + n };
  });
}

async function getDashboardStats() {
  const revRow = await query("SELECT COALESCE(SUM(total_amount), 0) AS revenue FROM orders WHERE order_status = 'DaGiao'");
  const totalOrdersRow = await query('SELECT COUNT(*) AS cnt FROM orders');
  const pendingRow = await query("SELECT COUNT(*) AS cnt FROM orders WHERE order_status = 'ChoDuyet'");
  const lowStockRows = await query(
    'SELECT product_id, product_name, stock_quantity FROM products WHERE stock_quantity < 5 ORDER BY stock_quantity ASC, product_id ASC'
  );
  const statusRows = await query('SELECT order_status, COUNT(*) AS cnt FROM orders GROUP BY order_status');
  const statusCounts = { ChoDuyet: 0, DangChuanBi: 0, DangGiao: 0, DaGiao: 0, DaHuy: 0 };
  for (const r of statusRows) statusCounts[r.order_status] = Number(r.cnt);

  const topProducts = await query(
    `SELECT p.product_id, p.product_name, p.price, SUM(od.quantity) AS sold_qty, SUM(od.quantity * od.unit_price) AS gross
     FROM order_details od
     JOIN orders o ON o.order_id = od.order_id
     JOIN products p ON p.product_id = od.product_id
     WHERE o.order_status != 'DaHuy'
     GROUP BY p.product_id, p.product_name, p.price
     ORDER BY sold_qty DESC, gross DESC
     LIMIT 5`
  );

  return {
    revenue: Number(revRow[0]?.revenue || 0),
    totalOrders: Number(totalOrdersRow[0]?.cnt || 0),
    pendingOrders: Number(pendingRow[0]?.cnt || 0),
    lowStockCount: lowStockRows.length,
    lowStockRows,
    statusCounts,
    topProducts,
  };
}

module.exports = { getCurrentStocks, getLogs, importStock, getDashboardStats };
