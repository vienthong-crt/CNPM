const { query, queryOne } = require('../config/db');

async function getCartItems(userId) {
  return query(
    `SELECT ci.cart_item_id, ci.user_id, ci.product_id, ci.quantity,
            p.product_name, p.price, p.stock_quantity, p.image_url, p.is_active,
            (ci.quantity * p.price) AS line_total
     FROM cart_items ci
     JOIN products p ON p.product_id = ci.product_id
     WHERE ci.user_id = ?
     ORDER BY ci.cart_item_id ASC`,
    [userId]
  );
}

async function getCartCount(userId) {
  const row = await queryOne('SELECT COALESCE(SUM(quantity), 0) AS cnt FROM cart_items WHERE user_id = ?', [userId]);
  return row ? Number(row.cnt) : 0;
}

async function addItem(userId, productId, qtyToAdd) {
  const product = await queryOne('SELECT product_id, product_name, stock_quantity, is_active FROM products WHERE product_id = ?', [productId]);
  if (!product || Number(product.is_active) !== 1) {
    throw new Error('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.');
  }
  const stock = Number(product.stock_quantity);
  const qty = Number(qtyToAdd);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Số lượng mua phải là số nguyên dương.');
  }
  const existing = await queryOne('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?', [userId, productId]);
  const newQty = (existing ? Number(existing.quantity) : 0) + qty;
  if (stock <= 0 || newQty > stock) {
    throw new Error(`Số lượng sản phẩm "${product.product_name}" trong kho không đủ (còn ${stock} sản phẩm).`);
  }
  if (existing) {
    return query('UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE cart_item_id = ?', [newQty, existing.cart_item_id]);
  }
  return query('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)', [userId, productId, newQty]);
}

async function updateQuantity(userId, cartItemId, quantity) {
  const item = await queryOne(
    `SELECT ci.*, p.stock_quantity, p.product_name
     FROM cart_items ci
     JOIN products p ON p.product_id = ci.product_id
     WHERE ci.cart_item_id = ? AND ci.user_id = ?`,
    [cartItemId, userId]
  );
  if (!item) throw new Error('Không tìm thấy sản phẩm trong giỏ hàng.');
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new Error('Số lượng phải là số nguyên dương.');
  }
  if (qty > Number(item.stock_quantity)) {
    throw new Error(`Số lượng sản phẩm "${item.product_name}" trong kho không đủ (còn ${item.stock_quantity} sản phẩm).`);
  }
  return query('UPDATE cart_items SET quantity = ?, updated_at = NOW() WHERE cart_item_id = ?', [qty, cartItemId]);
}

async function removeItem(userId, cartItemId) {
  return query('DELETE FROM cart_items WHERE cart_item_id = ? AND user_id = ?', [cartItemId, userId]);
}

module.exports = { getCartItems, getCartCount, addItem, updateQuantity, removeItem };
