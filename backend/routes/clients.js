/**
 * Cute Nails Studio - Client Routes
 * Rotas para gerenciamento de clientes
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Validation rules
const clientValidation = [
    body('name')
        .trim()
        .isLength({ min: 3, max: 255 })
        .withMessage('Nome deve ter entre 3 e 255 caracteres'),
    body('phone')
        .trim()
        .matches(/^\(\d{2}\)\s\d{5}-\d{4}$/)
        .withMessage('Telefone inválido. Use o formato (00) 90000-0000'),
    body('email')
        .optional()
        .trim()
        .isEmail()
        .withMessage('Email inválido')
];

// GET /api/clients - Listar todos os clientes
router.get('/', async (req, res) => {
    try {
        const clients = await db.findAll('clients', { is_active: true });
        res.json({
            success: true,
            data: clients,
            count: clients.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar clientes'
        });
    }
});

// GET /api/clients/:id - Buscar cliente por ID
router.get('/:id', async (req, res) => {
    try {
        const client = await db.findById('clients', req.params.id);
        
        if (!client) {
            return res.status(404).json({
                success: false,
                error: 'Cliente não encontrado'
            });
        }

        res.json({
            success: true,
            data: client
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar cliente'
        });
    }
});

// POST /api/clients - Criar novo cliente
router.post('/', clientValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name, phone, email } = req.body;

        // Verificar se telefone já existe
        const existingClient = await db.findAll('clients', { phone });
        if (existingClient.length > 0) {
            return res.status(400).json({
                success: false,
                error: 'Telefone já cadastrado'
            });
        }

        const clientId = await db.insert('clients', {
            name,
            phone,
            email: email || null
        });

        res.status(201).json({
            success: true,
            data: {
                id: clientId,
                name,
                phone,
                email
            },
            message: 'Cliente cadastrado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao cadastrar cliente'
        });
    }
});

// PUT /api/clients/:id - Atualizar cliente
router.put('/:id', clientValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name, phone, email } = req.body;
        const clientId = req.params.id;

        // Verificar se cliente existe
        const existingClient = await db.findById('clients', clientId);
        if (!existingClient) {
            return res.status(404).json({
                success: false,
                error: 'Cliente não encontrado'
            });
        }

        // Verificar se telefone já existe (exceto para este cliente)
        const phoneCheck = await db.query(
            'SELECT id FROM clients WHERE phone = ? AND id != ?',
            [phone, clientId]
        );
        if (phoneCheck.length > 0) {
            return res.status(400).json({
                success: false,
                error: 'Telefone já cadastrado para outro cliente'
            });
        }

        const affectedRows = await db.update('clients', {
            name,
            phone,
            email: email || null
        }, { id: clientId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma alteração realizada'
            });
        }

        res.json({
            success: true,
            data: {
                id: parseInt(clientId),
                name,
                phone,
                email
            },
            message: 'Cliente atualizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao atualizar cliente'
        });
    }
});

// DELETE /api/clients/:id - Remover cliente
router.delete('/:id', async (req, res) => {
    try {
        const clientId = req.params.id;

        // Verificar se cliente existe
        const existingClient = await db.findById('clients', clientId);
        if (!existingClient) {
            return res.status(404).json({
                success: false,
                error: 'Cliente não encontrado'
            });
        }

        // Soft delete - marcar como inativo
        const affectedRows = await db.update('clients', {
            is_active: false
        }, { id: clientId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Erro ao remover cliente'
            });
        }

        res.json({
            success: true,
            message: 'Cliente removido com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao remover cliente'
        });
    }
});

// GET /api/clients/search/:term - Buscar clientes por nome ou telefone
router.get('/search/:term', async (req, res) => {
    try {
        const term = `%${req.params.term}%`;
        const clients = await db.query(
            'SELECT * FROM clients WHERE is_active = true AND (name LIKE ? OR phone LIKE ?) LIMIT 20',
            [term, term]
        );

        res.json({
            success: true,
            data: clients,
            count: clients.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar clientes'
        });
    }
});

module.exports = router;
