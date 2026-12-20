const express = require('express');
const router = express.Router();
const { requireCustomer } = require('../middlewares/auth');
const profileController = require('../controllers/profileController');
const cartController = require('../controllers/cartController');
const orderController = require('../controllers/orderController');

router.get('/profile', requireCustomer, profileController.showProfile);
router.post('/profile/info', requireCustomer, profileController.updateInfo);
router.post('/profile/password', requireCustomer, profileController.changePassword);
router.post('/profile/addresses', requireCustomer, profileController.addAddress);
router.post('/profile/addresses/:id/default', requireCustomer, profileController.setDefaultAddress);
router.post('/profile/addresses/:id/delete', requireCustomer, profileController.deleteAddress);
router.post('/profile/phones', requireCustomer, profileController.addPhone);
router.post('/profile/phones/:id/default', requireCustomer, profileController.setDefaultPhone);
router.post('/profile/phones/:id/delete', requireCustomer, profileController.deletePhone);

router.get('/cart', requireCustomer, cartController.showCart);
router.post('/cart/add', requireCustomer, cartController.addToCart);
router.post('/cart/items/:id/update', requireCustomer, cartController.updateCartItem);
router.post('/cart/items/:id/delete', requireCustomer, cartController.removeCartItem);
router.post('/checkout', requireCustomer, cartController.checkout);

router.get('/orders', requireCustomer, orderController.listOrders);
router.post('/orders/:id/cancel', requireCustomer, orderController.cancelOrder);
router.post('/orders/:id/review', requireCustomer, orderController.submitReview);

module.exports = router;
