/**
 * Cute Nails Studio - Services Routes
 * Rotas para gerenciamento de serviços
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Validation rules
const serviceValidation = [
    body('name')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Nome deve ter entre 3 e 100 caracteres'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Descrição deve ter no máximo 500 caracteres'),
    body('duration_minutes')
        .isInt({ min: 15, max: 300 })
        .withMessage('Duração deve ser entre 15 e 300 minutos'),
    body('price')
        .isFloat({ min: 0, max: 999.99 })
        .withMessage('Preço deve ser entre 0 e 999.99')
];

// GET /api/services - Listar todos os serviços ativos
router.get('/', async (req, res) => {
    try {
        const { include_inactive } = req.query;
        
        let sql = 'SELECT * FROM services';
        const params = [];
        
        if (include_inactive !== 'true') {
            sql += ' WHERE is_active = true';
        }
        
        sql += ' ORDER BY name';

        const services = await db.query(sql, params);

        res.json({
            success: true,
            data: services,
            count: services.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar serviços'
        });
    }
});

// GET /api/services/:id - Buscar serviço por ID
router.get('/:id', async (req, res) => {
    try {
        const service = await db.findById('services', req.params.id);
        
        if (!service) {
            return res.status(404).json({
                success: false,
                error: 'Serviço não encontrado'
            });
        }

        res.json({
            success: true,
            data: service
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar serviço'
        });
    }
});

// POST /api/services - Criar novo serviço
router.post('/', serviceValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { name, description, duration_minutes, price } = req.body;

        // Verificar se nome já existe
        const existingService = await db.findAll('services', { 
            name: name.trim(),
            is_active: true 
        });
        
        if (existingService.length > 0) {
            return res.status(400).json({
                success: false,
                error: 'Serviço com este nome já existe'
            });
        }

        const serviceId = await db.insert('services', {
            name: name.trim(),
            description: description?.trim() || null,
            duration_minutes,
            price: parseFloat(price)
        });

        // Buscar serviço criado
        const newService = await db.findById('services', serviceId);

        res.status(201).json({
            success: true,
            data: newService,
            message: 'Serviço criado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao criar serviço'
        });
    }
});

// PUT /api/services/:id - Atualizar serviço
router.put('/:id', serviceValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const serviceId = req.params.id;
        const { name, description, duration_minutes, price, is_active } = req.body;

        // Verificar se serviço existe
        const existingService = await db.findById('services', serviceId);
        if (!existingService) {
            return res.status(404).json({
                success: false,
                error: 'Serviço não encontrado'
            });
        }

        // Verificar se nome já existe (exceto para este serviço)
        if (name) {
            const nameCheck = await db.query(
                'SELECT id FROM services WHERE name = ? AND id != ?',
                [name.trim(), serviceId]
            );
            if (nameCheck.length > 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Nome já utilizado por outro serviço'
                });
            }
        }

        const updateData = {};
        if (name) updateData.name = name.trim();
        if (description !== undefined) updateData.description = description?.trim() || null;
        if (duration_minutes) updateData.duration_minutes = duration_minutes;
        if (price !== undefined) updateData.price = parseFloat(price);
        if (is_active !== undefined) updateData.is_active = Boolean(is_active);

        const affectedRows = await db.update('services', updateData, { id: serviceId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma alteração realizada'
            });
        }

        // Buscar serviço atualizado
        const updatedService = await db.findById('services', serviceId);

        res.json({
            success: true,
            data: updatedService,
            message: 'Serviço atualizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao atualizar serviço'
        });
    }
});

// DELETE /api/services/:id - Remover serviço (soft delete)
router.delete('/:id', async (req, res) => {
    try {
        const serviceId = req.params.id;

        // Verificar se serviço existe
        const existingService = await db.findById('services', serviceId);
        if (!existingService) {
            return res.status(404).json({
                success: false,
                error: 'Serviço não encontrado'
            });
        }

        // Verificar se há agendamentos futuros
        const futureAppointments = await db.query(`
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE service_id = ? 
            AND appointment_date >= CURDATE()
            AND status IN ('scheduled', 'completed')
        `, [serviceId]);

        if (futureAppointments[0].count > 0) {
            return res.status(400).json({
                success: false,
                error: 'Não é possível remover serviço com agendamentos futuros'
            });
        }

        // Soft delete - marcar como inativo
        const affectedRows = await db.update('services', {
            is_active: false
        }, { id: serviceId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Erro ao remover serviço'
            });
        }

        res.json({
            success: true,
            message: 'Serviço removido com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao remover serviço'
        });
    }
});

// GET /api/services/popular - Serviços mais populares
router.get('/popular', async (req, res) => {
    try {
        const popularServices = await db.query(`
            SELECT 
                s.id,
                s.name,
                s.description,
                s.price,
                COUNT(a.id) as booking_count
            FROM services s
            LEFT JOIN appointments a ON s.id = a.service_id 
                AND a.appointment_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
                AND a.status IN ('scheduled', 'completed')
            WHERE s.is_active = true
            GROUP BY s.id, s.name, s.description, s.price
            ORDER BY booking_count DESC, s.name
            LIMIT 10
        `);

        res.json({
            success: true,
            data: popularServices,
            count: popularServices.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar serviços populares'
        });
    }
});

module.exports = router;
