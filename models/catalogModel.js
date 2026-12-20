const { query, queryOne } = require('../config/db');

async function getAllCategories() {
  return query(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.category_id) AS product_count
     FROM categories c ORDER BY c.category_id ASC`
  );
}

async function findCategoryByName(name) {
  return queryOne('SELECT * FROM categories WHERE category_name = ?', [name]);
}

async function findCategoryById(id) {
  return queryOne('SELECT * FROM categories WHERE category_id = ?', [id]);
}

async function createCategory(name, description) {
  return query('INSERT INTO categories (category_name, description) VALUES (?, ?)', [name, description || null]);
}

async function updateCategory(id, name, description) {
  return query('UPDATE categories SET category_name = ?, description = ? WHERE category_id = ?', [name, description || null, id]);
}

async function deleteCategory(id) {
  const cnt = await queryOne('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?', [id]);
  if (cnt && Number(cnt.cnt) > 0) {
    throw new Error('Không thể xóa danh mục đang chứa sản phẩm.');
  }
  return query('DELETE FROM categories WHERE category_id = ?', [id]);
}

async function searchProducts({ q = '', categoryId = null, priceRange = '', minPrice = '', maxPrice = '', inStock = false, sort = 'newest', page = 1, pageSize = 8 } = {}) {
  const conds = ['p.is_active = 1'];
  const params = [];

  if (q && q.trim()) {
    conds.push('p.product_name LIKE ?');
    params.push(`%${q.trim()}%`);
  }
  if (categoryId) {
    conds.push('p.category_id = ?');
    params.push(Number(categoryId));
  }
  if (priceRange === 'under5') {
    conds.push('p.price < 5000000');
  } else if (priceRange === '5to15') {
    conds.push('p.price >= 5000000 AND p.price <= 15000000');
  } else if (priceRange === 'over15') {
    conds.push('p.price > 15000000');
  }
  if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    conds.push('p.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    conds.push('p.price <= ?');
    params.push(Number(maxPrice));
  }
  if (inStock) {
    conds.push('p.stock_quantity > 0');
  }

  let orderBy = 'p.product_id DESC';
  if (sort === 'price_asc') orderBy = 'p.price ASC';
  else if (sort === 'price_desc') orderBy = 'p.price DESC';
  else if (sort === 'name_asc') orderBy = 'p.product_name ASC';

  const whereSql = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM products p ${whereSql}`, params);
  const total = totalRow ? Number(totalRow.cnt) : 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const offset = (safePage - 1) * pageSize;

  const items = await query(
    `SELECT p.*, c.category_name,
            (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.product_id) AS avg_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.product_id) AS review_count
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     ${whereSql}
     ORDER BY ${orderBy}
     LIMIT ${Number(pageSize)} OFFSET ${Number(offset)}`,
    params
  );

  return { items, total, page: safePage, totalPages, pageSize };
}

async function listAllProductsAdmin(search = '') {
  const params = [];
  let where = '';
  if (search && search.trim()) {
    where = 'WHERE p.product_name LIKE ?';
    params.push(`%${search.trim()}%`);
  }
  return query(
    `SELECT p.*, c.category_name,
            (SELECT COUNT(*) FROM order_details od WHERE od.product_id = p.product_id) AS order_ref_count
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     ${where}
     ORDER BY p.product_id ASC`,
    params
  );
}

async function getProductById(id) {
  return queryOne(
    `SELECT p.*, c.category_name,
            (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.product_id) AS avg_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.product_id) AS review_count
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     WHERE p.product_id = ?`,
    [id]
  );
}

async function getProductReviews(productId) {
  return query(
    `SELECT r.*, u.full_name
     FROM reviews r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.product_id = ?
     ORDER BY r.review_id DESC`,
    [productId]
  );
}

async function createProduct({ category_id, product_name, price, stock_quantity, description, image_url, is_active }) {
  return query(
    'INSERT INTO products (category_id, product_name, price, stock_quantity, description, image_url, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [Number(category_id), product_name, Number(price), Number(stock_quantity), description || null, image_url || '/images/products/laptop-air.svg', is_active ? 1 : 0]
  );
}

async function updateProduct(id, { category_id, product_name, price, description, image_url, is_active }) {
  return query(
    'UPDATE products SET category_id = ?, product_name = ?, price = ?, description = ?, image_url = ?, is_active = ? WHERE product_id = ?',
    [Number(category_id), product_name, Number(price), description || null, image_url || '/images/products/laptop-air.svg', is_active ? 1 : 0, id]
  );
}

async function toggleProductActive(id, isActive) {
  return query('UPDATE products SET is_active = ? WHERE product_id = ?', [isActive ? 1 : 0, id]);
}

async function deleteOrHideProduct(id) {
  const ref = await queryOne('SELECT COUNT(*) AS cnt FROM order_details WHERE product_id = ?', [id]);
  if (ref && Number(ref.cnt) > 0) {
    await query('UPDATE products SET is_active = 0 WHERE product_id = ?', [id]);
    return { action: 'hidden' };
  }
  await query('DELETE FROM products WHERE product_id = ?', [id]);
  return { action: 'deleted' };
}

module.exports = {
  getAllCategories, findCategoryByName, findCategoryById, createCategory, updateCategory, deleteCategory,
  searchProducts, listAllProductsAdmin, getProductById, getProductReviews,
  createProduct, updateProduct, toggleProductActive, deleteOrHideProduct,
};
