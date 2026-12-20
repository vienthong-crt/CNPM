const { query, queryOne, withTransaction } = require('../config/db');

async function findByEmail(email) {
  return queryOne('SELECT * FROM users WHERE email = ?', [email]);
}

async function findByPhone(phone) {
  return queryOne('SELECT * FROM users WHERE phone = ?', [phone]);
}

async function findById(userId) {
  return queryOne('SELECT user_id, full_name, email, phone, role, status, created_at FROM users WHERE user_id = ?', [userId]);
}

async function findByIdWithPassword(userId) {
  return queryOne('SELECT * FROM users WHERE user_id = ?', [userId]);
}

async function createCustomer({ full_name, email, password, phone }) {
  return withTransaction(async (tx) => {
    const res = await tx.query(
      "INSERT INTO users (full_name, email, password, phone, role, status) VALUES (?, ?, ?, ?, 'customer', 1)",
      [full_name, email, password, phone]
    );
    await tx.query(
      "INSERT INTO user_phones (user_id, label, phone_number, is_default) VALUES (?, 'Số chính', ?, 1)",
      [res.insertId, phone]
    );
    return res.insertId;
  });
}

async function updateName(userId, fullName) {
  return query('UPDATE users SET full_name = ? WHERE user_id = ?', [fullName, userId]);
}

async function updatePassword(userId, passwordHash) {
  return query('UPDATE users SET password = ? WHERE user_id = ?', [passwordHash, userId]);
}

async function getAddresses(userId) {
  return query('SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, address_id DESC', [userId]);
}

async function addAddress(userId, label, fullAddress) {
  const existing = await getAddresses(userId);
  const isDefault = existing.length === 0 ? 1 : 0;
  return query(
    'INSERT INTO user_addresses (user_id, label, full_address, is_default) VALUES (?, ?, ?, ?)',
    [userId, label || 'Nhà riêng', fullAddress, isDefault]
  );
}

async function setDefaultAddress(userId, addressId) {
  return withTransaction(async (tx) => {
    await tx.query('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?', [userId]);
    await tx.query('UPDATE user_addresses SET is_default = 1 WHERE user_id = ? AND address_id = ?', [userId, addressId]);
  });
}

async function deleteAddress(userId, addressId) {
  return withTransaction(async (tx) => {
    const target = await tx.queryOne('SELECT * FROM user_addresses WHERE user_id = ? AND address_id = ?', [userId, addressId]);
    if (!target) return;
    await tx.query('DELETE FROM user_addresses WHERE user_id = ? AND address_id = ?', [userId, addressId]);
    if (Number(target.is_default) === 1) {
      const next = await tx.queryOne('SELECT address_id FROM user_addresses WHERE user_id = ? ORDER BY address_id DESC LIMIT 1', [userId]);
      if (next) await tx.query('UPDATE user_addresses SET is_default = 1 WHERE address_id = ?', [next.address_id]);
    }
  });
}

async function getPhones(userId) {
  return query('SELECT * FROM user_phones WHERE user_id = ? ORDER BY is_default DESC, phone_id DESC', [userId]);
}

async function addPhone(userId, label, phoneNumber) {
  const existing = await getPhones(userId);
  const isDefault = existing.length === 0 ? 1 : 0;
  return query(
    'INSERT INTO user_phones (user_id, label, phone_number, is_default) VALUES (?, ?, ?, ?)',
    [userId, label || 'Số phụ', phoneNumber, isDefault]
  );
}

async function setDefaultPhone(userId, phoneId) {
  return withTransaction(async (tx) => {
    await tx.query('UPDATE user_phones SET is_default = 0 WHERE user_id = ?', [userId]);
    await tx.query('UPDATE user_phones SET is_default = 1 WHERE user_id = ? AND phone_id = ?', [userId, phoneId]);
  });
}

async function deletePhone(userId, phoneId) {
  return withTransaction(async (tx) => {
    const target = await tx.queryOne('SELECT * FROM user_phones WHERE user_id = ? AND phone_id = ?', [userId, phoneId]);
    if (!target) return;
    await tx.query('DELETE FROM user_phones WHERE user_id = ? AND phone_id = ?', [userId, phoneId]);
    if (Number(target.is_default) === 1) {
      const next = await tx.queryOne('SELECT phone_id FROM user_phones WHERE user_id = ? ORDER BY phone_id DESC LIMIT 1', [userId]);
      if (next) await tx.query('UPDATE user_phones SET is_default = 1 WHERE phone_id = ?', [next.phone_id]);
    }
  });
}

async function listCustomers(search = '') {
  const like = `%${search.trim()}%`;
  const where = search.trim()
    ? "WHERE u.role = 'customer' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)"
    : "WHERE u.role = 'customer'";
  const params = search.trim() ? [like, like, like] : [];
  return query(
    `SELECT u.user_id, u.full_name, u.email, u.phone, u.status, u.created_at,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.user_id) AS order_count,
            (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.user_id = u.user_id AND o.order_status = 'DaGiao') AS total_spent
     FROM users u ${where} ORDER BY u.user_id ASC`,
    params
  );
}

async function setCustomerStatus(userId, status) {
  return query("UPDATE users SET status = ? WHERE user_id = ? AND role = 'customer'", [status ? 1 : 0, userId]);
}

module.exports = {
  findByEmail, findByPhone, findById, findByIdWithPassword, createCustomer,
  updateName, updatePassword,
  getAddresses, addAddress, setDefaultAddress, deleteAddress,
  getPhones, addPhone, setDefaultPhone, deletePhone,
  listCustomers, setCustomerStatus,
};
