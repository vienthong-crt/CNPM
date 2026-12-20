const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');

function showLogin(req, res) {
  if (res.locals.currentUser) {
    return res.redirect(res.locals.currentUser.role === 'admin' ? '/admin/dashboard' : '/');
  }
  const lockedMsg = req.query.locked === '1' ? 'Tài khoản của bạn đã bị khóa.' : null;
  res.render('auth/login', { title: 'Đăng nhập – Techbox', error: lockedMsg, email: '' });
}

async function login(req, res, next) {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    if (!email || !password) {
      return res.status(400).render('auth/login', { title: 'Đăng nhập – Techbox', error: 'Vui lòng nhập đầy đủ email và mật khẩu.', email });
    }
    const user = await userModel.findByEmail(email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).render('auth/login', { title: 'Đăng nhập – Techbox', error: 'Email hoặc mật khẩu không đúng.', email });
    }
    if (Number(user.status) !== 1) {
      return res.status(403).render('auth/login', { title: 'Đăng nhập – Techbox', error: 'Tài khoản của bạn đã bị khóa.', email });
    }
    req.session.userId = user.user_id;
    req.session.role = user.role;
    return res.redirect(user.role === 'admin' ? '/admin/dashboard' : '/');
  } catch (err) {
    next(err);
  }
}

function showRegister(req, res) {
  if (res.locals.currentUser) return res.redirect('/');
  res.render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: null, form: {} });
}

async function register(req, res, next) {
  try {
    const full_name = (req.body.full_name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const phone = (req.body.phone || '').trim();
    const password = req.body.password || '';
    const confirm_password = req.body.confirm_password || '';
    const form = { full_name, email, phone };

    if (!full_name) {
      return res.status(400).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Vui lòng nhập họ và tên.', form });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Email không đúng định dạng.', form });
    }
    if (!/^\d{10}$/.test(phone)) {
      return res.status(400).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Số điện thoại phải đủ 10 chữ số.', form });
    }
    if (password.length < 6) {
      return res.status(400).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Mật khẩu tối thiểu 6 ký tự.', form });
    }
    if (password !== confirm_password) {
      return res.status(400).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Mật khẩu xác nhận không khớp.', form });
    }

    const dupEmail = await userModel.findByEmail(email);
    const dupPhone = await userModel.findByPhone(phone);
    if (dupEmail || dupPhone) {
      return res.status(409).render('auth/register', { title: 'Đăng ký tài khoản – Techbox', error: 'Email hoặc Số điện thoại đã được sử dụng.', form });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    await userModel.createCustomer({ full_name, email, password: passwordHash, phone });
    req.session.flash = { type: 'success', message: 'Đăng ký tài khoản thành công. Vui lòng đăng nhập.' };
    return res.redirect('/login');
  } catch (err) {
    next(err);
  }
}

function logout(req, res) {
  req.session.destroy(() => {
    res.redirect('/');
  });
}

module.exports = { showLogin, login, showRegister, register, logout };
