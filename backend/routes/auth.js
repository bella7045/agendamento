/**
 * Cute Nails Studio - Authentication Routes
 * Rotas para autenticação e autorização
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES = process.env.JWT_EXPIRES || '24h';

// Validation rules
const loginValidation = [
    body('password')
        .trim()
        .isLength({ min: 4 })
        .withMessage('Senha deve ter pelo menos 4 caracteres')
];

// Middleware para verificar token JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            error: 'Token de autenticação necessário'
        });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({
                success: false,
                error: 'Token inválido ou expirado'
            });
        }
        req.user = user;
        next();
    });
};

// POST /api/auth/login - Login de administrador
router.post('/login', loginValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { password } = req.body;

        // Buscar senha do administrador no banco
        const setting = await db.query(
            'SELECT setting_value FROM system_settings WHERE setting_key = "admin_password"'
        );

        if (setting.length === 0) {
            return res.status(500).json({
                success: false,
                error: 'Configuração de administrador não encontrada'
            });
        }

        const hashedPassword = setting[0].setting_value;
        
        // Verificar senha
        const isValidPassword = await bcrypt.compare(password, hashedPassword);
        
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                error: 'Senha incorreta'
            });
        }

        // Gerar token JWT
        const token = jwt.sign(
            { 
                role: 'admin',
                loginTime: new Date().toISOString()
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES }
        );

        // Registrar log de acesso
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('info', 'Admin login successful', ?, ?)
        `, [JSON.stringify({ role: 'admin' }), req.ip]);

        res.json({
            success: true,
            data: {
                token,
                role: 'admin',
                expiresIn: JWT_EXPIRES
            },
            message: 'Login realizado com sucesso'
        });
    } catch (error) {
        console.error('Login error:', error);
        
        // Registrar log de erro
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('error', 'Admin login failed', ?, ?)
        `, [JSON.stringify({ error: error.message }), req.ip]);

        res.status(500).json({
            success: false,
            error: 'Erro ao realizar login'
        });
    }
});

// POST /api/auth/client-login - Login de cliente
router.post('/client-login', async (req, res) => {
    try {
        const { phone } = req.body;

        if (!phone) {
            return res.status(400).json({
                success: false,
                error: 'Telefone é obrigatório'
            });
        }

        // Validar formato do telefone
        const phoneRegex = /^\(\d{2}\)\s\d{5}-\d{4}$/;
        if (!phoneRegex.test(phone)) {
            return res.status(400).json({
                success: false,
                error: 'Formato de telefone inválido'
            });
        }

        // Buscar cliente pelo telefone
        const client = await db.query(
            'SELECT * FROM clients WHERE phone = ? AND is_active = true',
            [phone]
        );

        if (client.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Cliente não encontrado'
            });
        }

        // Gerar token JWT para cliente
        const token = jwt.sign(
            { 
                role: 'client',
                clientId: client[0].id,
                phone: client[0].phone,
                name: client[0].name
            },
            JWT_SECRET,
            { expiresIn: '7d' } // Token de cliente dura 7 dias
        );

        // Registrar log de acesso
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('info', 'Client login successful', ?, ?)
        `, [JSON.stringify({ clientId: client[0].id, phone }), req.ip]);

        res.json({
            success: true,
            data: {
                token,
                role: 'client',
                clientId: client[0].id,
                name: client[0].name,
                phone: client[0].phone,
                expiresIn: '7d'
            },
            message: 'Login realizado com sucesso'
        });
    } catch (error) {
        console.error('Client login error:', error);
        
        // Registrar log de erro
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('error', 'Client login failed', ?, ?)
        `, [JSON.stringify({ error: error.message, phone: req.body.phone }), req.ip]);

        res.status(500).json({
            success: false,
            error: 'Erro ao realizar login'
        });
    }
});

// GET /api/auth/verify - Verificar token
router.get('/verify', authenticateToken, (req, res) => {
    res.json({
        success: true,
        data: {
            user: req.user,
            valid: true
        }
    });
});

// POST /api/auth/refresh - Atualizar token
router.post('/refresh', authenticateToken, (req, res) => {
    try {
        const { role } = req.user;
        
        let expiresIn = JWT_EXPIRES;
        if (role === 'client') {
            expiresIn = '7d';
        }

        // Gerar novo token
        const newToken = jwt.sign(
            { 
                ...req.user,
                loginTime: new Date().toISOString()
            },
            JWT_SECRET,
            { expiresIn }
        );

        res.json({
            success: true,
            data: {
                token: newToken,
                expiresIn
            },
            message: 'Token atualizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao atualizar token'
        });
    }
});

// POST /api/auth/logout - Logout
router.post('/logout', authenticateToken, async (req, res) => {
    try {
        // Registrar log de logout
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('info', 'User logged out', ?, ?)
        `, [JSON.stringify({ role: req.user.role }), req.ip]);

        // Em uma implementação real, poderíamos adicionar o token a uma blacklist
        res.json({
            success: true,
            message: 'Logout realizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao realizar logout'
        });
    }
});

// POST /api/auth/change-password - Alterar senha do administrador
router.post('/change-password', authenticateToken, [
    body('currentPassword')
        .trim()
        .isLength({ min: 4 })
        .withMessage('Senha atual deve ter pelo menos 4 caracteres'),
    body('newPassword')
        .trim()
        .isLength({ min: 6 })
        .withMessage('Nova senha deve ter pelo menos 6 caracteres'),
    body('confirmPassword')
        .custom((value, { req }) => {
            if (value !== req.body.newPassword) {
                throw new Error('Confirmação de senha não coincide');
            }
            return true;
        })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        // Apenas admin pode alterar senha
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'Permissão negada'
            });
        }

        const { currentPassword, newPassword } = req.body;

        // Buscar senha atual
        const setting = await db.query(
            'SELECT setting_value FROM system_settings WHERE setting_key = "admin_password"'
        );

        if (setting.length === 0) {
            return res.status(500).json({
                success: false,
                error: 'Configuração de administrador não encontrada'
            });
        }

        // Verificar senha atual
        const isValidPassword = await bcrypt.compare(currentPassword, setting[0].setting_value);
        
        if (!isValidPassword) {
            return res.status(401).json({
                success: false,
                error: 'Senha atual incorreta'
            });
        }

        // Gerar hash da nova senha
        const hashedNewPassword = await bcrypt.hash(newPassword, 10);

        // Atualizar senha no banco
        await db.query(`
            UPDATE system_settings 
            SET setting_value = ?, updated_at = CURRENT_TIMESTAMP 
            WHERE setting_key = "admin_password"
        `, [hashedNewPassword]);

        // Registrar log
        await db.query(`
            INSERT INTO system_logs (level, message, context, ip_address) 
            VALUES ('info', 'Admin password changed', ?, ?)
        `, [JSON.stringify({ role: 'admin' }), req.ip]);

        res.json({
            success: true,
            message: 'Senha alterada com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao alterar senha'
        });
    }
});

// GET /api/auth/settings - Buscar configurações públicas
router.get('/settings', async (req, res) => {
    try {
        const settings = await db.query(`
            SELECT setting_key, setting_value, description 
            FROM system_settings 
            WHERE setting_key IN ('company_name', 'company_phone', 'company_address', 'business_hours', 'working_days')
        `);

        const settingsObj = {};
        settings.forEach(setting => {
            settingsObj[setting.setting_key] = setting.setting_value;
        });

        res.json({
            success: true,
            data: settingsObj
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar configurações'
        });
    }
});

module.exports = { router, authenticateToken };
