const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middlewares/auth');
const adminController = require('../controllers/adminController');

router.use(requireAdmin);
router.get('/', (req, res) => res.redirect('/admin/dashboard'));
router.get('/dashboard', adminController.dashboard);

router.get('/orders', adminController.ordersPage);
router.post('/orders/:id/confirm-paid', adminController.confirmPaid);
router.post('/orders/:id/status', adminController.updateOrderStatus);

router.get('/products', adminController.productsPage);
router.post('/categories', adminController.createCategory);
router.post('/categories/:id/update', adminController.updateCategory);
router.post('/categories/:id/delete', adminController.deleteCategory);
router.post('/products', adminController.createProduct);
router.post('/products/:id/toggle', adminController.toggleProduct);
router.post('/products/:id/delete', adminController.deleteProduct);

router.get('/inventory', adminController.inventoryPage);
router.post('/inventory/import', adminController.importStock);

router.get('/customers', adminController.customersPage);
router.post('/customers/:id/status', adminController.toggleCustomerStatus);

module.exports = router;
