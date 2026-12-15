const { Sequelize } = require('sequelize');
const fs = require('fs');
require('dotenv').config(); 

const dbPassword = process.env.DB_PASSWORD_FILE
  ? fs.readFileSync(process.env.DB_PASSWORD_FILE, 'utf8').trim()
  : process.env.DB_PASSWORD;

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  dbPassword,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    dialect: 'mysql',
    logging: false,
    // Falha rápido em vez de pendurar a requisição se o banco sumir (queda de nó).
    dialectOptions: { connectTimeout: 5000 },
    pool: { max: 10, min: 0, acquire: 10000, idle: 10000, evict: 5000 },
  }
);

module.exports = sequelize;
