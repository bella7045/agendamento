/**
 * Cute Nails Studio - Error Handler Middleware
 * Middleware centralizado para tratamento de erros
 */

const db = require('../config/database');

const errorHandler = (err, req, res, next) => {
    console.error('Error occurred:', {
        message: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString()
    });

    // Log no banco de dados
    logError(err, req);

    // Erros de validação do Express Validator
    if (err.name === 'ValidationError' || err.array) {
        return res.status(400).json({
            success: false,
            error: 'Dados inválidos',
            details: err.array ? err.array() : err.message
        });
    }

    // Erros de sintaxe JSON
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            error: 'JSON inválido no corpo da requisição'
        });
    }

    // Erros de JWT
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            error: 'Token de autenticação inválido'
        });
    }

    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            error: 'Token de autenticação expirado'
        });
    }

    // Erros de banco de dados
    if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({
            success: false,
            error: 'Registro duplicado',
            details: 'Este registro já existe no sistema'
        });
    }

    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({
            success: false,
            error: 'Referência inválida',
            details: 'Registro referenciado não existe'
        });
    }

    // Erros de permissão
    if (err.status === 403) {
        return res.status(403).json({
            success: false,
            error: 'Acesso negado',
            details: err.message || 'Você não tem permissão para realizar esta ação'
        });
    }

    // Erros de recurso não encontrado
    if (err.status === 404) {
        return res.status(404).json({
            success: false,
            error: 'Recurso não encontrado',
            details: err.message || 'O recurso solicitado não existe'
        });
    }

    // Erro padrão
    const statusCode = err.statusCode || err.status || 500;
    const message = process.env.NODE_ENV === 'production' 
        ? 'Erro interno do servidor' 
        : err.message;

    res.status(statusCode).json({
        success: false,
        error: message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
    });
};

// Função para logar erros no banco
const logError = async (err, req) => {
    try {
        const level = getErrorLevel(err);
        const context = {
            url: req.url,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            user: req.user ? {
                role: req.user.role,
                id: req.user.clientId || req.user.id
            } : null
        };

        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES (?, ?, ?, ?)
        `, [
            level,
            err.message || 'Unknown error',
            JSON.stringify(context),
            req.ip
        ]);
    } catch (logError) {
        console.error('Failed to log error to database:', logError);
    }
};

// Determinar nível do erro
const getErrorLevel = (err) => {
    if (err.status >= 500) return 'error';
    if (err.status >= 400) return 'warning';
    return 'info';
};

module.exports = { errorHandler };
