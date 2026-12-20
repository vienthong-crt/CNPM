const express = require('express');
const router = express.Router();
const shopController = require('../controllers/shopController');
const authController = require('../controllers/authController');

router.get('/', shopController.home);
router.get('/products/:id', shopController.productDetail);
router.get('/login', authController.showLogin);
router.post('/login', authController.login);
router.get('/register', authController.showRegister);
router.post('/register', authController.register);
router.post('/logout', authController.logout);
router.get('/logout', authController.logout);

module.exports = router;
