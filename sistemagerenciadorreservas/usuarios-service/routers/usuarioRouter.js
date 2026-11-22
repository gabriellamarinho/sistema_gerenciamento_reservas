const express = require('express')
const router = express.Router();
const usuarioController = require('../controllers/UsuarioController')
const verificaToken = require('../middleware/verificartoken')
const verificarRole = require('../middleware/Verificarrole')
const tokenOpcional = require('../middleware/tokenOpcional')
const { ROLES } = require('../utils/roles')

// Cadastro público (sempre cria role "user"); um admin autenticado pode criar qualquer role.
router.post('/cadastrar', tokenOpcional, usuarioController.cadastrarUsuario)
router.post('/login', usuarioController.loginUsuario)

// Usuário só atualiza a si mesmo; admin atualiza qualquer um (regra aplicada no controller).
router.put('/atualizar/:usuario_id', verificaToken, usuarioController.atualizarUsuario)
router.delete('/deletar/:usuario_id', verificaToken, verificarRole([ROLES.ADMIN]), usuarioController.deletarUsuario)

// Listagem de usuários: admin (gestão) e funcionário (escolher o hóspede ao cadastrar reserva).
router.get('/listar', verificaToken, verificarRole([ROLES.ADMIN, ROLES.FUNCIONARIO]), usuarioController.listarUsuarios)

// Busca: o próprio usuário, admin ou funcionário (regra no controller).
router.get('/buscar/:usuario_id', verificaToken, usuarioController.buscarUsuario)

module.exports = router;
