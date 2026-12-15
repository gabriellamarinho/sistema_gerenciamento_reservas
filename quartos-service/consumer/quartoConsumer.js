const amqp = require('amqplib');
const fs = require('fs');
const Quarto = require('../models/quartoModel');

const rabbitPassword = process.env.RABBITMQ_PASSWORD_FILE
    ? fs.readFileSync(process.env.RABBITMQ_PASSWORD_FILE, 'utf8').trim()
    : process.env.RABBITMQ_PASSWORD;
const RABBITMQ_URL = process.env.RABBITMQ_URL || (
    rabbitPassword
        ? `amqp://${encodeURIComponent(process.env.RABBITMQ_USER || 'admin')}:${encodeURIComponent(rabbitPassword)}@${process.env.RABBIT_HOST || 'rabbit-1'}:5672`
        : `amqp://${process.env.RABBIT_HOST || 'rabbit-1'}:5672`
);
// O heartbeat do amqplib só vale se vier na URL (a opção { heartbeat } do
// connect é ignorada). Com 5 s, uma conexão com um nó que caiu é detectada
// em ~10 s; sem isso o padrão do servidor (60 s) fazia levar mais de 1 min.
const AMQP_URL = RABBITMQ_URL.includes('heartbeat=')
    ? RABBITMQ_URL
    : `${RABBITMQ_URL}${RABBITMQ_URL.includes('?') ? '&' : '?'}heartbeat=5`;
const QUEUE_NAME = 'atualizar_status_quarto_quorum';
// "quorum" na configuração distribuída do Swarm; "classic" no docker-compose.
const QUEUE_TYPE = process.env.RABBITMQ_QUEUE_TYPE || 'classic';
const RETRY_DELAY_MS = 5000;
const EXPECTED_RABBIT_NODES = Number(
    process.env.RABBITMQ_EXPECTED_NODES || (QUEUE_TYPE === 'quorum' ? 3 : 1)
);

function opcoesFila() {
    return QUEUE_TYPE === 'classic'
        ? { durable: true }
        : { durable: true, arguments: { 'x-queue-type': QUEUE_TYPE } };
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Maioria do cluster (2 de 3): o mínimo para a fila quorum funcionar.
const MAIORIA_RABBIT = Math.floor(EXPECTED_RABBIT_NODES / 2) + 1;
const ESPERA_CLUSTER_MS = 120000;
let jaConectou = false;

// Na PRIMEIRA conexão espera os 3 nós (a fila quorum nasce com 3 réplicas).
// Nas reconexões basta a maioria: com uma máquina desligada sobram 2 nós e o
// consumidor precisa voltar a processar mesmo assim.
async function aguardarClusterRabbitMQ() {
    const amqpUrl = new URL(RABBITMQ_URL);
    const auth = Buffer.from(
        `${decodeURIComponent(amqpUrl.username)}:${decodeURIComponent(amqpUrl.password)}`
    ).toString('base64');
    const managementUrl = new URL(`http://${amqpUrl.hostname}:15672/api/nodes`);
    const minimo = jaConectou ? MAIORIA_RABBIT : EXPECTED_RABBIT_NODES;
    const limite = Date.now() + ESPERA_CLUSTER_MS;

    while (Date.now() < limite) {
        try {
            const response = await fetch(managementUrl, {
                headers: { Authorization: `Basic ${auth}` },
                signal: AbortSignal.timeout(3000),
            });
            if (response.ok) {
                const nodes = await response.json();
                const running = nodes.filter((node) => node.running).length;
                if (running >= minimo) return;
                // Passada metade da espera, a maioria já basta.
                if (running >= MAIORIA_RABBIT && Date.now() > limite - ESPERA_CLUSTER_MS / 2) return;
            }
        } catch (error) {
            console.warn(`Aguardando cluster RabbitMQ (${error.message})`);
        }
        await esperar(RETRY_DELAY_MS);
    }
    console.warn('Cluster RabbitMQ incompleto após a espera; tentando conectar mesmo assim');
}

// Conecta, consome e, se a conexão cair (ex.: o nó do RabbitMQ saiu do ar),
// volta a tentar até conseguir de novo.
async function consumirEventos() {
    while (true) {
        try {
            // Só na primeira conexão: nas reconexões o data-router já manda para
            // um nó vivo, e esperar aqui atrasaria a volta durante uma falha.
            if (!jaConectou) await aguardarClusterRabbitMQ();
            const connection = await amqp.connect(AMQP_URL);
            const fechada = new Promise((resolve) => connection.on('close', resolve));
            connection.on('error', (err) => console.error('❌ Erro na conexão com o RabbitMQ:', err.message));

            const channel = await connection.createChannel();
            channel.on('error', (err) => console.error('❌ Erro no canal do RabbitMQ:', err.message));
            await channel.assertQueue(QUEUE_NAME, opcoesFila());
            await channel.prefetch(10);
            jaConectou = true;

            console.log(`Conectado ao RabbitMQ e aguardando mensagens (${QUEUE_TYPE})...`);

            await channel.consume(QUEUE_NAME, async (msg) => {
                if (msg === null) return;
                try {
                    const { numero_quarto, disponivel } = JSON.parse(msg.content.toString());
                    const quarto = await Quarto.findByPk(numero_quarto);
                    if (quarto) {
                        quarto.disponivel = disponivel;
                        await quarto.save();
                        console.log(`✅ Quarto ${numero_quarto} atualizado para disponível: ${disponivel}`);
                    } else {
                        console.warn(`⚠️ Quarto ${numero_quarto} não encontrado`);
                    }
                } catch (err) {
                    console.error('❌ Erro ao atualizar quarto:', err.message);
                }
                try { channel.ack(msg); } catch { /* canal já fechado: a mensagem volta para a fila */ }
            });

            await fechada;
            console.warn('⚠️ Conexão com o RabbitMQ encerrada, reconectando...');
        } catch (error) {
            console.error(`❌ Falha ao conectar no RabbitMQ: ${error.message}`);
        }
        console.log(`🔁 Retentando em ${RETRY_DELAY_MS / 1000} segundos...`);
        await esperar(RETRY_DELAY_MS);
    }
}

module.exports = consumirEventos;
