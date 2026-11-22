const axios = require('axios');
const Reserva = require('../models/reservaModel');
const { enviarEventoAtualizacaoQuarto } = require('../utils/rabbitmq');
const { differenceInDays, parseISO } = require('date-fns');
const { getPaymentGateway } = require('../payments');
const { ROLES } = require('../utils/roles');

// Em Docker as chamadas entre serviços passam pelo balanceador de carga
// (USUARIOS_SERVICE_URL / QUARTOS_SERVICE_URL definidos no docker-compose).
const USUARIOS_URL = process.env.USUARIOS_SERVICE_URL || 'http://usuarios-service:3000';
const QUARTOS_URL = process.env.QUARTOS_SERVICE_URL || 'http://quartos-service:3000';

const ehAdmin = (usuario) => !!usuario && usuario.role === ROLES.ADMIN;
const ehDono = (usuario, reserva) => !!usuario && String(usuario.id) === String(reserva.usuario_id);

// Converte falhas do axios em respostas HTTP coerentes.
function responderErroServico(res, error, nomeServico, msg404) {
    if (error.response) {
        console.error(`[Reservas Service] ${nomeServico} respondeu ${error.response.status}:`, JSON.stringify(error.response.data));
        if (error.response.status === 404) return res.status(404).json({ msg: msg404 });
        return res.status(error.response.status).json({ msg: `Erro no serviço de ${nomeServico}`, details: error.response.data });
    }
    if (error.request) {
        console.error(`[Reservas Service] Sem resposta do serviço de ${nomeServico}.`);
        return res.status(503).json({ msg: `Serviço de ${nomeServico} indisponível ou inacessível` });
    }
    console.error(`[Reservas Service] Erro ao montar requisição para ${nomeServico}:`, error.message);
    return res.status(500).json({ msg: `Erro interno ao verificar ${nomeServico}` });
}

// Cobra a reserva usando o provedor de pagamento abstraído.
async function cobrarReserva(reserva, metodo, pagador) {
    const gateway = getPaymentGateway();
    const resultado = await gateway.charge({
        reservaId: reserva.id_reserva,
        valor: reserva.preco_reserva,
        metodo,
        pagador,
    });

    if (resultado.status === 'PAGO') {
        reserva.status_pagamento = 'PAGO';
        reserva.metodo_pagamento = resultado.metodo;
        reserva.codigo_transacao = resultado.transactionId;
        reserva.data_pagamento = new Date();
        await reserva.save();
    }
    return resultado;
}

exports.criarReserva = async (req, res) => {
    try {
        const { numero_quarto, check_in, check_out, numero_pessoas, metodo_pagamento } = req.body;
        const token = req.headers.authorization;

        // Usuário comum só reserva para si mesmo; funcionário/admin informam o hóspede.
        const usuario_id = req.usuario.role === ROLES.USER ? req.usuario.id : req.body.usuario_id;

        if (!usuario_id) return res.status(422).json({ msg: 'Usuário (hóspede) é obrigatório' });
        if (!numero_quarto) return res.status(422).json({ msg: 'Número do quarto é obrigatório' });
        if (!check_in || !check_out) return res.status(422).json({ msg: 'Datas de check-in e check-out são obrigatórias' });

        console.log(`[Reservas Service] ${req.usuario.role} #${req.usuario.id} criando reserva para usuario_id: ${usuario_id}, quarto: ${numero_quarto}`);

        let usuarioResponse;
        try {
            usuarioResponse = await axios.get(`${USUARIOS_URL}/buscar/${usuario_id}`, { headers: { Authorization: token } });
            if (!usuarioResponse.data || !usuarioResponse.data.usuario) {
                return res.status(404).json({ msg: 'Usuário não encontrado (resposta inválida do serviço de usuário)' });
            }
        } catch (error) {
            return responderErroServico(res, error, 'usuários', 'Usuário não encontrado');
        }

        let quartoResponse;
        try {
            quartoResponse = await axios.get(`${QUARTOS_URL}/buscar/${numero_quarto}`, { headers: { Authorization: token } });
            if (!quartoResponse.data || !quartoResponse.data.quarto) {
                return res.status(404).json({ msg: 'Quarto não encontrado (resposta inválida do serviço de quarto)' });
            }
        } catch (error) {
            return responderErroServico(res, error, 'quartos', 'Quarto não encontrado');
        }
        const quarto = quartoResponse.data.quarto;

        if (!quarto.disponivel) {
            return res.status(400).json({ msg: 'O quarto não está disponível para reserva' });
        }

        if (numero_pessoas > quarto.capacidade) {
            return res.status(400).json({
                msg: `O quarto não comporta a quantidade de pessoas na reserva. Capacidade de até: ${quarto.capacidade}`
            });
        }

        const dias = differenceInDays(parseISO(check_out), parseISO(check_in));
        if (dias <= 0) {
            return res.status(400).json({ msg: 'Data de check-out deve ser após check-in' });
        }

        const preco_reserva = dias * quarto.preco;

        const novaReserva = await Reserva.create({
            usuario_id,
            numero_quarto,
            data_reserva: new Date(),
            check_in,
            check_out,
            numero_pessoas,
            preco_reserva,
            status_pagamento: 'PENDENTE',
            cadastrada_por: req.usuario.id,
        });
        console.log('[Reservas Service] Nova reserva criada:', novaReserva.id_reserva);

        await enviarEventoAtualizacaoQuarto(numero_quarto, false);

        // Pagamento opcional já no cadastro (ex.: pago no balcão pelo funcionário).
        let pagamento = null;
        if (metodo_pagamento) {
            pagamento = await cobrarReserva(novaReserva, metodo_pagamento, usuarioResponse.data.usuario);
        }

        res.status(201).json({ msg: 'Reserva criada com sucesso', reserva: novaReserva, pagamento });

    } catch (error) {
        console.error('[Reservas Service] ERRO GERAL ao criar reserva:', error.message);
        res.status(500).json({ msg: 'Erro ao criar reserva' });
    }
};

exports.excluir_reserva = async (req, res) => {
    try {
        const { id_reserva } = req.params;

        const reserva = await Reserva.findByPk(id_reserva);

        if (!reserva) {
            return res.status(404).json({ msg: 'Reserva não encontrada' });
        }

        const numero_quarto = reserva.numero_quarto;

        // Reserva paga: estorna pelo provedor antes de remover.
        if (reserva.status_pagamento === 'PAGO' && reserva.codigo_transacao) {
            try {
                await getPaymentGateway().refund({ transactionId: reserva.codigo_transacao, valor: reserva.preco_reserva });
            } catch (e) {
                console.error('[Reservas Service] Falha ao estornar pagamento:', e.message);
                return res.status(502).json({ msg: 'Não foi possível estornar o pagamento desta reserva' });
            }
        }

        await reserva.destroy();

        await enviarEventoAtualizacaoQuarto(numero_quarto, true);

        res.status(200).json({ msg: 'Reserva excluída com sucesso' });
    } catch (error) {
        console.error('[Reservas Service] Erro ao excluir reserva:', error.message);
        res.status(500).json({ msg: 'Erro ao excluir reserva' });
    }
};

exports.listarReservas = async (req, res) => {
    try {
        const reservas = await Reserva.findAll({ order: [['id_reserva', 'DESC']] });
        res.status(200).json(reservas);
    } catch (error) {
        console.error('[Reservas Service] Erro ao listar reservas:', error);
        res.status(500).json({ error: 'Erro ao listar reservas' });
    }
};

exports.listarReservasPorUsuario = async (req, res) => {
    try {
        const { usuario_id } = req.params;

        if (!ehAdmin(req.usuario) && String(req.usuario.id) !== String(usuario_id)) {
            return res.status(403).json({ msg: 'Acesso negado: você só pode ver as suas reservas' });
        }

        const reservas = await Reserva.findAll({
            where: { usuario_id },
            order: [['id_reserva', 'DESC']],
        });

        // Lista vazia é um resultado válido (usuário ainda sem reservas).
        res.status(200).json(reservas);
    } catch (error) {
        console.error('[Reservas Service] Erro ao listar reservas por usuário:', error.message);
        res.status(500).json({ msg: 'Erro ao buscar reservas por usuário' });
    }
};

exports.atualizarReserva = async (req, res) => {
    try {
        const { id_reserva } = req.params;
        const token = req.headers.authorization;
        const { numero_quarto, check_in, check_out, numero_pessoas } = req.body;

        const reserva = await Reserva.findByPk(id_reserva);

        if (!reserva) {
            return res.status(404).json({ msg: 'Reserva não encontrada' });
        }

        const quartoAnterior = reserva.numero_quarto;
        const trocouQuarto = numero_quarto && Number(numero_quarto) !== Number(quartoAnterior);
        const numeroQuartoAlvo = trocouQuarto ? numero_quarto : quartoAnterior;

        let quarto;
        try {
            const quartoResponse = await axios.get(`${QUARTOS_URL}/buscar/${numeroQuartoAlvo}`, { headers: { Authorization: token } });
            quarto = quartoResponse.data.quarto;
        } catch (error) {
            return responderErroServico(res, error, 'quartos', 'Quarto não encontrado');
        }

        if (!quarto) {
            return res.status(404).json({ msg: 'Informações do quarto não encontradas' });
        }

        if (trocouQuarto) {
            if (!quarto.disponivel) {
                return res.status(400).json({ msg: 'O novo quarto não está disponível' });
            }
            reserva.numero_quarto = numero_quarto;
        }

        if (numero_pessoas && numero_pessoas > quarto.capacidade) {
            return res.status(400).json({
                msg: `O quarto não comporta a quantidade de pessoas. Capacidade máxima: ${quarto.capacidade}`
            });
        }

        if (check_in) reserva.check_in = check_in;
        if (check_out) reserva.check_out = check_out;
        if (numero_pessoas) reserva.numero_pessoas = numero_pessoas;

        // Recalcula o preço sempre que datas ou quarto mudam.
        if (check_in || check_out || trocouQuarto) {
            const dias = differenceInDays(new Date(reserva.check_out), new Date(reserva.check_in));
            if (dias <= 0) {
                return res.status(400).json({ msg: 'Data de check-out deve ser após o check-in' });
            }
            reserva.preco_reserva = dias * quarto.preco;
        }

        await reserva.save();

        // Trocou de quarto: libera o antigo e ocupa o novo.
        if (trocouQuarto) {
            await enviarEventoAtualizacaoQuarto(quartoAnterior, true);
            await enviarEventoAtualizacaoQuarto(numero_quarto, false);
        }

        res.status(200).json({ msg: 'Reserva atualizada com sucesso', reserva });

    } catch (error) {
        console.error('[Reservas Service] Erro ao atualizar reserva:', error.message);
        res.status(500).json({ msg: 'Erro ao atualizar reserva' });
    }
};

exports.buscarReservaPorId = async (req, res) => {
    try {
        const { id_reserva } = req.params;
        const reserva = await Reserva.findByPk(id_reserva);

        if (!reserva) {
            return res.status(404).json({ msg: 'Reserva não encontrada' });
        }

        if (!ehAdmin(req.usuario) && !ehDono(req.usuario, reserva)) {
            return res.status(403).json({ msg: 'Acesso negado: esta reserva não é sua' });
        }

        res.status(200).json(reserva);
    } catch (error) {
        console.error('[Reservas Service] Erro ao buscar reserva por ID:', error.message);
        res.status(500).json({ msg: 'Erro ao buscar reserva' });
    }
};

// --- Pagamento (abstraído) ---------------------------------------------------

exports.metodosPagamento = (req, res) => {
    const gateway = getPaymentGateway();
    res.status(200).json({ provedor: gateway.nome, metodos: gateway.metodosSuportados() });
};

exports.pagarReserva = async (req, res) => {
    try {
        const { id_reserva } = req.params;
        const { metodo_pagamento } = req.body;

        if (!metodo_pagamento) return res.status(422).json({ msg: 'Método de pagamento é obrigatório' });

        const reserva = await Reserva.findByPk(id_reserva);
        if (!reserva) return res.status(404).json({ msg: 'Reserva não encontrada' });

        if (!ehAdmin(req.usuario) && !ehDono(req.usuario, reserva)) {
            return res.status(403).json({ msg: 'Acesso negado: esta reserva não é sua' });
        }

        if (reserva.status_pagamento === 'PAGO') {
            return res.status(409).json({ msg: 'Esta reserva já foi paga' });
        }

        const resultado = await cobrarReserva(reserva, metodo_pagamento, { id: req.usuario.id, nome: req.usuario.nome, email: req.usuario.email });

        if (resultado.status !== 'PAGO') {
            return res.status(402).json({ msg: resultado.motivo || 'Pagamento recusado', pagamento: resultado });
        }

        res.status(200).json({ msg: 'Pagamento aprovado', reserva, pagamento: resultado });
    } catch (error) {
        console.error('[Reservas Service] Erro ao pagar reserva:', error.message);
        res.status(500).json({ msg: 'Erro ao processar pagamento' });
    }
};
