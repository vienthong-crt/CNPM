require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const { attachLocals } = require('./middlewares/auth');
const { DB_CLIENT } = require('./config/db');
const shopRoutes = require('./routes/shopRoutes');
const customerRoutes = require('./routes/customerRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'techbox-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 * 24, httpOnly: true },
  })
);

app.use(attachLocals);

app.use('/', shopRoutes);
app.use('/', customerRoutes);
app.use('/admin', adminRoutes);

app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).send(`<h1>Lỗi máy chủ (500)</h1><p>${err.message}</p><a href="/">Về trang chủ</a>`);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Techbox running at http://127.0.0.1:${PORT} (DB_CLIENT=${DB_CLIENT})`);
  });
}

module.exports = app;
