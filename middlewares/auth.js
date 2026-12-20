const userModel = require('../models/userModel');
const cartModel = require('../models/cartModel');
const catalogModel = require('../models/catalogModel');

const STORE_INFO = {
  name: 'Techbox',
  tagline: 'Cửa hàng thiết bị và phụ kiện điện tử quy mô nhỏ',
  address: '97 Man Thiện, P. Hiệp Phú, TP. Thủ Đức, TP.HCM',
  hotline: '0901 234 567',
  email: 'support@techbox.vn',
  hours: '08:30 – 21:00 hằng ngày',
  bankName: 'Vietcombank – CN Thủ Đức',
  bankAccount: '0123456789',
  bankHolder: 'CUA HANG DIEN TU TECHBOX',
};

function formatVnd(n) {
  return Number(n || 0).toLocaleString('vi-VN') + '₫';
}

async function attachLocals(req, res, next) {
  try {
    res.locals.store = STORE_INFO;
    res.locals.formatVnd = formatVnd;
    res.locals.currentPath = req.path;
    res.locals.navCategories = await catalogModel.getAllCategories();
    res.locals.flash = req.session.flash || null;
    delete req.session.flash;

    if (req.session.userId) {
      const user = await userModel.findById(req.session.userId);
      if (!user || Number(user.status) !== 1) {
        req.session.destroy(() => {});
        res.locals.currentUser = null;
        res.locals.cartCount = 0;
        if (req.path.startsWith('/admin') || ['/profile', '/cart', '/orders', '/checkout'].some((p) => req.path.startsWith(p))) {
          return res.redirect('/login?locked=1');
        }
      } else {
        res.locals.currentUser = user;
        res.locals.cartCount = user.role === 'customer' ? await cartModel.getCartCount(user.user_id) : 0;
      }
    } else {
      res.locals.currentUser = null;
      res.locals.cartCount = 0;
    }
    next();
  } catch (err) {
    next(err);
  }
}

function requireLogin(req, res, next) {
  if (!res.locals.currentUser) {
    req.session.flash = { type: 'warning', message: 'Vui lòng đăng nhập để sử dụng chức năng này.' };
    return res.redirect('/login');
  }
  next();
}

function requireCustomer(req, res, next) {
  if (!res.locals.currentUser) {
    req.session.flash = { type: 'warning', message: 'Vui lòng đăng nhập tài khoản khách hàng.' };
    return res.redirect('/login');
  }
  if (res.locals.currentUser.role !== 'customer') {
    return res.redirect('/admin/dashboard');
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!res.locals.currentUser) {
    req.session.flash = { type: 'warning', message: 'Vui lòng đăng nhập bằng tài khoản Quản trị viên.' };
    return res.redirect('/login');
  }
  if (res.locals.currentUser.role !== 'admin') {
    return res.status(403).send('<h1>403 – Không có quyền truy cập khu vực quản trị.</h1><a href="/">Quay về trang chủ</a>');
  }
  next();
}

module.exports = { attachLocals, requireLogin, requireCustomer, requireAdmin, STORE_INFO, formatVnd };
