# Cute Nails Studio - Sistema Profissional de Agendamento

Sistema completo de agendamento de unhas com backend API, banco de dados MySQL e frontend moderno.

## 📁 Estrutura do Projeto

```
cute-nails-studio/
├── backend/                 # API Node.js + Express
│   ├── src/
│   │   ├── server.js      # Servidor principal
│   │   └── api.js        # Configurações da API
│   ├── routes/             # Rotas da API
│   │   ├── appointments.js # Gerenciamento de agendamentos
│   │   ├── auth.js       # Autenticação
│   │   ├── chat.js       # Chat em tempo real
│   │   ├── clients.js    # Gestão de clientes
│   │   └── services.js   # Catálogo de serviços
│   ├── middleware/         # Middlewares
│   │   ├── errorHandler.js # Tratamento de erros
│   │   └── logger.js     # Logging de requisições
│   ├── config/
│   │   └── database.js   # Configuração do MySQL
│   ├── package.json
│   └── .env.example      # Variáveis de ambiente
├── database/              # Banco de dados
│   └── schema.sql      # Estrutura completa do banco
├── frontend/              # Aplicação web
│   ├── src/
│   │   ├── api.js        # Cliente HTTP da API
│   │   └── app.js        # Lógica do frontend
│   ├── assets/            # Assets estáticos
│   └── index.html       # Página principal
├── styles.css            # Estilos compartilhados
└── README.md            # Este arquivo
```

## 🚀 Funcionalidades

### 📅 Agendamentos
- Agendamento online com data e hora
- Verificação de disponibilidade em tempo real
- Controle de conflitos de horário
- Status dos agendamentos (agendado, concluído, cancelado)
- Histórico completo

### 👥 Gestão de Clientes
- Cadastro de clientes
- Busca por nome ou telefone
- Validação de dados
- Histórico de agendamentos por cliente

### 💅 Catálogo de Serviços
- Manicure, Pedicure, Alongamento em Gel
- Preços e durações configuráveis
- Serviços populares
- Ativação/desativação de serviços

### 💬 Chat de Atendimento
- Comunicação em tempo real
- Mensagens entre cliente e admin
- Sistema de notificações
- Histórico de conversas
- Mensagens de sistema automáticas

### 🔐 Autenticação e Segurança
- Login de administrador com JWT
- Login de clientes por telefone
- Rate limiting
- Validação de dados
- Logs de auditoria

### 📊 Painel Administrativo
- Gestão completa de agendamentos
- Atendimento via chat
- Relatórios e estatísticas
- Configurações do sistema

## 🛠️ Tecnologias

### Backend
- **Node.js** - Runtime JavaScript
- **Express.js** - Framework web
- **MySQL** - Banco de dados relacional
- **JWT** - Autenticação
- **bcrypt** - Hash de senhas
- **express-validator** - Validação
- **morgan** - Logging
- **helmet** - Segurança

### Frontend
- **JavaScript ES6+** - Lógica moderna
- **Fetch API** - Requisições HTTP
- **CSS3** - Estilos responsivos
- **HTML5** - Estrutura semântica
- **LocalStorage** - Cache local

### Banco de Dados
- **MySQL 8.0+** - SGBD relacional
- **Views otimizadas** - Consultas eficientes
- **Índices** - Performance
- **Triggers** - Automação

## 📋 Instalação

### Pré-requisitos
- Node.js 16+
- MySQL 8.0+
- npm ou yarn

### 1. Clonar o repositório
```bash
git clone https://github.com/bella7045/agendamento.git
cd agendamento
```

### 2. Configurar Banco de Dados
```bash
# Criar banco e tabelas
mysql -u root -p < database/schema.sql
```

### 3. Configurar Backend
```bash
cd backend
npm install

# Copiar arquivo de ambiente
cp .env.example .env

# Editar configurações
nano .env
```

### 4. Iniciar Backend
```bash
# Desenvolvimento
npm run dev

# Produção
npm start
```

### 5. Configurar Frontend
```bash
cd frontend

# O frontend pode ser servido por qualquer servidor web
# Ou usar o servidor Express do backend
```

## 🔧 Variáveis de Ambiente

```env
# Servidor
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# Banco de Dados
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=cute_nails_studio

# JWT
JWT_SECRET=your-super-secret-key
JWT_EXPIRES=24h
```

## 📚 Documentação da API

### Autenticação
```http
POST /api/auth/login          # Login admin
POST /api/auth/client-login   # Login cliente
GET  /api/auth/verify        # Verificar token
POST /api/auth/logout         # Logout
```

### Clientes
```http
GET    /api/clients           # Listar clientes
POST   /api/clients           # Criar cliente
GET    /api/clients/:id       # Buscar cliente
PUT    /api/clients/:id       # Atualizar cliente
DELETE /api/clients/:id       # Remover cliente
GET    /api/clients/search/:term # Buscar clientes
```

### Agendamentos
```http
GET    /api/appointments               # Listar agendamentos
POST   /api/appointments               # Criar agendamento
GET    /api/appointments/:id           # Buscar agendamento
PUT    /api/appointments/:id           # Atualizar agendamento
DELETE /api/appointments/:id           # Cancelar agendamento
GET    /api/appointments/available/:date/:time # Verificar disponibilidade
```

### Serviços
```http
GET    /api/services          # Listar serviços
POST   /api/services          # Criar serviço
GET    /api/services/:id      # Buscar serviço
PUT    /api/services/:id      # Atualizar serviço
DELETE /api/services/:id      # Remover serviço
GET    /api/services/popular  # Serviços populares
```

### Chat
```http
GET    /api/chat                     # Listar mensagens
POST   /api/chat                     # Enviar mensagem
GET    /api/chat/client/:id          # Mensagens de cliente
POST   /api/chat/system             # Mensagem de sistema
PUT    /api/chat/:id/read            # Marcar como lida
DELETE /api/chat/:id                 # Remover mensagem
```

## 🎨 Estilos e Design

### CSS Variables
- Cores personalizáveis via `:root`
- Design responsivo
- Animações suaves
- Tema profissional rosa/coral

### Componentes
- Cards com sombras
- Botões com hover effects
- Formulários validados
- Tabelas responsivas

## 🔒 Segurança

### Backend
- Rate limiting por IP
- Validação de entrada
- SQL injection prevention
- XSS protection
- CORS configurado
- Helmet.js headers

### Frontend
- Sanitização de HTML
- Validação client-side
- Token JWT seguro
- HTTPS obrigatório em produção

## 📱 Deploy

### Produção
1. Configurar variáveis de ambiente
2. Build do frontend (se necessário)
3. Configurar HTTPS
4. Configurar banco de dados
5. Iniciar com PM2 ou similar

### Docker (Opcional)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3001
CMD ["npm", "start"]
```

## 🧪 Testes

```bash
# Backend tests
cd backend
npm test

# Testes de API
npm run test:api

# Testes de integração
npm run test:integration
```

## 📈 Monitoramento

### Logs
- Logs de requisições no banco
- Logs de erros centralizados
- Níveis: info, warning, error, debug

### Performance
- Tempo de resposta das APIs
- Queries otimizadas
- Índices adequados

## 🤝 Contribuição

1. Fork do projeto
2. Branch feature/nova-funcionalidade
3. Commit com mensagens claras
4. Pull request para main

## 📄 Licença

MIT License - Ver arquivo LICENSE

## 👥 Suporte

- 📧 Email: contato@cutenails.studio
- 💬 WhatsApp: (00) 90000-0000
- 🌐 Website: https://cutenails.studio

---

**Cute Nails Studio** - Profissionalismo e cuidado em cada detalhe 💅
