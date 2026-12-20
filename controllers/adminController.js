const catalogModel = require('../models/catalogModel');
const orderModel = require('../models/orderModel');
const inventoryModel = require('../models/inventoryModel');
const userModel = require('../models/userModel');
const { STATUS_META } = require('./orderController');

async function dashboard(req, res, next) {
  try {
    const stats = await inventoryModel.getDashboardStats();
    res.render('admin/dashboard', {
      title: 'Quản trị: Dashboard thống kê – Techbox',
      activeNav: 'dashboard',
      stats,
      statusMeta: STATUS_META,
    });
  } catch (err) {
    next(err);
  }
}

async function ordersPage(req, res, next) {
  try {
    const status = req.query.status || 'all';
    const pay = req.query.pay || 'all';
    const q = req.query.q || '';
    const orders = await orderModel.listOrdersAdmin({ status, pay, q });
    let selected = null;
    let details = [];
    if (orders.length > 0) {
      const wantId = Number(req.query.selected);
      selected = orders.find((o) => o.order_id === wantId) || orders.find((o) => o.order_code === 'ORD2026003') || orders[0];
      details = await orderModel.getOrderDetails(selected.order_id);
    }
    res.render('admin/orders', {
      title: 'Quản trị: Quản lý đơn hàng – Techbox',
      activeNav: 'orders',
      orders,
      selected,
      details,
      filters: { status, pay, q },
      statusMeta: STATUS_META,
    });
  } catch (err) {
    next(err);
  }
}

async function confirmPaid(req, res, next) {
  try {
    const id = Number(req.params.id);
    await orderModel.confirmBankPaid(id);
    req.session.flash = { type: 'success', message: 'Đã xác nhận thanh toán chuyển khoản (Paid). Có thể duyệt đơn hàng.' };
    res.redirect('/admin/orders?selected=' + id);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/orders?selected=' + Number(req.params.id));
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const action = req.body.action;
    const reason = req.body.reason || '';
    const out = await orderModel.adminUpdateOrderStatus(id, action, reason);
    req.session.flash = { type: 'success', message: out.message };
    res.redirect('/admin/orders?selected=' + id);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/orders?selected=' + Number(req.params.id));
  }
}

async function productsPage(req, res, next) {
  try {
    const tab = req.query.tab === 'categories' ? 'categories' : 'products';
    const q = req.query.q || '';
    const [categories, products] = await Promise.all([
      catalogModel.getAllCategories(),
      catalogModel.listAllProductsAdmin(q),
    ]);
    res.render('admin/products', {
      title: 'Quản trị: Sản phẩm và danh mục – Techbox',
      activeNav: 'products',
      tab,
      q,
      categories,
      products,
    });
  } catch (err) {
    next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = (req.body.category_name || '').trim();
    const desc = (req.body.description || '').trim();
    if (!name) throw new Error('Tên danh mục không được để trống.');
    const dup = await catalogModel.findCategoryByName(name);
    if (dup) throw new Error('Tên danh mục đã tồn tại.');
    await catalogModel.createCategory(name, desc);
    req.session.flash = { type: 'success', message: `Đã thêm danh mục "${name}".` };
    res.redirect('/admin/products?tab=categories');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products?tab=categories');
  }
}

async function updateCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    const name = (req.body.category_name || '').trim();
    const desc = (req.body.description || '').trim();
    if (!name) throw new Error('Tên danh mục không được để trống.');
    const dup = await catalogModel.findCategoryByName(name);
    if (dup && Number(dup.category_id) !== id) throw new Error('Tên danh mục bị trùng.');
    await catalogModel.updateCategory(id, name, desc);
    req.session.flash = { type: 'success', message: 'Đã cập nhật danh mục.' };
    res.redirect('/admin/products?tab=categories');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products?tab=categories');
  }
}

async function deleteCategory(req, res, next) {
  try {
    await catalogModel.deleteCategory(Number(req.params.id));
    req.session.flash = { type: 'success', message: 'Đã xóa danh mục.' };
    res.redirect('/admin/products?tab=categories');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products?tab=categories');
  }
}

async function createProduct(req, res, next) {
  try {
    const product_name = (req.body.product_name || '').trim();
    const category_id = Number(req.body.category_id);
    const price = Number(req.body.price);
    const stock_quantity = Number(req.body.stock_quantity || 0);
    if (!product_name || !(price > 0) || stock_quantity < 0) {
      throw new Error('Tên sản phẩm bắt buộc, giá bán > 0 và tồn kho không âm.');
    }
    await catalogModel.createProduct({
      category_id, product_name, price, stock_quantity,
      description: req.body.description,
      image_url: (req.body.image_url || '').trim() || '/images/products/laptop-air.svg',
      is_active: req.body.is_active === '1' || req.body.is_active === 'on',
    });
    req.session.flash = { type: 'success', message: `Đã thêm sản phẩm "${product_name}".` };
    res.redirect('/admin/products');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products');
  }
}

async function toggleProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    const isActive = req.body.is_active === '1';
    await catalogModel.toggleProductActive(id, isActive);
    req.session.flash = { type: 'success', message: isActive ? 'Đã hiển thị sản phẩm trên website.' : 'Đã ẩn sản phẩm.' };
    res.redirect('/admin/products');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products');
  }
}

async function deleteProduct(req, res, next) {
  try {
    const out = await catalogModel.deleteOrHideProduct(Number(req.params.id));
    req.session.flash = {
      type: 'success',
      message: out.action === 'hidden'
        ? 'Sản phẩm đã phát sinh đơn hàng nên được chuyển sang Ẩn để bảo toàn lịch sử đơn.'
        : 'Đã xóa sản phẩm.',
    };
    res.redirect('/admin/products');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/products');
  }
}

async function inventoryPage(req, res, next) {
  try {
    const [stocks, logs] = await Promise.all([
      inventoryModel.getCurrentStocks(),
      inventoryModel.getLogs(50),
    ]);
    res.render('admin/inventory', {
      title: 'Quản trị: Quản lý tồn kho – Techbox',
      activeNav: 'inventory',
      stocks,
      logs,
    });
  } catch (err) {
    next(err);
  }
}

async function importStock(req, res, next) {
  try {
    const productId = Number(req.body.product_id);
    const qty = Number(req.body.quantity);
    const note = req.body.note || '';
    const out = await inventoryModel.importStock(productId, qty, note);
    req.session.flash = { type: 'success', message: `Đã nhập thêm ${qty} sản phẩm. Tồn kho mới của "${out.product_name}": ${out.new_stock}.` };
    res.redirect('/admin/inventory');
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/inventory');
  }
}

async function customersPage(req, res, next) {
  try {
    const q = req.query.q || '';
    const customers = await userModel.listCustomers(q);
    let selected = null;
    let customerOrders = [];
    if (customers.length > 0) {
      const wantId = Number(req.query.selected);
      selected = customers.find((c) => c.user_id === wantId) || customers[0];
      customerOrders = await orderModel.getOrdersByUser(selected.user_id);
    }
    res.render('admin/customers', {
      title: 'Quản trị: Quản lý khách hàng – Techbox',
      activeNav: 'customers',
      q,
      customers,
      selected,
      customerOrders,
      statusMeta: STATUS_META,
    });
  } catch (err) {
    next(err);
  }
}

async function toggleCustomerStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const status = req.body.status === '1' ? 1 : 0;
    await userModel.setCustomerStatus(id, status);
    req.session.flash = { type: 'success', message: status === 1 ? 'Đã mở khóa tài khoản khách hàng.' : 'Đã khóa tài khoản khách hàng.' };
    res.redirect('/admin/customers?selected=' + id);
  } catch (err) {
    req.session.flash = { type: 'danger', message: err.message };
    res.redirect('/admin/customers');
  }
}

module.exports = {
  dashboard, ordersPage, confirmPaid, updateOrderStatus,
  productsPage, createCategory, updateCategory, deleteCategory,
  createProduct, toggleProduct, deleteProduct,
  inventoryPage, importStock,
  customersPage, toggleCustomerStatus,
};
