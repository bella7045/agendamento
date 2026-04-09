/**
 * Cute Nails Studio - Sistema Profissional de Agendamento
 * Versão otimizada para web deployment
 */

class CuteNailsApp {
    constructor() {
        this.storageKeys = {
            appointments: 'cute_nails_appointments_v2',
            clients: 'cute_nails_clients_v2',
            chat: 'cute_nails_chat_v2',
            admin: 'cute_nails_admin_v2'
        };
        
        this.adminPassword = 'isahnail';
        this.currentSection = 'booking';
        this.isAuthenticated = false;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadInitialData();
        this.updateDateTimeInputs();
        this.showSection('booking');
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const section = e.target.dataset.tab;
                this.showSection(section);
            });
        });

        // Forms
        this.setupForm('bookingForm', (data) => this.handleBooking(data));
        this.setupForm('registerForm', (data) => this.handleRegistration(data));
        this.setupForm('chatForm', (data) => this.handleChatMessage(data));
        this.setupForm('adminLoginForm', (data) => this.handleAdminLogin(data));
        this.setupForm('adminChatForm', (data) => this.handleAdminChat(data));

        // Admin logout
        document.getElementById('adminLogout')?.addEventListener('click', () => {
            this.adminLogout();
        });

        // Client selectors
        document.getElementById('clientSelect')?.addEventListener('change', () => {
            this.loadChatMessages();
        });

        document.getElementById('adminClientSelect')?.addEventListener('change', () => {
            this.loadAdminMessages();
        });

        // Footer links
        document.querySelectorAll('.footer-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('href').substring(1);
                this.showSection(targetId);
            });
        });
    }

    setupForm(formId, handler) {
        const form = document.getElementById(formId);
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const formData = new FormData(form);
                const data = Object.fromEntries(formData);
                handler(data);
            });
        }
    }

    showSection(sectionName) {
        // Update navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === sectionName);
        });

        // Update sections
        document.querySelectorAll('.section').forEach(section => {
            section.classList.toggle('active', section.id === sectionName);
        });

        this.currentSection = sectionName;

        // Load section-specific data
        switch (sectionName) {
            case 'appointments':
                this.loadAppointments();
                break;
            case 'chat':
                this.loadChatClients();
                this.loadChatMessages();
                break;
            case 'admin':
                this.checkAdminAuth();
                break;
        }

        // Smooth scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Storage Management
    getStorageData(key) {
        try {
            return JSON.parse(localStorage.getItem(key) || '[]');
        } catch {
            return [];
        }
    }

    setStorageData(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
        } catch (error) {
            console.error('Storage error:', error);
            this.showNotification('Erro ao salvar dados', 'error');
        }
    }

    // Booking Management
    handleBooking(data) {
        const appointment = {
            id: Date.now(),
            name: data.clientName.trim(),
            phone: data.clientPhone.trim(),
            service: data.service,
            date: data.date,
            time: data.time,
            notes: data.notes.trim(),
            createdAt: new Date().toISOString()
        };

        if (!this.validateAppointment(appointment)) {
            return;
        }

        const appointments = this.getStorageData(this.storageKeys.appointments);
        appointments.push(appointment);
        this.setStorageData(this.storageKeys.appointments, appointments);

        // Auto-register client if not exists
        this.ensureClientExists(appointment.id, appointment.name);

        // Add system message to chat
        this.addSystemMessage(
            `Agendamento confirmado para ${appointment.name} em ${this.formatDate(appointment.date)} às ${appointment.time}.`
        );

        this.showNotification('Agendamento realizado com sucesso!', 'success');
        document.getElementById('bookingForm').reset();
        this.showSection('appointments');
    }

    validateAppointment(appointment) {
        if (!appointment.name || !appointment.phone || !appointment.date || !appointment.time) {
            this.showNotification('Preencha todos os campos obrigatórios', 'error');
            return false;
        }

        if (!this.validatePhone(appointment.phone)) {
            this.showNotification('Telefone inválido', 'error');
            return false;
        }

        return true;
    }

    validatePhone(phone) {
        const phoneRegex = /^\(\d{2}\)\s\d{5}-\d{4}$/;
        return phoneRegex.test(phone);
    }

    // Client Management
    handleRegistration(data) {
        const clientId = Date.now();
        const client = {
            id: clientId,
            name: data.registerName.trim(),
            phone: data.registerPhone.trim(),
            registeredAt: new Date().toISOString()
        };

        if (!client.name || !client.phone) {
            this.showNotification('Preencha todos os campos', 'error');
            return;
        }

        if (!this.validatePhone(client.phone)) {
            this.showNotification('Telefone inválido', 'error');
            return;
        }

        const clients = this.getStorageData(this.storageKeys.clients);
        clients.push(client);
        this.setStorageData(this.storageKeys.clients, clients);

        this.addSystemMessage(`Novo cliente cadastrado: ${client.name}`);
        this.showNotification('Cadastro realizado com sucesso!', 'success');
        
        document.getElementById('registerForm').reset();
        this.showSection('chat');
        
        // Auto-select the new client in chat
        setTimeout(() => {
            document.getElementById('clientSelect').value = clientId;
            this.loadChatMessages();
        }, 100);
    }

    ensureClientExists(clientId, name) {
        const clients = this.getStorageData(this.storageKeys.clients);
        if (!clients.find(c => c.id === clientId)) {
            clients.push({
                id: clientId,
                name: name,
                registeredAt: new Date().toISOString()
            });
            this.setStorageData(this.storageKeys.clients, clients);
        }
    }

    // Chat Management
    handleChatMessage(data) {
        const clientSelect = document.getElementById('clientSelect');
        const clientId = clientSelect?.value;

        if (!clientId) {
            this.showNotification('Selecione um cliente', 'error');
            return;
        }

        const message = {
            id: Date.now(),
            clientId: parseInt(clientId),
            sender: 'client',
            text: data.messageInput.trim(),
            timestamp: new Date().toISOString()
        };

        if (!message.text) return;

        this.addChatMessage(message);
        document.getElementById('chatForm').reset();
    }

    addChatMessage(message) {
        const messages = this.getStorageData(this.storageKeys.chat);
        messages.push(message);
        this.setStorageData(this.storageKeys.chat, messages);
        this.loadChatMessages();
    }

    loadChatClients() {
        const clients = this.getStorageData(this.storageKeys.clients);
        const select = document.getElementById('clientSelect');
        
        if (!select) return;

        select.innerHTML = '<option value="">-- Selecione um cliente --</option>';
        
        clients.forEach(client => {
            const option = document.createElement('option');
            option.value = client.id;
            option.textContent = client.name;
            select.appendChild(option);
        });

        if (clients.length === 0) {
            select.innerHTML = '<option value="">Nenhum cliente cadastrado</option>';
        }
    }

    loadChatMessages() {
        const container = document.getElementById('chatMessages');
        const clientSelect = document.getElementById('clientSelect');
        const clientId = clientSelect?.value;

        if (!container) return;

        if (!clientId) {
            container.innerHTML = `
                <div class="chat-welcome">
                    <span class="welcome-icon">💬</span>
                    <h3>Bem-vinda ao Chat!</h3>
                    <p>Selecione um cliente para começar a conversar</p>
                </div>
            `;
            return;
        }

        const messages = this.getStorageData(this.storageKeys.chat);
        const clientMessages = messages.filter(m => m.clientId === parseInt(clientId));

        if (clientMessages.length === 0) {
            container.innerHTML = `
                <div class="chat-empty">
                    <span class="empty-icon">📭</span>
                    <p>Nenhuma mensagem ainda. Inicie a conversa!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = clientMessages.map(msg => this.renderMessage(msg)).join('');
        container.scrollTop = container.scrollHeight;
    }

    renderMessage(message) {
        const isClient = message.sender === 'client';
        const senderName = isClient ? 'Você' : 'Atendimento';
        const time = this.formatTime(message.timestamp);

        return `
            <div class="message ${isClient ? 'message-sent' : 'message-received'}">
                <div class="message-content">${this.escapeHtml(message.text)}</div>
                <div class="message-meta">${senderName} • ${time}</div>
            </div>
        `;
    }

    // Admin Management
    handleAdminLogin(data) {
        if (data.adminPassword === this.adminPassword) {
            this.isAuthenticated = true;
            sessionStorage.setItem('cute_nails_admin_auth', 'true');
            this.showAdminPanel();
            this.showNotification('Acesso autorizado', 'success');
        } else {
            this.showNotification('Senha incorreta', 'error');
        }
    }

    handleAdminChat(data) {
        const clientSelect = document.getElementById('adminClientSelect');
        const clientId = clientSelect?.value;

        const message = {
            id: Date.now(),
            clientId: clientId ? parseInt(clientId) : null,
            sender: 'admin',
            text: data.adminMessageInput.trim(),
            timestamp: new Date().toISOString()
        };

        if (!message.text) return;

        this.addChatMessage(message);
        document.getElementById('adminChatForm').reset();
    }

    checkAdminAuth() {
        const isAuth = sessionStorage.getItem('cute_nails_admin_auth') === 'true';
        
        if (isAuth) {
            this.isAuthenticated = true;
            this.showAdminPanel();
        } else {
            this.showAdminLogin();
        }
    }

    showAdminPanel() {
        document.getElementById('adminLogin').classList.add('hidden');
        document.getElementById('adminPanel').classList.remove('hidden');
        this.loadAdminClients();
        this.loadAdminMessages();
    }

    showAdminLogin() {
        document.getElementById('adminLogin').classList.remove('hidden');
        document.getElementById('adminPanel').classList.add('hidden');
    }

    adminLogout() {
        this.isAuthenticated = false;
        sessionStorage.removeItem('cute_nails_admin_auth');
        this.showAdminLogin();
        this.showNotification('Sessão encerrada', 'info');
    }

    loadAdminClients() {
        const clients = this.getStorageData(this.storageKeys.clients);
        const select = document.getElementById('adminClientSelect');
        
        if (!select) return;

        select.innerHTML = '<option value="">Todos os clientes</option>';
        
        clients.forEach(client => {
            const option = document.createElement('option');
            option.value = client.id;
            option.textContent = client.name;
            select.appendChild(option);
        });
    }

    loadAdminMessages() {
        const container = document.getElementById('adminMessages');
        const clientSelect = document.getElementById('adminClientSelect');
        const clientId = clientSelect?.value;

        if (!container) return;

        const messages = this.getStorageData(this.storageKeys.chat);
        let filteredMessages = messages;

        if (clientId) {
            filteredMessages = messages.filter(m => m.clientId === parseInt(clientId));
        }

        if (filteredMessages.length === 0) {
            container.innerHTML = `
                <div class="chat-empty">
                    <span class="empty-icon">📭</span>
                    <p>Nenhuma mensagem encontrada</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredMessages.map(msg => this.renderAdminMessage(msg)).join('');
        container.scrollTop = container.scrollHeight;
    }

    renderAdminMessage(message) {
        const isAdmin = message.sender === 'admin';
        const senderName = isAdmin ? 'Admin' : 'Cliente';
        const time = this.formatTime(message.timestamp);

        return `
            <div class="message ${isAdmin ? 'message-sent' : 'message-received'}">
                <div class="message-content">${this.escapeHtml(message.text)}</div>
                <div class="message-meta">${senderName} • ${time}</div>
            </div>
        `;
    }

    // Appointments Management
    loadAppointments() {
        const appointments = this.getStorageData(this.storageKeys.appointments);
        const tbody = document.getElementById('appointmentsBody');
        const emptyState = document.getElementById('noAppointments');

        if (!tbody) return;

        if (appointments.length === 0) {
            tbody.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        tbody.innerHTML = appointments.map(apt => this.renderAppointment(apt)).join('');
    }

    renderAppointment(appointment) {
        return `
            <tr>
                <td>${this.escapeHtml(appointment.name)}</td>
                <td>${this.escapeHtml(appointment.phone)}</td>
                <td>${this.getServiceLabel(appointment.service)}</td>
                <td>${this.formatDate(appointment.date)}</td>
                <td>${appointment.time}</td>
                <td>${this.escapeHtml(appointment.notes || '-')}</td>
                <td>
                    <button class="btn btn-small btn-danger" onclick="app.deleteAppointment(${appointment.id})">
                        <span class="btn-icon">🗑️</span>
                        Cancelar
                    </button>
                </td>
            </tr>
        `;
    }

    deleteAppointment(id) {
        if (!confirm('Tem certeza que deseja cancelar este agendamento?')) {
            return;
        }

        const appointments = this.getStorageData(this.storageKeys.appointments);
        const filtered = appointments.filter(a => a.id !== id);
        this.setStorageData(this.storageKeys.appointments, filtered);
        
        this.loadAppointments();
        this.showNotification('Agendamento cancelado', 'info');
    }

    getServiceLabel(service) {
        const labels = {
            manicure: 'Manicure',
            pedicure: 'Pedicure',
            gel: 'Alongamento em Gel',
            'gel-decor': 'Unhas em Gel + Decoração'
        };
        return labels[service] || service;
    }

    // System Messages
    addSystemMessage(text) {
        const message = {
            id: Date.now(),
            clientId: null,
            sender: 'system',
            text: text,
            timestamp: new Date().toISOString()
        };
        this.addChatMessage(message);
    }

    // UI Helpers
    showNotification(message, type = 'info') {
        // Remove existing notifications
        const existing = document.querySelector('.notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.classList.add('show');
        }, 100);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    updateDateTimeInputs() {
        const dateInput = document.getElementById('date');
        if (dateInput) {
            const today = new Date().toISOString().split('T')[0];
            dateInput.min = today;
            dateInput.value = today;
        }

        const timeInput = document.getElementById('time');
        if (timeInput) {
            timeInput.min = '08:00';
            timeInput.max = '20:00';
            timeInput.value = '09:00';
        }
    }

    loadInitialData() {
        // Load initial data if empty
        if (this.getStorageData(this.storageKeys.chat).length === 0) {
            this.addSystemMessage('Bem-vinda ao Cute Nails Studio! 💅 Como podemos ajudar?');
        }
    }

    // Utility Functions
    formatDate(dateString) {
        const date = new Date(dateString + 'T00:00:00');
        return date.toLocaleDateString('pt-BR');
    }

    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize the application
const app = new CuteNailsApp();

// Phone mask
document.addEventListener('DOMContentLoaded', () => {
    const phoneInputs = document.querySelectorAll('input[type="tel"]');
    
    phoneInputs.forEach(input => {
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            
            if (value.length > 0) {
                if (value.length <= 2) {
                    value = `(${value}`;
                } else if (value.length <= 7) {
                    value = `(${value.slice(0, 2)}) ${value.slice(2)}`;
                } else {
                    value = `(${value.slice(0, 2)}) ${value.slice(2, 7)}-${value.slice(7, 11)}`;
                }
            }
            
            e.target.value = value;
        });
    });
});
