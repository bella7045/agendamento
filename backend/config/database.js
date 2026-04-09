/**
 * Cute Nails Studio - Database Configuration
 * Configuração do MySQL com pool de conexões
 */

const mysql = require('mysql2/promise');

const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'cute_nails_studio',
    charset: 'utf8mb4',
    connectionLimit: 10,
    acquireTimeout: 60000,
    timeout: 60000,
    reconnect: true,
    multipleStatements: false
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Test connection
pool.getConnection()
    .then(connection => {
        console.log('✅ Database connected successfully');
        connection.release();
    })
    .catch(error => {
        console.error('❌ Database connection failed:', error.message);
        process.exit(1);
    });

// Helper functions
const db = {
    async query(sql, params = []) {
        try {
            const [rows] = await pool.execute(sql, params);
            return rows;
        } catch (error) {
            console.error('Database query error:', error);
            throw error;
        }
    },

    async transaction(callback) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const result = await callback(connection);
            await connection.commit();
            return result;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async insert(table, data) {
        const fields = Object.keys(data).join(', ');
        const placeholders = Object.keys(data).map(() => '?').join(', ');
        const values = Object.values(data);
        
        const sql = `INSERT INTO ${table} (${fields}) VALUES (${placeholders})`;
        const [result] = await pool.execute(sql, values);
        return result.insertId;
    },

    async update(table, data, where) {
        const fields = Object.keys(data).map(key => `${key} = ?`).join(', ');
        const values = [...Object.values(data), ...Object.values(where)];
        const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
        
        const sql = `UPDATE ${table} SET ${fields} WHERE ${whereClause}`;
        const [result] = await pool.execute(sql, values);
        return result.affectedRows;
    },

    async delete(table, where) {
        const whereClause = Object.keys(where).map(key => `${key} = ?`).join(' AND ');
        const values = Object.values(where);
        
        const sql = `DELETE FROM ${table} WHERE ${whereClause}`;
        const [result] = await pool.execute(sql, values);
        return result.affectedRows;
    },

    async findById(table, id) {
        const sql = `SELECT * FROM ${table} WHERE id = ?`;
        const [rows] = await pool.execute(sql, [id]);
        return rows[0] || null;
    },

    async findAll(table, conditions = {}) {
        let sql = `SELECT * FROM ${table}`;
        const values = [];
        
        if (Object.keys(conditions).length > 0) {
            const whereClause = Object.keys(conditions).map(key => `${key} = ?`).join(' AND ');
            sql += ` WHERE ${whereClause}`;
            values.push(...Object.values(conditions));
        }
        
        const [rows] = await pool.execute(sql, values);
        return rows;
    },

    // Close all connections
    async close() {
        await pool.end();
    }
};

module.exports = db;
