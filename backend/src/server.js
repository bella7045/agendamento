/**
 * Cute Nails Studio - Backend API Server
 * Servidor profissional com MySQL e autenticação
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const clientRoutes = require('../routes/clients');
const appointmentRoutes = require('../routes/appointments');
const serviceRoutes = require('../routes/services');
const chatRoutes = require('../routes/chat');
const authRoutes = require('../routes/auth');
const { errorHandler } = require('../middleware/errorHandler');
const { requestLogger } = require('../middleware/logger');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(compression());
app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Muitas tentativas. Tente novamente mais tarde.'
    }
});
app.use('/api/', limiter);

// Routes
app.use('/api/clients', clientRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/auth', authRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});

// Serve static files from frontend
app.use(express.static('../frontend'));

// Catch all handler for frontend routing
app.get('*', (req, res) => {
    res.sendFile('index.html', { root: '../frontend' });
});

// Error handling
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Rota não encontrada',
        path: req.originalUrl
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Servidor Cute Nails Studio rodando na porta ${PORT}`);
    console.log(`📱 Frontend: http://localhost:${PORT}`);
    console.log(`🔧 API: http://localhost:${PORT}/api`);
});

module.exports = app;
