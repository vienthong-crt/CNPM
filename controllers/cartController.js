const cartModel = require('../models/cartModel');
const userModel = require('../models/userModel');
const orderModel = require('../models/orderModel');

async function showCart(req, res, next) {
  try {
    const uid = res.locals.currentUser.user_id;
    const [items, addresses, phones] = await Promise.all([
      cartModel.getCartItems(uid),
      userModel.getAddresses(uid),
      userModel.getPhones(uid),
    ]);
    const subtotal = items.reduce((s, it) => s + Number(it.line_total), 0);
    const defaultAddress = addresses.find((a) => Number(a.is_default) === 1)?.full_address || '';
    const defaultPhone = phones.find((p) => Number(p.is_default) === 1)?.phone_number || res.locals.currentUser.phone;
    res.render('customer/cart', {
      title: 'Giỏ hàng và đặt hàng – Techbox',
      items,
      subtotal,
      defaultAddress,
      defaultPhone,
      placedOrder: req.session.placedOrder || null,
    });
    delete req.session.placedOrder;
  } catch (err) {
    next(err);
  }
}

async function addToCart(req, res, next) {
  try {
    const productId = Number(req.body.product_id);
    const quantity = Number(req.body.quantity || 1);
    await cartModel.addItem(res.locals.currentUser.user_id, productId, quantity);
    req.session.flash = { type: 'success', message: 'Đã thêm sản phẩm vào giỏ hàng.' };
    res.redirect(req.body.redirect === 'cart' ? '/cart' : (req.get('Referer') || '/cart'));
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect(req.get('Referer') || '/');
  }
}

async function updateCartItem(req, res, next) {
  try {
    await cartModel.updateQuantity(res.locals.currentUser.user_id, Number(req.params.id), Number(req.body.quantity));
    req.session.flash = { type: 'success', message: 'Đã cập nhật số lượng trong giỏ hàng.' };
    res.redirect('/cart');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/cart');
  }
}

async function removeCartItem(req, res, next) {
  try {
    await cartModel.removeItem(res.locals.currentUser.user_id, Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã xóa sản phẩm khỏi giỏ hàng.' };
    res.redirect('/cart');
  } catch (err) {
    next(err);
  }
}

async function checkout(req, res, next) {
  try {
    const recipient_name = (req.body.recipient_name || '').trim();
    const recipient_phone = (req.body.recipient_phone || '').trim();
    const shipping_address = (req.body.shipping_address || '').trim();
    const note = (req.body.note || '').trim();
    const payment_method = req.body.payment_method || 'COD';

    if (!recipient_name || !shipping_address) {
      req.session.flash = { type: 'danger', message: 'Vui lòng nhập đầy đủ họ tên và địa chỉ giao hàng.' };
      return res.redirect('/cart');
    }
    if (!/^\d{10}$/.test(recipient_phone)) {
      req.session.flash = { type: 'danger', message: 'Số điện thoại nhận hàng phải đủ 10 chữ số.' };
      return res.redirect('/cart');
    }

    const placed = await orderModel.placeOrder(res.locals.currentUser.user_id, {
      recipient_name, recipient_phone, shipping_address, note, payment_method,
    });
    req.session.placedOrder = placed;
    req.session.flash = { type: 'success', message: `Đặt hàng thành công! Mã đơn ${placed.order_code}. Tồn kho đã được giữ.` };
    res.redirect('/orders?selected=' + placed.order_id);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/cart');
  }
}

module.exports = { showCart, addToCart, updateCartItem, removeCartItem, checkout };
