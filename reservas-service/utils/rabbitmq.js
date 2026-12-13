const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://rabbitmq'; // rabbitmq = nome do serviço no docker-compose
const QUEUE_NAME = 'atualizar_status_quarto';
// "quorum" no Kubernetes: a fila é replicada entre os 3 nós do RabbitMQ e
// sobrevive à queda de um deles. "classic" (padrão) no docker-compose.
const QUEUE_TYPE = process.env.RABBITMQ_QUEUE_TYPE || 'classic';
const RETRY_DELAY_MS = 5000;

let channel = null;
let conectando = null;

function opcoesFila() {
    return QUEUE_TYPE === 'classic'
        ? { durable: true }
        : { durable: true, arguments: { 'x-queue-type': QUEUE_TYPE } };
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
            const connection = await amqp.connect(RABBITMQ_URL, { heartbeat: 10 });
            connection.on('error', (err) => console.error('[RabbitMQ] Erro na conexão:', err.message));
            connection.on('close', () => {
                console.warn('[RabbitMQ] Conexão encerrada, reconectando...');
                agendarReconexao();
            });

            const ch = await connection.createChannel();
            ch.on('error', (err) => console.error('[RabbitMQ] Erro no canal:', err.message));
            await ch.assertQueue(QUEUE_NAME, opcoesFila());

            channel = ch;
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
        const ch = channel || await connectRabbitMQ();
        if (!ch) throw new Error('sem conexão com o RabbitMQ');
        ch.sendToQueue(QUEUE_NAME, Buffer.from(JSON.stringify(evento)), { persistent: true });
    } catch (error) {
        console.error('[RabbitMQ] Não foi possível publicar o evento', evento, '-', error.message);
    }
}

module.exports = { enviarEventoAtualizacaoQuarto, connectRabbitMQ };
