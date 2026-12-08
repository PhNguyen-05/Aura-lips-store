// require('dotenv').config();
// //import các nguồn cần dùng
// const express = require('express');
// // const configViewEngine = require('./config/viewEngine');
// // const apiRoutes = require('./routes/api');
// // const connection = require('./config/database');
// // const { getHomepage } = require('./controllers/homeController');

// const configViewEngine = require('./config/viewEngine');
// const apiRoutes = require('./routes/api');
// const connection = require('./config/database');
// const { getHomepage } = require('./controllers/homeController');


// const cors = require('cors');
// const app = express(); //cấu hình app là express



// //cấu hình port, nếu tìm thấy port trong env, không thì trả về 8888
// const port = process.env.PORT || 8888;

// app.use(cors()); //config cors
// app.use(express.json()) //config Req.body cho json
// app.use(express.urlencoded({ extended: true })) // for form data
// configViewEngine(app); //config template engine

// //config route cho view ejs
// const webAPI = express.Router();
// webAPI.get("/", getHomepage);
// app.use('/', webAPI);

// //khai báo route cho API
// app.use('/v1/api/', apiRoutes);

// (async () => {
//     try {
//         //kết nối database using mongoose
//         await connection();

//         //lắng nghe port trong env
//         app.listen(port, () => {
//             console.log(`Backend Nodejs App listening on port ${port}`)
//         })
//     } catch (error) {
//         console.log(">>> Error connect to DB: ", error)
//     }
// })()



// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const connectDB = require('./config/database');

// const app = express();

// // Middleware
// app.use(cors());
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Kết nối DB
// connectDB();

// // Routes
// app.use('/api/auth', require('./routes/auth'));
// app.use('/api/categories', require('./routes/category'));
// app.use('/api/products', require('./routes/product'));
// app.use('/api/articles', require('./routes/article'));
// app.use('/api/promotions', require('./routes/promotion'));
// app.use('/api/cart', require('./routes/cart'));
// app.use('/api/orders', require('./routes/order'));

// app.get('/', (req, res) => {
//     res.json({ message: '🚀 Aura Lips Backend đang chạy...' });
// });

// const PORT = process.env.PORT || 3000;
// app.listen(PORT, () => {
//     console.log(`✅ Server Aura Lips chạy tại: http://localhost:${PORT}`);
// });

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const { verifyEmailConnection } = require('./services/emailService');
const { startOrderAutoConfirmJob } = require('./services/orderStatusService');
const requestId = require('./middleware/requestId');
const { errorHandler } = require('./middleware/errorHandler');
const { csrfProtection } = require('./middleware/csrfProtection');

const app = express();

// ==================== MIDDLEWARE ====================
app.use(requestId);
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        const error = new Error('Forbidden origin');
        error.statusCode = 403;
        return callback(error);
    },
    credentials: true,
    exposedHeaders: ['X-Request-Id', 'X-Total-Count', 'X-Page', 'X-Page-Limit', 'X-Total-Pages'],
}));
app.use(express.json({ limit: '3mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(csrfProtection);

// Ảnh nằm trong frontend/public (Vite cũng serve thư mục này khi dev)
const staticDir = path.join(__dirname, '../../frontend/public');
app.use(express.static(staticDir));
app.use('/public', express.static(staticDir));

// ==================== ROUTES ====================
app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', require('./routes/category'));
app.use('/api/products', require('./routes/product'));
app.use('/api/articles', require('./routes/article'));
app.use('/api/promotions', require('./routes/promotion'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/order'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/admin/suppliers', require('./routes/supplier'));
app.use('/api/reviews', require('./routes/review'));

// Test route
app.get('/', (req, res) => {
    res.json({ 
        message: '🚀 Aura Lips Backend đang chạy...',
        staticFiles: 'http://localhost:3000/3ce/bìa.jpg (kiểm tra ảnh)'
    });
});

app.use((req, res, next) => {
    const error = new Error('Not found');
    error.statusCode = 404;
    next(error);
});
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
let httpServer;
let autoConfirmTimer;
let isShuttingDown = false;

const startServer = async () => {
    await connectDB();
    autoConfirmTimer = startOrderAutoConfirmJob();

    httpServer = app.listen(PORT);
    await new Promise((resolve, reject) => {
        httpServer.once('listening', resolve);
        httpServer.once('error', reject);
    });

    console.log(`[Aura Lips] API listening on port ${PORT}.`);
    void verifyEmailConnection();
    return httpServer;
};

const shutdown = async (signal = 'shutdown') => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`[Aura Lips] Graceful shutdown started (${signal}).`);
    if (autoConfirmTimer) clearInterval(autoConfirmTimer);

    const forceExit = setTimeout(() => {
        console.error('[Aura Lips] Graceful shutdown timed out.');
        process.exit(1);
    }, 10000);
    forceExit.unref();

    try {
        if (httpServer?.listening) {
            await new Promise((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
        }
        await mongoose.disconnect();
        clearTimeout(forceExit);
        console.log('[Aura Lips] Graceful shutdown completed.');
    } catch (error) {
        const errorType = /^[A-Za-z][A-Za-z0-9]*$/.test(error?.name || '') ? error.name : 'Error';
        console.error(`[Aura Lips] Graceful shutdown failed (${errorType}).`);
        process.exitCode = 1;
    }
};

if (require.main === module) {
    startServer().catch(async (error) => {
        const errorType = /^[A-Za-z][A-Za-z0-9]*$/.test(error?.name || '') ? error.name : 'Error';
        console.error(`[Aura Lips] Backend startup failed (${errorType}); API was not opened.`);
        if (autoConfirmTimer) clearInterval(autoConfirmTimer);
        if (httpServer?.listening) httpServer.close();
        await mongoose.disconnect().catch(() => undefined);
        process.exitCode = 1;
    });
    process.on('SIGINT', () => { void shutdown('SIGINT'); });
    process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
}

module.exports = { app, startServer, shutdown };
