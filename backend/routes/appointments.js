/**
 * Cute Nails Studio - Appointments Routes
 * Rotas para gerenciamento de agendamentos
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

const router = express.Router();

// Validation rules
const appointmentValidation = [
    body('client_id')
        .isInt({ min: 1 })
        .withMessage('ID do cliente inválido'),
    body('service_id')
        .isInt({ min: 1 })
        .withMessage('ID do serviço inválido'),
    body('appointment_date')
        .isISO8601()
        .withMessage('Data inválida')
        .custom(value => {
            const date = new Date(value);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            return date >= today;
        })
        .withMessage('Data não pode ser anterior a hoje'),
    body('appointment_time')
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
        .withMessage('Horário inválido. Use formato HH:MM'),
    body('notes')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Observações devem ter no máximo 1000 caracteres')
];

// GET /api/appointments - Listar agendamentos
router.get('/', async (req, res) => {
    try {
        const { date, status, client_id } = req.query;
        let sql = `
            SELECT ad.* 
            FROM appointment_details ad
            WHERE 1=1
        `;
        const params = [];

        if (date) {
            sql += ' AND ad.appointment_date = ?';
            params.push(date);
        }

        if (status) {
            sql += ' AND ad.status = ?';
            params.push(status);
        }

        if (client_id) {
            sql += ' AND ad.client_id = ?';
            params.push(client_id);
        }

        sql += ' ORDER BY ad.appointment_date, ad.appointment_time';

        const appointments = await db.query(sql, params);

        res.json({
            success: true,
            data: appointments,
            count: appointments.length
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar agendamentos'
        });
    }
});

// GET /api/appointments/:id - Buscar agendamento por ID
router.get('/:id', async (req, res) => {
    try {
        const appointment = await db.query(`
            SELECT ad.* 
            FROM appointment_details ad 
            WHERE ad.id = ?
        `, [req.params.id]);

        if (appointment.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Agendamento não encontrado'
            });
        }

        res.json({
            success: true,
            data: appointment[0]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao buscar agendamento'
        });
    }
});

// POST /api/appointments - Criar novo agendamento
router.post('/', appointmentValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const { client_id, service_id, appointment_date, appointment_time, notes } = req.body;

        // Verificar se cliente existe
        const client = await db.findById('clients', client_id);
        if (!client) {
            return res.status(400).json({
                success: false,
                error: 'Cliente não encontrado'
            });
        }

        // Verificar se serviço existe
        const service = await db.findById('services', service_id);
        if (!service) {
            return res.status(400).json({
                success: false,
                error: 'Serviço não encontrado'
            });
        }

        // Verificar conflito de horário
        const conflict = await db.query(`
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE appointment_date = ? 
            AND appointment_time = ? 
            AND status IN ('scheduled', 'completed')
            AND client_id = ?
        `, [appointment_date, appointment_time, client_id]);

        if (conflict[0].count > 0) {
            return res.status(400).json({
                success: false,
                error: 'Cliente já possui agendamento neste horário'
            });
        }

        // Verificar disponibilidade do salão
        const salonConflict = await db.query(`
            SELECT COUNT(*) as count 
            FROM appointments a
            JOIN services s ON a.service_id = s.id
            WHERE a.appointment_date = ? 
            AND a.appointment_time = ?
            AND a.status = 'scheduled'
        `, [appointment_date, appointment_time]);

        const maxConcurrent = 3; // Máximo de 3 atendimentos simultâneos
        if (salonConflict[0].count >= maxConcurrent) {
            return res.status(400).json({
                success: false,
                error: 'Horário não disponível. Salão lotado.'
            });
        }

        const appointmentId = await db.insert('appointments', {
            client_id,
            service_id,
            appointment_date,
            appointment_time,
            notes: notes || null
        });

        // Buscar agendamento completo
        const newAppointment = await db.query(`
            SELECT ad.* 
            FROM appointment_details ad 
            WHERE ad.id = ?
        `, [appointmentId]);

        res.status(201).json({
            success: true,
            data: newAppointment[0],
            message: 'Agendamento realizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao criar agendamento'
        });
    }
});

// PUT /api/appointments/:id - Atualizar agendamento
router.put('/:id', appointmentValidation, async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                errors: errors.array()
            });
        }

        const appointmentId = req.params.id;
        const { client_id, service_id, appointment_date, appointment_time, notes, status } = req.body;

        // Verificar se agendamento existe
        const existing = await db.findById('appointments', appointmentId);
        if (!existing) {
            return res.status(404).json({
                success: false,
                error: 'Agendamento não encontrado'
            });
        }

        // Se estiver cancelando, não precisa validar outras coisas
        if (status === 'cancelled') {
            await db.update('appointments', { status: 'cancelled' }, { id: appointmentId });
            
            // Adicionar mensagem de sistema
            await db.insert('chat_messages', {
                client_id,
                appointment_id: appointmentId,
                sender: 'system',
                message: 'Agendamento cancelado pelo cliente.'
            });

            return res.json({
                success: true,
                message: 'Agendamento cancelado com sucesso'
            });
        }

        // Para outras atualizações, verificar conflitos
        if (appointment_date && appointment_time) {
            const conflict = await db.query(`
                SELECT COUNT(*) as count 
                FROM appointments 
                WHERE appointment_date = ? 
                AND appointment_time = ? 
                AND status IN ('scheduled', 'completed')
                AND client_id = ?
                AND id != ?
            `, [appointment_date, appointment_time, client_id, appointmentId]);

            if (conflict[0].count > 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Cliente já possui agendamento neste horário'
                });
            }
        }

        // Atualizar agendamento
        const updateData = {};
        if (client_id) updateData.client_id = client_id;
        if (service_id) updateData.service_id = service_id;
        if (appointment_date) updateData.appointment_date = appointment_date;
        if (appointment_time) updateData.appointment_time = appointment_time;
        if (notes !== undefined) updateData.notes = notes;
        if (status) updateData.status = status;

        const affectedRows = await db.update('appointments', updateData, { id: appointmentId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma alteração realizada'
            });
        }

        // Buscar agendamento atualizado
        const updatedAppointment = await db.query(`
            SELECT ad.* 
            FROM appointment_details ad 
            WHERE ad.id = ?
        `, [appointmentId]);

        res.json({
            success: true,
            data: updatedAppointment[0],
            message: 'Agendamento atualizado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao atualizar agendamento'
        });
    }
});

// DELETE /api/appointments/:id - Remover agendamento
router.delete('/:id', async (req, res) => {
    try {
        const appointmentId = req.params.id;

        // Verificar se agendamento existe
        const existing = await db.findById('appointments', appointmentId);
        if (!existing) {
            return res.status(404).json({
                success: false,
                error: 'Agendamento não encontrado'
            });
        }

        // Soft delete - marcar como cancelado
        const affectedRows = await db.update('appointments', {
            status: 'cancelled'
        }, { id: appointmentId });

        if (affectedRows === 0) {
            return res.status(400).json({
                success: false,
                error: 'Erro ao cancelar agendamento'
            });
        }

        res.json({
            success: true,
            message: 'Agendamento cancelado com sucesso'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao cancelar agendamento'
        });
    }
});

// GET /api/appointments/available/:date/:time - Verificar disponibilidade
router.get('/available/:date/:time', async (req, res) => {
    try {
        const { date, time } = req.params;

        const count = await db.query(`
            SELECT COUNT(*) as count 
            FROM appointments a
            JOIN services s ON a.service_id = s.id
            WHERE a.appointment_date = ? 
            AND a.appointment_time = ?
            AND a.status = 'scheduled'
        `, [date, time]);

        const maxConcurrent = 3;
        const available = count[0].count < maxConcurrent;

        res.json({
            success: true,
            data: {
                date,
                time,
                available,
                currentBookings: count[0].count,
                maxBookings: maxConcurrent
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Erro ao verificar disponibilidade'
        });
    }
});

module.exports = router;
