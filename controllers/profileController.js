const bcrypt = require('bcryptjs');
const userModel = require('../models/userModel');
const orderModel = require('../models/orderModel');

async function showProfile(req, res, next) {
  try {
    const uid = res.locals.currentUser.user_id;
    const [addresses, phones, orders] = await Promise.all([
      userModel.getAddresses(uid),
      userModel.getPhones(uid),
      orderModel.getOrdersByUser(uid),
    ]);
    res.render('customer/profile', {
      title: 'Hồ sơ tài khoản – Techbox',
      addresses,
      phones,
      orderCount: orders.length,
      shippingCount: orders.filter((o) => o.order_status === 'DangGiao').length,
    });
  } catch (err) {
    next(err);
  }
}

async function updateInfo(req, res, next) {
  try {
    const fullName = (req.body.full_name || '').trim();
    if (!fullName) {
      req.session.flash = { type: 'danger', message: 'Họ và tên không được để trống.' };
      return res.redirect('/profile');
    }
    await userModel.updateName(res.locals.currentUser.user_id, fullName);
    req.session.flash = { type: 'success', message: 'Đã cập nhật thông tin cá nhân.' };
    res.redirect('/profile');
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const oldPw = req.body.old_password || '';
    const newPw = req.body.new_password || '';
    const confirmPw = req.body.confirm_password || '';
    const user = await userModel.findByIdWithPassword(res.locals.currentUser.user_id);
    if (!bcrypt.compareSync(oldPw, user.password)) {
      req.session.flash = { type: 'danger', message: 'Mật khẩu hiện tại không chính xác.' };
      return res.redirect('/profile');
    }
    if (newPw.length < 6 || newPw !== confirmPw) {
      req.session.flash = { type: 'danger', message: 'Mật khẩu mới phải tối thiểu 6 ký tự và khớp xác nhận.' };
      return res.redirect('/profile');
    }
    await userModel.updatePassword(user.user_id, bcrypt.hashSync(newPw, 10));
    req.session.flash = { type: 'success', message: 'Đã đổi mật khẩu thành công.' };
    res.redirect('/profile');
  } catch (err) {
    next(err);
  }
}

async function addAddress(req, res, next) {
  try {
    const label = (req.body.label || 'Nhà riêng').trim();
    const fullAddress = (req.body.full_address || '').trim();
    if (!fullAddress) {
      req.session.flash = { type: 'danger', message: 'Vui lòng nhập địa chỉ giao hàng chi tiết.' };
      return res.redirect('/profile#addresses');
    }
    await userModel.addAddress(res.locals.currentUser.user_id, label, fullAddress);
    req.session.flash = { type: 'success', message: 'Đã thêm địa chỉ giao hàng mới.' };
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
}

async function setDefaultAddress(req, res, next) {
  try {
    await userModel.setDefaultAddress(res.locals.currentUser.user_id, Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã đặt làm địa chỉ mặc định.' };
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
}

async function deleteAddress(req, res, next) {
  try {
    await userModel.deleteAddress(res.locals.currentUser.user_id, Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã xóa địa chỉ.' };
    res.redirect('/profile#addresses');
  } catch (err) {
    next(err);
  }
}

async function addPhone(req, res, next) {
  try {
    const label = (req.body.label || 'Số phụ').trim();
    const phone = (req.body.phone_number || '').trim();
    if (!/^\d{10}$/.test(phone)) {
      req.session.flash = { type: 'danger', message: 'Số điện thoại phải đủ 10 chữ số.' };
      return res.redirect('/profile#phones');
    }
    await userModel.addPhone(res.locals.currentUser.user_id, label, phone);
    req.session.flash = { type: 'success', message: 'Đã thêm số điện thoại mới.' };
    res.redirect('/profile#phones');
  } catch (err) {
    next(err);
  }
}

async function setDefaultPhone(req, res, next) {
  try {
    await userModel.setDefaultPhone(res.locals.currentUser.user_id, Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã đặt làm số điện thoại mặc định.' };
    res.redirect('/profile#phones');
  } catch (err) {
    next(err);
  }
}

async function deletePhone(req, res, next) {
  try {
    await userModel.deletePhone(res.locals.currentUser.user_id, Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã xóa số điện thoại.' };
    res.redirect('/profile#phones');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  showProfile, updateInfo, changePassword,
  addAddress, setDefaultAddress, deleteAddress,
  addPhone, setDefaultPhone, deletePhone,
};
