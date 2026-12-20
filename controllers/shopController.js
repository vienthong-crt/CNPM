const catalogModel = require('../models/catalogModel');

async function home(req, res, next) {
  try {
    const q = req.query.q || '';
    const categoryId = req.query.category ? Number(req.query.category) : null;
    const priceRange = req.query.price || '';
    const minPrice = req.query.minPrice || '';
    const maxPrice = req.query.maxPrice || '';
    const inStock = req.query.inStock === '1';
    const sort = req.query.sort || 'newest';
    const page = Number(req.query.page || 1);

    const [categories, result] = await Promise.all([
      catalogModel.getAllCategories(),
      catalogModel.searchProducts({ q, categoryId, priceRange, minPrice, maxPrice, inStock, sort, page, pageSize: 8 }),
    ]);

    res.render('shop/index', {
      title: 'Techbox – Cửa hàng thiết bị điện tử',
      categories,
      products: result.items,
      pagination: result,
      filters: { q, categoryId, priceRange, minPrice, maxPrice, inStock, sort },
    });
  } catch (err) {
    next(err);
  }
}

async function productDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const product = await catalogModel.getProductById(id);
    if (!product || Number(product.is_active) !== 1) {
      return res.status(404).render('shop/not_found', { title: 'Không tìm thấy sản phẩm', message: 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.' });
    }
    const reviews = await catalogModel.getProductReviews(id);
    const specs = (product.description || '').split('|').map((s) => s.trim()).filter(Boolean);
    res.render('shop/product', {
      title: product.product_name + ' – Techbox',
      product,
      reviews,
      specs,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { home, productDetail };
