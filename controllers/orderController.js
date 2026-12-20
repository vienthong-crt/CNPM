const orderModel = require('../models/orderModel');

const STATUS_META = {
  ChoDuyet: { label: 'Chờ duyệt', cls: 'tb-badge-warn' },
  DangChuanBi: { label: 'Đang chuẩn bị hàng', cls: 'tb-badge-info' },
  DangGiao: { label: 'Đang giao hàng', cls: 'tb-badge-purple' },
  DaGiao: { label: 'Đã giao', cls: 'tb-badge-ok' },
  DaHuy: { label: 'Đã hủy', cls: 'tb-badge-danger' },
};

async function listOrders(req, res, next) {
  try {
    const uid = res.locals.currentUser.user_id;
    const orders = await orderModel.getOrdersByUser(uid);
    let selected = null;
    let details = [];
    if (orders.length > 0) {
      const wantId = Number(req.query.selected);
      selected = orders.find((o) => o.order_id === wantId) || orders[0];
      details = await orderModel.getOrderDetails(selected.order_id);
    }
    res.render('customer/orders', {
      title: 'Lịch sử đơn hàng – Techbox',
      orders,
      selected,
      details,
      statusMeta: STATUS_META,
    });
  } catch (err) {
    next(err);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const reason = (req.body.reason || 'Khách hàng hủy đơn khi chờ duyệt').trim();
    const result = await orderModel.customerCancelOrder(res.locals.currentUser.user_id, orderId, reason);
    req.session.flash = {
      type: 'success',
      message: `Đã hủy đơn ${result.order_code} và hoàn lại tồn kho.${result.refundedNeeded ? ' Cửa hàng sẽ liên hệ hoàn tiền chuyển khoản.' : ''}`,
    };
    res.redirect('/orders?selected=' + orderId);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/orders?selected=' + Number(req.params.id));
  }
}

async function submitReview(req, res, next) {
  try {
    const orderId = Number(req.params.id);
    const productId = Number(req.body.product_id);
    const rating = Number(req.body.rating);
    const comment = req.body.comment || '';
    await orderModel.addReview(res.locals.currentUser.user_id, orderId, productId, rating, comment);
    req.session.flash = { type: 'success', message: 'Cảm ơn bạn! Đánh giá sản phẩm đã được lưu.' };
    res.redirect('/orders?selected=' + orderId);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/orders?selected=' + Number(req.params.id));
  }
}

module.exports = { listOrders, cancelOrder, submitReview, STATUS_META };
