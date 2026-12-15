const amqp = require('amqplib');
const fs = require('fs');

const rabbitPassword = process.env.RABBITMQ_PASSWORD_FILE
    ? fs.readFileSync(process.env.RABBITMQ_PASSWORD_FILE, 'utf8').trim()
    : process.env.RABBITMQ_PASSWORD;
const RABBITMQ_URL = process.env.RABBITMQ_URL || (
    rabbitPassword
        ? `amqp://${encodeURIComponent(process.env.RABBITMQ_USER || 'admin')}:${encodeURIComponent(rabbitPassword)}@${process.env.RABBIT_HOST || 'rabbit-1'}:5672`
        : `amqp://${process.env.RABBIT_HOST || 'rabbit-1'}:5672`
);
const QUEUE_NAME = 'atualizar_status_quarto_quorum';
// "quorum" no Swarm: a fila é replicada entre os 3 nós do RabbitMQ e
// sobrevive à queda de um deles. "classic" (padrão) no docker-compose.
const QUEUE_TYPE = process.env.RABBITMQ_QUEUE_TYPE || 'classic';
const RETRY_DELAY_MS = 5000;
const EXPECTED_RABBIT_NODES = Number(
    process.env.RABBITMQ_EXPECTED_NODES || (QUEUE_TYPE === 'quorum' ? 3 : 1)
);

let channel = null;
let conectando = null;

function opcoesFila() {
    return QUEUE_TYPE === 'classic'
        ? { durable: true }
        : { durable: true, arguments: { 'x-queue-type': QUEUE_TYPE } };
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Maioria do cluster (2 de 3): o mínimo para a fila quorum funcionar.
const MAIORIA_RABBIT = Math.floor(EXPECTED_RABBIT_NODES / 2) + 1;
// Limites de espera: a requisição nunca fica presa esperando o broker.
const ESPERA_CLUSTER_MS = 120000;
const TIMEOUT_PUBLICACAO_MS = 5000;
let jaConectou = false;

function comTimeout(promessa, ms, mensagem) {
    let timer;
    return Promise.race([
        promessa,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(mensagem)), ms); }),
    ]).finally(() => clearTimeout(timer));
}

// Na PRIMEIRA conexão espera os 3 nós (a fila quorum nasce com 3 réplicas).
// Nas reconexões basta a maioria: com uma máquina desligada sobram 2 nós e o
// serviço precisa voltar a publicar mesmo assim.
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
                // Passado o início, a maioria já basta.
                if (running >= MAIORIA_RABBIT && Date.now() > limite - ESPERA_CLUSTER_MS / 2) return;
            }
        } catch (error) {
            console.warn(`[RabbitMQ] Aguardando cluster (${error.message})`);
        }
        await esperar(RETRY_DELAY_MS);
    }
    console.warn('[RabbitMQ] Cluster incompleto após a espera; tentando conectar mesmo assim');
}

function agendarReconexao() {
    channel = null;
    setTimeout(() => { connectRabbitMQ(); }, RETRY_DELAY_MS);
}

// Conecta (uma tentativa por vez) e reconecta sozinho quando a conexão cai,
// por exemplo quando o nó do RabbitMQ some junto com uma máquina do cluster.
async function connectRabbitMQ() {
    if (channel) return channel;
    if (conectando) return conectando;

    conectando = (async () => {
        try {
            await aguardarClusterRabbitMQ();
            const connection = await amqp.connect(RABBITMQ_URL, { heartbeat: 10 });
            connection.on('error', (err) => console.error('[RabbitMQ] Erro na conexão:', err.message));
            connection.on('close', () => {
                console.warn('[RabbitMQ] Conexão encerrada, reconectando...');
                agendarReconexao();
            });

            const ch = await connection.createConfirmChannel();
            ch.on('error', (err) => console.error('[RabbitMQ] Erro no canal:', err.message));
            await ch.assertQueue(QUEUE_NAME, opcoesFila());

            channel = ch;
            jaConectou = true;
            console.log(`[RabbitMQ] Conectado e fila criada: ${QUEUE_NAME} (${QUEUE_TYPE})`);
            return channel;
        } catch (error) {
            console.error('[RabbitMQ] Erro na conexão:', error.message);
            agendarReconexao();
            return null;
        } finally {
            conectando = null;
        }
    })();

    return conectando;
}

// Publica o evento sem derrubar a requisição: se o broker estiver fora do ar,
// a reserva continua gravada e o erro fica no log.
async function enviarEventoAtualizacaoQuarto(numero_quarto, disponivel) {
    const evento = { numero_quarto, disponivel };
    try {
        // Sem conexão: tenta conectar, mas não segura a resposta por mais de 5 s
        // (a reconexão continua em segundo plano).
        const ch = channel || await comTimeout(
            connectRabbitMQ(), TIMEOUT_PUBLICACAO_MS, 'RabbitMQ indisponível no momento'
        );
        if (!ch) throw new Error('sem conexão com o RabbitMQ');
        await comTimeout(new Promise((resolve, reject) => {
            ch.sendToQueue(
                QUEUE_NAME,
                Buffer.from(JSON.stringify(evento)),
                { persistent: true },
                (err) => err ? reject(err) : resolve()
            );
        }), TIMEOUT_PUBLICACAO_MS, 'sem confirmação do RabbitMQ');
    } catch (error) {
        console.error('[RabbitMQ] Não foi possível publicar o evento', evento, '-', error.message);
    }
}

module.exports = { enviarEventoAtualizacaoQuarto, connectRabbitMQ };
