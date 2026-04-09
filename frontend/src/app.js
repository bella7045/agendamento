/**
 * Cute Nails Studio - Frontend Application
 * Versão com API backend e banco de dados
 */

class CuteNailsApp {
    constructor() {
        this.currentSection = 'booking';
        this.clients = [];
        this.services = [];
        this.appointments = [];
        this.messages = [];
        
        this.init();
    }

    async init() {
        this.setupEventListeners();
        await this.loadInitialData();
        this.updateDateTimeInputs();
        this.showSection('booking');
        
        // Verificar autenticação
        await this.checkAuth();
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const section = e.target.dataset.tab;
                await this.showSection(section);
            });
        });

        // Forms
        this.setupForm('bookingForm', async (data) => await this.handleBooking(data));
        this.setupForm('clientLoginForm', async (data) => await this.handleClientLogin(data));
        this.setupForm('registerForm', async (data) => await this.handleRegistration(data));
        this.setupForm('chatForm', async (data) => await this.handleChatMessage(data));
        this.setupForm('adminLoginForm', async (data) => await this.handleAdminLogin(data));
        this.setupForm('adminChatForm', async (data) => await this.handleAdminChat(data));

        // Admin logout
        document.getElementById('adminLogout')?.addEventListener('click', async () => {
            await this.adminLogout();
        });

        // Client selectors
        document.getElementById('clientSelect')?.addEventListener('change', async (e) => {
            await this.loadChatMessages(e.target.value);
        });

        document.getElementById('adminClientSelect')?.addEventListener('change', async (e) => {
            await this.loadAdminMessages(e.target.value);
        });

        // Footer links
        document.querySelectorAll('.footer-link').forEach(link => {
            link.addEventListener('click', async (e) => {
                e.preventDefault();
                const targetId = link.getAttribute('href').substring(1);
                await this.showSection(targetId);
            });
        });
    }

    setupForm(formId, handler) {
        const form = document.getElementById(formId);
        if (form) {
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const formData = new FormData(form);
                const data = Object.fromEntries(formData);
                
                // Desabilitar botão durante processamento
                const submitBtn = form.querySelector('button[type="submit"]');
                const originalText = submitBtn.innerHTML;
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="btn-icon">⏳</span> Processando...';
                
                try {
                    await handler(data);
                } catch (error) {
                    this.showNotification(error.message, 'error');
                } finally {
                    // Reabilitar botão
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalText;
                }
            });
        }
    }

    async showSection(sectionName) {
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
                await this.loadAppointments();
                break;
            case 'chat':
                await this.loadChatClients();
                await this.loadChatMessages();
                break;
            case 'admin':
                await this.checkAdminAuth();
                break;
        }

        // Smooth scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Autenticação
    async checkAuth() {
        try {
            const response = await api.verifyToken();
            if (!response.success) {
                api.clearAuth();
            }
        } catch (error) {
            console.log('Token verification failed:', error.message);
        }
    }

    async handleClientLogin(data) {
        try {
            const response = await api.loginClient(data.phone);
            
            if (response.success) {
                this.showNotification('Login realizado com sucesso!', 'success');
                this.showSection('chat');
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    async handleAdminLogin(data) {
        try {
            const response = await api.loginAdmin(data.adminPassword);
            
            if (response.success) {
                this.showNotification('Acesso autorizado', 'success');
                this.showAdminPanel();
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    async adminLogout() {
        try {
            await api.logout();
            this.showAdminLogin();
            this.showNotification('Sessão encerrada', 'info');
        } catch (error) {
            console.error('Logout error:', error);
        }
    }

    // Carregamento de dados
    async loadInitialData() {
        try {
            // Carregar serviços
            const servicesResponse = await api.getServices();
            if (servicesResponse.success) {
                this.services = servicesResponse.data;
                this.populateServiceSelect();
            }

            // Carregar clientes (se admin)
            if (api.isAdmin()) {
                const clientsResponse = await api.getClients();
                if (clientsResponse.success) {
                    this.clients = clientsResponse.data;
                }
            }
        } catch (error) {
            console.error('Error loading initial data:', error);
            this.showNotification('Erro ao carregar dados iniciais', 'error');
        }
    }

    async loadAppointments() {
        try {
            const response = await api.getAppointments();
            
            if (response.success) {
                this.appointments = response.data;
                this.renderAppointments();
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            console.error('Error loading appointments:', error);
            this.showNotification('Erro ao carregar agendamentos', 'error');
        }
    }

    async loadChatClients() {
        try {
            const response = await api.getClients();
            
            if (response.success) {
                this.clients = response.data;
                this.populateClientSelects();
            }
        } catch (error) {
            console.error('Error loading chat clients:', error);
            this.showNotification('Erro ao carregar clientes', 'error');
        }
    }

    async loadChatMessages(clientId = null) {
        try {
            const select = document.getElementById('clientSelect');
            const selectedClientId = clientId || select?.value;
            
            if (!selectedClientId) {
                this.showChatWelcome();
                return;
            }

            const response = await api.getClientMessages(selectedClientId);
            
            if (response.success) {
                this.messages = response.data;
                this.renderChatMessages();
                
                // Marcar mensagens como lidas se for admin
                if (api.isAdmin()) {
                    await api.markClientMessagesAsRead(selectedClientId);
                }
            }
        } catch (error) {
            console.error('Error loading chat messages:', error);
            this.showNotification('Erro ao carregar mensagens', 'error');
        }
    }

    async loadAdminMessages(clientId = null) {
        try {
            const select = document.getElementById('adminClientSelect');
            const selectedClientId = clientId || select?.value;
            
            const filters = {};
            if (selectedClientId) {
                filters.client_id = selectedClientId;
            }

            const response = await api.getMessages(filters);
            
            if (response.success) {
                this.messages = response.data;
                this.renderAdminMessages();
            }
        } catch (error) {
            console.error('Error loading admin messages:', error);
            this.showNotification('Erro ao carregar mensagens', 'error');
        }
    }

    // Booking Management
    async handleBooking(data) {
        try {
            const appointmentData = {
                client_id: data.clientId || await this.getOrCreateClient(data.clientName, data.clientPhone),
                service_id: parseInt(data.service),
                appointment_date: data.date,
                appointment_time: data.time,
                notes: data.notes?.trim() || null
            };

            const response = await api.createAppointment(appointmentData);
            
            if (response.success) {
                this.showNotification('Agendamento realizado com sucesso!', 'success');
                document.getElementById('bookingForm').reset();
                this.showSection('appointments');
                
                // Enviar mensagem de sistema
                await this.sendSystemMessage(
                    `Agendamento confirmado para ${data.clientName} em ${this.formatDate(data.date)} às ${data.time}.`,
                    appointmentData.client_id
                );
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    async getOrCreateClient(name, phone) {
        // Tentar encontrar cliente existente
        try {
            const searchResponse = await api.searchClients(phone);
            if (searchResponse.success && searchResponse.data.length > 0) {
                return searchResponse.data[0].id;
            }
        } catch (error) {
            console.log('Client search failed, creating new one');
        }

        // Criar novo cliente
        const clientData = { name: name.trim(), phone: phone.trim() };
        const response = await api.createClient(clientData);
        
        if (response.success) {
            return response.data.id;
        } else {
            throw new Error(response.error);
        }
    }

    // Client Management
    async handleRegistration(data) {
        try {
            const clientData = {
                name: data.registerName.trim(),
                phone: data.registerPhone.trim()
            };

            const response = await api.createClient(clientData);
            
            if (response.success) {
                this.showNotification('Cadastro realizado com sucesso!', 'success');
                document.getElementById('registerForm').reset();
                
                // Fazer login automático
                await this.handleClientLogin({ phone: clientData.phone });
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    // Chat Management
    async handleChatMessage(data) {
        try {
            const select = document.getElementById('clientSelect');
            const clientId = select?.value;

            if (!clientId) {
                throw new Error('Selecione um cliente');
            }

            const messageData = {
                client_id: parseInt(clientId),
                message: data.messageInput.trim()
            };

            const response = await api.sendMessage(messageData);
            
            if (response.success) {
                document.getElementById('chatForm').reset();
                await this.loadChatMessages(clientId);
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    async handleAdminChat(data) {
        try {
            const select = document.getElementById('adminClientSelect');
            const clientId = select?.value;

            const messageData = {
                client_id: clientId ? parseInt(clientId) : null,
                message: data.adminMessageInput.trim()
            };

            const response = await api.sendMessage(messageData);
            
            if (response.success) {
                document.getElementById('adminChatForm').reset();
                await this.loadAdminMessages(clientId);
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            throw error;
        }
    }

    async sendSystemMessage(text, clientId = null) {
        try {
            const messageData = {
                message: text,
                client_id: clientId
            };

            await api.sendSystemMessage(messageData);
        } catch (error) {
            console.error('Error sending system message:', error);
        }
    }

    // Admin Management
    async checkAdminAuth() {
        if (api.isAdmin()) {
            this.showAdminPanel();
            await this.loadAdminClients();
            await this.loadAdminMessages();
        } else {
            this.showAdminLogin();
        }
    }

    showAdminPanel() {
        document.getElementById('adminLogin').classList.add('hidden');
        document.getElementById('adminPanel').classList.remove('hidden');
    }

    showAdminLogin() {
        document.getElementById('adminLogin').classList.remove('hidden');
        document.getElementById('adminPanel').classList.add('hidden');
    }

    async loadAdminClients() {
        try {
            const response = await api.getClients();
            
            if (response.success) {
                this.clients = response.data;
                this.populateAdminClientSelect();
            }
        } catch (error) {
            console.error('Error loading admin clients:', error);
        }
    }

    // Render Functions
    populateServiceSelect() {
        const select = document.getElementById('service');
        if (!select) return;

        select.innerHTML = '<option value="">-- Selecione um serviço --</option>';
        
        this.services.forEach(service => {
            const option = document.createElement('option');
            option.value = service.id;
            option.textContent = `${service.name} - R$ ${service.price.toFixed(2)}`;
            select.appendChild(option);
        });
    }

    populateClientSelects() {
        const clientSelect = document.getElementById('clientSelect');
        const adminSelect = document.getElementById('adminClientSelect');
        
        // Popular select do chat
        if (clientSelect) {
            clientSelect.innerHTML = '<option value="">-- Selecione um cliente --</option>';
            
            this.clients.forEach(client => {
                const option = document.createElement('option');
                option.value = client.id;
                option.textContent = client.name;
                clientSelect.appendChild(option);
            });

            if (this.clients.length === 0) {
                clientSelect.innerHTML = '<option value="">Nenhum cliente cadastrado</option>';
            }
        }

        // Popular select do admin
        if (adminSelect) {
            adminSelect.innerHTML = '<option value="">Todos os clientes</option>';
            
            this.clients.forEach(client => {
                const option = document.createElement('option');
                option.value = client.id;
                option.textContent = client.name;
                adminSelect.appendChild(option);
            });
        }
    }

    populateAdminClientSelect() {
        const select = document.getElementById('adminClientSelect');
        if (!select) return;

        select.innerHTML = '<option value="">Todos os clientes</option>';
        
        this.clients.forEach(client => {
            const option = document.createElement('option');
            option.value = client.id;
            option.textContent = client.name;
            select.appendChild(option);
        });
    }

    renderAppointments() {
        const tbody = document.getElementById('appointmentsBody');
        const emptyState = document.getElementById('noAppointments');

        if (!tbody) return;

        if (this.appointments.length === 0) {
            tbody.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        tbody.innerHTML = this.appointments.map(apt => this.renderAppointment(apt)).join('');
    }

    renderAppointment(appointment) {
        return `
            <tr>
                <td>${this.escapeHtml(appointment.client_name)}</td>
                <td>${this.escapeHtml(appointment.client_phone)}</td>
                <td>${this.escapeHtml(appointment.service_name)}</td>
                <td>${this.formatDate(appointment.appointment_date)}</td>
                <td>${appointment.appointment_time}</td>
                <td>${this.escapeHtml(appointment.notes || '-')}</td>
                <td>
                    <button class="btn btn-small btn-danger" onclick="app.cancelAppointment(${appointment.id})">
                        <span class="btn-icon">🗑️</span>
                        Cancelar
                    </button>
                </td>
            </tr>
        `;
    }

    renderChatMessages() {
        const container = document.getElementById('chatMessages');
        if (!container) return;

        if (this.messages.length === 0) {
            container.innerHTML = `
                <div class="chat-empty">
                    <span class="empty-icon">📭</span>
                    <p>Nenhuma mensagem ainda. Inicie a conversa!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.messages.map(msg => this.renderMessage(msg)).join('');
        container.scrollTop = container.scrollHeight;
    }

    renderMessage(message) {
        const isClient = message.sender === 'client';
        const isSystem = message.sender === 'system';
        const senderName = isSystem ? 'Sistema' : (isClient ? 'Você' : 'Atendimento');
        const time = this.formatTime(message.created_at);

        return `
            <div class="message ${isSystem ? 'message-system' : (isClient ? 'message-sent' : 'message-received')}">
                <div class="message-content">${this.escapeHtml(message.message)}</div>
                <div class="message-meta">${senderName} • ${time}</div>
            </div>
        `;
    }

    renderAdminMessages() {
        const container = document.getElementById('adminMessages');
        if (!container) return;

        if (this.messages.length === 0) {
            container.innerHTML = `
                <div class="chat-empty">
                    <span class="empty-icon">📭</span>
                    <p>Nenhuma mensagem encontrada</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.messages.map(msg => this.renderMessage(msg)).join('');
        container.scrollTop = container.scrollHeight;
    }

    showChatWelcome() {
        const container = document.getElementById('chatMessages');
        if (container) {
            container.innerHTML = `
                <div class="chat-welcome">
                    <span class="welcome-icon">💬</span>
                    <h3>Bem-vinda ao Chat!</h3>
                    <p>Selecione um cliente para começar a conversar</p>
                </div>
            `;
        }
    }

    // Actions
    async cancelAppointment(id) {
        if (!confirm('Tem certeza que deseja cancelar este agendamento?')) {
            return;
        }

        try {
            const response = await api.cancelAppointment(id);
            
            if (response.success) {
                this.showNotification('Agendamento cancelado', 'info');
                await this.loadAppointments();
            } else {
                throw new Error(response.error);
            }
        } catch (error) {
            this.showNotification(error.message, 'error');
        }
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
