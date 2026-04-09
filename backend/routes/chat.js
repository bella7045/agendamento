/**
 * Cute Nails Studio - Chat Routes
 * Rotas para gerenciamento de mensagens de chat
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Validation rules
const messageValidation = [
    body('message')
        .trim()
        .isLength({ min: 1, max: 1000 })
        .withMessage('Mensagem deve ter entre 1 e 1000 caracteres'),
    body('client_id')
        .optional()
        .isInt({ min: 1 })
        .withMessage('ID do cliente inválido'),
    body('appointment_id')
        .optional()
        .isInt({ min: 1 })
        .withMessage('ID do agendamento inválido')
];

// GET /api/chat - Listar mensagens
router.get('/', async (req, res) => {
    try {
        const { client_id, appointment_id, limit = 50, offset = 0 } = req.query;
        
        let sql = `
            SELECT cd.* 
            FROM chat_details cd
            WHERE 1=1
        `;
        const params = [];

        if (client_id) {
            sql += ' AND cd.client_id = ?';
            params.push(client_id);
        }

        if (appointment_id) {
            sql += ' AND cd.appointment_id = ?';
            params.push(appointment_id);
        }

        sql += ' ORDER BY cd.created_at DESC LIMIT ? OFFSET ?';
        params.push(parseInt(limit), parseInt(offset));

        const messages = await db.query(sql, params);

        res.json({
            success: true,
            data: messages,
            count: messages.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar mensagens'
        });
    }
});

// GET /api/chat/client/:id - Mensagens de um cliente específico
router.get('/client/:id', async (req, res) => {
    try {
        const clientId = req.params.id;
        const { limit = 50, unread_only } = req.query;
        
        let sql = `
            SELECT cd.* 
            FROM chat_details cd
            WHERE cd.client_id = ?
        `;
        const params = [clientId];

        if (unread_only === 'true') {
            sql += ' AND cd.is_read = false AND cd.sender = "client"';
        }

        sql += ' ORDER BY cd.created_at ASC LIMIT ?';
        params.push(parseInt(limit));

        const messages = await db.query(sql, params);

        // Marcar mensagens como lidas se for admin
        if (req.user && req.user.role === 'admin') {
            await db.query(`
                UPDATE chat_messages 
                SET is_read = true 
                WHERE client_id = ? AND sender = "client" AND is_read = false
            `, [clientId]);
        }

        res.json({
            success: true,
            data: messages,
            count: messages.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar mensagens do cliente'
        });
    }
});

// GET /api/chat/unread/count - Contar mensagens não lidas
router.get('/unread/count', async (req, res) => {
    try {
        const { client_id } = req.query;
        
        let sql = `
            SELECT COUNT(*) as count 
            FROM chat_messages 
            WHERE is_read = false AND sender = "client"
        `;
        const params = [];

        if (client_id) {
            sql += ' AND client_id = ?';
            params.push(client_id);
        }

        const result = await db.query(sql, params);

        res.json({
            success: true,
            data: {
                unread_count: result[0].count
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao contar mensagens não lidas'
        });
    }
});

// POST /api/chat - Enviar nova mensagem
router.post('/', messageValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { message, client_id, appointment_id } = req.body;
        
        // Determinar remetente baseado no contexto
        let sender = 'client';
        if (req.user && req.user.role === 'admin') {
            sender = 'admin';
        }

        // Se não tiver client_id e for cliente, usar do usuário autenticado
        let finalClientId = client_id;
        if (!finalClientId && req.user && req.user.role === 'client') {
            finalClientId = req.user.clientId;
        }

        // Verificar se cliente existe (se fornecido)
        if (finalClientId) {
            const client = await db.findById('clients', finalClientId);
            if (!client) {
                return res.status(400).json({
                    success: false,
                    error: 'Cliente não encontrado'
                });
            }
        }

        // Verificar se agendamento existe (se fornecido)
        if (appointment_id) {
            const appointment = await db.findById('appointments', appointment_id);
            if (!appointment) {
                return res.status(400).json({
                    success: false,
                    error: 'Agendamento não encontrado'
                });
            }
        }

        const messageId = await db.insert('chat_messages', {
            client_id: finalClientId || null,
            appointment_id: appointment_id || null,
            sender,
            message: message.trim()
        });

        // Buscar mensagem completa
        const newMessage = await db.query(`
            SELECT cd.* 
            FROM chat_details cd 
            WHERE cd.id = ?
        `, [messageId]);

        // Notificação em tempo real (poderia ser implementada com WebSocket)
        if (sender === 'admin' && finalClientId) {
            // Aqui poderia enviar notificação para o cliente
            console.log(`Nova mensagem do admin para cliente ${finalClientId}`);
        }

        res.status(201).json({
            success: true,
            data: newMessage[0],
            message: 'Mensagem enviada com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao enviar mensagem'
        });
    }
});

// POST /api/chat/system - Enviar mensagem de sistema
router.post('/system', async (req, res) => {
    try {
        const { message, client_id, appointment_id } = req.body;

        if (!message || message.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Mensagem é obrigatória'
            });
        }

        // Verificar permissões (apenas admin pode enviar mensagens de sistema)
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'Permissão negada'
            });
        }

        const messageId = await db.insert('chat_messages', {
            client_id: client_id || null,
            appointment_id: appointment_id || null,
            sender: 'system',
            message: message.trim()
        });

        // Buscar mensagem completa
        const newMessage = await db.query(`
            SELECT cd.* 
            FROM chat_details cd 
            WHERE cd.id = ?
        `, [messageId]);

        res.status(201).json({
            success: true,
            data: newMessage[0],
            message: 'Mensagem de sistema enviada com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao enviar mensagem de sistema'
        });
    }
});

// PUT /api/chat/:id/read - Marcar mensagem como lida
router.put('/:id/read', async (req, res) => {
    try {
        const messageId = req.params.id;

        // Verificar se mensagem existe
        const message = await db.findById('chat_messages', messageId);
        if (!message) {
            return res.status(404).json({
                success: false,
                error: 'Mensagem não encontrada'
            });
        }

        // Apenas admin pode marcar como lida
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'Permissão negada'
            });
        }

        const affectedRows = await db.update('chat_messages', {
            is_read: true
        }, { id: messageId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Mensagem já estava marcada como lida'
            });
        }

        res.json({
            success: true,
            message: 'Mensagem marcada como lida'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao marcar mensagem como lida'
        });
    }
});

// PUT /api/chat/client/:id/read-all - Marcar todas as mensagens de um cliente como lidas
router.put('/client/:id/read-all', async (req, res) => {
    try {
        const clientId = req.params.id;

        // Apenas admin pode marcar como lida
        if (!req.user || req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                error: 'Permissão negada'
            });
        }

        const affectedRows = await db.query(`
            UPDATE chat_messages 
            SET is_read = true 
            WHERE client_id = ? AND sender = "client" AND is_read = false
        `, [clientId]);

        res.json({
            success: true,
            data: {
                marked_as_read: affectedRows.affectedRows
            },
            message: 'Mensagens marcadas como lidas'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao marcar mensagens como lidas'
        });
    }
});

// DELETE /api/chat/:id - Remover mensagem
router.delete('/:id', async (req, res) => {
    try {
        const messageId = req.params.id;

        // Verificar se mensagem existe
        const message = await db.findById('chat_messages', messageId);
        if (!message) {
            return res.status(404).json({
                success: false,
                error: 'Mensagem não encontrada'
            });
        }

        // Verificar permissões
        const canDelete = 
            (req.user && req.user.role === 'admin') ||
            (req.user && req.user.role === 'client' && req.user.clientId === message.client_id && message.sender === 'client');

        if (!canDelete) {
            return res.status(403).json({
                success: false,
                error: 'Permissão negada'
            });
        }

        const affectedRows = await db.delete('chat_messages', { id: messageId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Erro ao remover mensagem'
            });
        }

        res.json({
            success: true,
            message: 'Mensagem removida com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao remover mensagem'
        });
    }
});

module.exports = router;
