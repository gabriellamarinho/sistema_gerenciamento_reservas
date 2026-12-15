const express = require('express');
const fs = require('fs');
require('dotenv').config();
if (process.env.JWTSECRET_FILE) {
  process.env.JWTSECRET = fs.readFileSync(process.env.JWTSECRET_FILE, 'utf8').trim();
}
const cors = require('cors');

const sequelize = require('./config/database');
const Usuario = require('./models/usuarioModel');
const usuarioRouter = require('./routers/usuarioRouter')

module.exports = {Usuario};

const app = express();

const allowedOrigins = process.env.FRONTEND_URLS
  ? process.env.FRONTEND_URLS.split(',').map(url => url.trim())
  : [];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));


app.use(express.json());
app.use(usuarioRouter)

// Healthcheck usado pelo balanceador de carga
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

async function criarUsuarioPadrao() {
  try {
    const bcrypt = require('bcryptjs');
    const senhaHash = await bcrypt.hash('admin123', 10);

    // findOrCreate evita erro quando mais de uma réplica sobe ao mesmo tempo.
    const [, criado] = await Usuario.findOrCreate({
      where: { email: 'admin@admin.com' },
      defaults: {
        nome: 'Administrador',
        senha: senhaHash,
        role: 'admin'
      }
    });

    console.log(criado ? 'Usuário admin padrão criado com sucesso!' : 'Usuário admin já existe.');
  } catch (err) {
    // Outra réplica pode ter criado o admin no mesmo instante: não derruba o serviço.
    console.warn('Não foi possível garantir o admin padrão agora:', err.message);
  }
}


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
        // Com várias réplicas subindo juntas, outra já pode ter criado as tabelas.
        console.warn('sync ignorado:', syncErr.message);
      }

      // Criação do usuário padrão
      await criarUsuarioPadrao();

      app.listen(3000, () => {
        console.log('Usuarios service rodando na porta 3000');
      });
    } catch (err) {
      console.log('Banco não disponível, tentando novamente em 5 segundos...');
      await new Promise(res => setTimeout(res, 5000));
    }
  }
}

connectWithRetry();
