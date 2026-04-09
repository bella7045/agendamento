-- Cute Nails Studio - Database Schema
-- Sistema Profissional de Agendamento

-- Criar banco de dados
CREATE DATABASE IF NOT EXISTS cute_nails_studio;
USE cute_nails_studio;

-- Tabela de Clientes
CREATE TABLE IF NOT EXISTS clients (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_phone (phone),
    INDEX idx_name (name)
);

-- Tabela de Serviços
CREATE TABLE IF NOT EXISTS services (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    duration_minutes INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_active (is_active)
);

-- Inserir serviços padrão
INSERT INTO services (name, description, duration_minutes, price) VALUES
('Manicure', 'Manicure tradicional com esmaltação', 60, 50.00),
('Pedicure', 'Pedicure completa', 60, 60.00),
('Alongamento em Gel', 'Alongamento de unhas em gel', 120, 120.00),
('Unhas em Gel + Decoração', 'Alongamento com decoração personalizada', 150, 150.00);

-- Tabela de Agendamentos
CREATE TABLE IF NOT EXISTS appointments (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT NOT NULL,
    service_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    status ENUM('scheduled', 'completed', 'cancelled', 'no_show') DEFAULT 'scheduled',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    FOREIGN KEY (service_id) REFERENCES services(id),
    INDEX idx_date_time (appointment_date, appointment_time),
    INDEX idx_client (client_id),
    INDEX idx_status (status)
);

-- Tabela de Mensagens de Chat
CREATE TABLE IF NOT EXISTS chat_messages (
    id INT PRIMARY KEY AUTO_INCREMENT,
    client_id INT,
    appointment_id INT,
    sender ENUM('client', 'admin', 'system') NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
    INDEX idx_client_id (client_id),
    INDEX idx_appointment_id (appointment_id),
    INDEX idx_created_at (created_at),
    INDEX idx_is_read (is_read)
);

-- Tabela de Configurações do Sistema
CREATE TABLE IF NOT EXISTS system_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Inserir configurações padrão
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('business_hours', '08:00-20:00', 'Horário de funcionamento'),
('working_days', '1,2,3,4,5,6', 'Dias de funcionamento (1=Segunda, 7=Domingo)'),
('admin_password', '$2b$10$YourHashedPasswordHere', 'Senha do administrador'),
('company_name', 'Cute Nails Studio', 'Nome da empresa'),
('company_phone', '(00) 90000-0000', 'Telefone da empresa'),
('company_address', 'Sua Cidade, Estado', 'Endereço da empresa');

-- Tabela de Logs do Sistema
CREATE TABLE IF NOT EXISTS system_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    level ENUM('info', 'warning', 'error', 'debug') NOT NULL,
    message TEXT NOT NULL,
    context JSON,
    user_id INT,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_level (level),
    INDEX idx_created_at (created_at)
);

-- View para agendamentos com informações completas
CREATE VIEW IF NOT EXISTS appointment_details AS
SELECT 
    a.id,
    a.appointment_date,
    a.appointment_time,
    a.status,
    a.notes,
    a.created_at,
    c.name as client_name,
    c.phone as client_phone,
    c.email as client_email,
    s.name as service_name,
    s.description as service_description,
    s.duration_minutes,
    s.price as service_price
FROM appointments a
JOIN clients c ON a.client_id = c.id
JOIN services s ON a.service_id = s.id;

-- View para mensagens com informações do cliente
CREATE VIEW IF NOT EXISTS chat_details AS
SELECT 
    cm.id,
    cm.sender,
    cm.message,
    cm.is_read,
    cm.created_at,
    c.name as client_name,
    c.phone as client_phone
FROM chat_messages cm
LEFT JOIN clients c ON cm.client_id = c.id
ORDER BY cm.created_at DESC;
