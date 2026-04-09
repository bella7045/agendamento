/**
 * Cute Nails Studio - Logger Middleware
 * Middleware para logging de requisições HTTP
 */

const db = require('../config/database');

const requestLogger = (req, res, next) => {
    const start = Date.now();
    
    // Capturar resposta original
    const originalSend = res.send;
    let responseData = null;
    
    res.send = function(data) {
        responseData = data;
        originalSend.call(this, data);
    };
    
    // Log ao finalizar a requisição
    res.on('finish', async () => {
        const duration = Date.now() - start;
        const level = res.statusCode >= 400 ? 'warning' : 'info';
        
        const context = {
            method: req.method,
            url: req.url,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            userAgent: req.get('User-Agent'),
            ip: req.ip,
            user: req.user ? {
                role: req.user.role,
                id: req.user.clientId || req.user.id
            } : null
        };

        // Não logar requisições de assets estáticos
        if (req.url.startsWith('/css/') || req.url.startsWith('/js/') || req.url.startsWith('/images/')) {
            return;
        }

        // Não logar health checks
        if (req.url === '/api/health') {
            return;
        }

        try {
            await db.query(`
                INSERT INTO system_logs (level, message, context, ip_address) 
                VALUES (?, ?, ?, ?)
            `, [
                level,
                `${req.method} ${req.url} - ${res.statusCode}`,
                JSON.stringify(context),
                req.ip
            ]);
        } catch (error) {
            console.error('Failed to log request:', error);
        }

        // Log no console para desenvolvimento
        if (process.env.NODE_ENV !== 'production') {
            console.log(`${req.method} ${req.url} - ${res.statusCode} (${duration}ms)`);
        }
    });
    
    next();
};

module.exports = { requestLogger };
