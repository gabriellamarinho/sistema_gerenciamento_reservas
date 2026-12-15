const express = require('express');
const fs = require('fs');
require('dotenv').config(); 
if (process.env.JWTSECRET_FILE) {
  process.env.JWTSECRET = fs.readFileSync(process.env.JWTSECRET_FILE, 'utf8').trim();
}
const cors = require('cors');

const sequelize = require('./config/database');
const Quarto = require('./models/quartoModel');
const quartoRouter = require('./routers/quartoRouter')
const consumirEventos = require('./consumer/quartoConsumer');

module.exports = { Quarto };

const app = express();

const allowedOrigins = process.env.FRONTEND_URLS
  ? process.env.FRONTEND_URLS.split(',').map(url => url.trim())
  : [];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));

app.use(express.json());

app.use(quartoRouter);

// Healthcheck usado pelo balanceador de carga
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

async function connectWithRetry() {
  let connected = false;
  while (!connected) {
    try {
      await sequelize.authenticate();
      console.log('Conectado ao banco com sucesso!');
      connected = true;
      try {
        await sequelize.sync();
      } catch (syncErr) {
        console.warn('sync ignorado:', syncErr.message);
      }
      app.listen(3000, () => {
        console.log('Quartos service rodando na porta 3000');
      });
      consumirEventos();
    } catch (err) {
      console.log('Banco não disponível, tentando novamente em 5 segundos...');
      await new Promise(res => setTimeout(res, 5000));
    }
  }
}

connectWithRetry();
