const express = require('express')
const router = express.Router();
const reservaController = require('../controllers/reservasController')
const verificaToken = require('../middleware/verificartoken')
const verificarRole = require('../middleware/Verificarrole')
const { ROLES } = require('../utils/roles')

// Cadastrar reserva: os 3 perfis. "user" só cria para si mesmo e "funcionario"
// tem APENAS esta permissão no sistema (regras aplicadas no controller).
router.post('/cadastrar', verificaToken,
  verificarRole([ROLES.ADMIN, ROLES.FUNCIONARIO, ROLES.USER]),
  reservaController.criarReserva)

// Gestão de reservas: somente admin.
router.delete('/deletar/:id_reserva', verificaToken, verificarRole([ROLES.ADMIN]), reservaController.excluir_reserva)
router.get('/listar', verificaToken, verificarRole([ROLES.ADMIN]), reservaController.listarReservas)
router.put('/atualizar/:id_reserva', verificaToken, verificarRole([ROLES.ADMIN]), reservaController.atualizarReserva)

// Consulta: admin ou o dono da reserva (regra no controller).
router.get('/reservasusuario/:usuario_id', verificaToken, verificarRole([ROLES.ADMIN, ROLES.USER]), reservaController.listarReservasPorUsuario)
router.get('/buscarreserva/:id_reserva', verificaToken, verificarRole([ROLES.ADMIN, ROLES.USER]), reservaController.buscarReservaPorId)

// Pagamento (abstraído): admin ou o dono da reserva.
router.get('/pagamento/metodos', verificaToken, reservaController.metodosPagamento)
router.post('/pagar/:id_reserva', verificaToken, verificarRole([ROLES.ADMIN, ROLES.USER]), reservaController.pagarReserva)

module.exports = router;
