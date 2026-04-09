/**
 * Cute Nails Studio - API Client
 * Cliente HTTP para comunicação com a API backend
 */

class ApiClient {
    constructor(baseUrl = 'http://localhost:3001/api') {
        this.baseUrl = baseUrl;
        this.token = localStorage.getItem('authToken');
        this.user = JSON.parse(localStorage.getItem('user') || 'null');
    }

    // Método genérico para requisições HTTP
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        // Adicionar token de autenticação se existir
        if (this.token) {
            config.headers.Authorization = `Bearer ${this.token}`;
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            // Se token expirou, remover do localStorage
            if (response.status === 401 && data.error?.includes('expirado')) {
                this.logout();
                throw new Error('Sessão expirada. Faça login novamente.');
            }

            if (!response.ok) {
                throw new Error(data.error || `HTTP ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Métodos HTTP
    async get(endpoint, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const url = queryString ? `${endpoint}?${queryString}` : endpoint;
        return this.request(url);
    }

    async post(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async put(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    // Autenticação
    async loginAdmin(password) {
        const response = await this.post('/auth/login', { password });
        
        if (response.success) {
            this.setAuth(response.data.token, response.data);
        }
        
        return response;
    }

    async loginClient(phone) {
        const response = await this.post('/auth/client-login', { phone });
        
        if (response.success) {
            this.setAuth(response.data.token, response.data);
        }
        
        return response;
    }

    async verifyToken() {
        if (!this.token) return { success: false, error: 'No token' };
        
        try {
            return await this.get('/auth/verify');
        } catch (error) {
            this.logout();
            throw error;
        }
    }

    async refreshToken() {
        if (!this.token) return { success: false, error: 'No token' };
        
        const response = await this.post('/auth/refresh');
        
        if (response.success) {
            this.setAuth(response.data.token, this.user);
        }
        
        return response;
    }

    async logout() {
        if (this.token) {
            try {
                await this.post('/auth/logout');
            } catch (error) {
                console.error('Logout error:', error);
            }
        }
        
        this.clearAuth();
    }

    setAuth(token, userData) {
        this.token = token;
        this.user = userData;
        
        localStorage.setItem('authToken', token);
        localStorage.setItem('user', JSON.stringify(userData));
    }

    clearAuth() {
        this.token = null;
        this.user = null;
        
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
    }

    // Clientes
    async getClients() {
        return this.get('/clients');
    }

    async getClient(id) {
        return this.get(`/clients/${id}`);
    }

    async createClient(clientData) {
        return this.post('/clients', clientData);
    }

    async updateClient(id, clientData) {
        return this.put(`/clients/${id}`, clientData);
    }

    async deleteClient(id) {
        return this.delete(`/clients/${id}`);
    }

    async searchClients(term) {
        return this.get(`/clients/search/${term}`);
    }

    // Serviços
    async getServices(includeInactive = false) {
        return this.get('/services', { include_inactive });
    }

    async getService(id) {
        return this.get(`/services/${id}`);
    }

    async createService(serviceData) {
        return this.post('/services', serviceData);
    }

    async updateService(id, serviceData) {
        return this.put(`/services/${id}`, serviceData);
    }

    async deleteService(id) {
        return this.delete(`/services/${id}`);
    }

    async getPopularServices() {
        return this.get('/services/popular');
    }

    // Agendamentos
    async getAppointments(filters = {}) {
        return this.get('/appointments', filters);
    }

    async getAppointment(id) {
        return this.get(`/appointments/${id}`);
    }

    async createAppointment(appointmentData) {
        return this.post('/appointments', appointmentData);
    }

    async updateAppointment(id, appointmentData) {
        return this.put(`/appointments/${id}`, appointmentData);
    }

    async cancelAppointment(id) {
        return this.put(`/appointments/${id}`, { status: 'cancelled' });
    }

    async deleteAppointment(id) {
        return this.delete(`/appointments/${id}`);
    }

    async checkAvailability(date, time) {
        return this.get(`/appointments/available/${date}/${time}`);
    }

    // Chat
    async getMessages(filters = {}) {
        return this.get('/chat', filters);
    }

    async getClientMessages(clientId, filters = {}) {
        return this.get(`/chat/client/${clientId}`, filters);
    }

    async sendMessage(messageData) {
        return this.post('/chat', messageData);
    }

    async sendSystemMessage(messageData) {
        return this.post('/chat/system', messageData);
    }

    async markMessageAsRead(messageId) {
        return this.put(`/chat/${messageId}/read`);
    }

    async markClientMessagesAsRead(clientId) {
        return this.put(`/chat/client/${clientId}/read-all`);
    }

    async deleteMessage(messageId) {
        return this.delete(`/chat/${messageId}`);
    }

    async getUnreadCount(clientId = null) {
        return this.get('/chat/unread/count', clientId ? { client_id: clientId } : {});
    }

    // Configurações
    async getSettings() {
        return this.get('/auth/settings');
    }

    // Health Check
    async healthCheck() {
        return this.get('/health');
    }

    // Utilitários
    isAuthenticated() {
        return !!this.token && !!this.user;
    }

    isAdmin() {
        return this.user?.role === 'admin';
    }

    isClient() {
        return this.user?.role === 'client';
    }

    getCurrentUser() {
        return this.user;
    }

    getCurrentClientId() {
        return this.user?.clientId;
    }
}

// Criar instância global
const api = new ApiClient();

// Exportar para uso global
window.api = api;
