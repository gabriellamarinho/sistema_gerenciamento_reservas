const express = require('express');
const fs = require('fs');
require('dotenv').config(); 
if (process.env.JWTSECRET_FILE) {
  process.env.JWTSECRET = fs.readFileSync(process.env.JWTSECRET_FILE, 'utf8').trim();
}
const cors = require('cors');

const sequelize = require('./config/database');
const Reserva = require('./models/reservaModel');
const reservaRouter = require('./routers/reservaRouter')

module.exports = {Reserva};
const { connectRabbitMQ } = require('./utils/rabbitmq');

const app = express();


const allowedOrigins = process.env.FRONTEND_URLS
  ? process.env.FRONTEND_URLS.split(',').map(url => url.trim())
  : [];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));



app.use(express.json());
connectRabbitMQ();
app.use(reservaRouter)

// Healthcheck usado pelo balanceador de carga
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

// Função para tentar conectar repetidamente
async function connectWithRetry() {
  let connected = false;
  while (!connected) {
    try {
      await sequelize.authenticate();
      console.log('Conectado ao banco com sucesso!');
      connected = true;
      try {
        // alter: adiciona as novas colunas de pagamento em bancos já existentes.
        await sequelize.sync({ alter: true });
      } catch (syncErr) {
        // Com várias réplicas subindo juntas, outra pode já ter aplicado a alteração.
        console.warn('sync ignorado:', syncErr.message);
      }
      app.listen(3000, () => {
        console.log('Reservas service rodando na porta 3000');
      });
    } catch (err) {
      console.log('Banco não disponível, tentando novamente em 5 segundos...');
      await new Promise(res => setTimeout(res, 5000));
    }
  }
}

connectWithRetry();
