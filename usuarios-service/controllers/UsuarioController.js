const Usuario = require('../models/usuarioModel')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { ROLES, ROLES_VALIDAS } = require('../utils/roles')
require('dotenv').config();

const ehGestor = (usuario) =>
    !!usuario && [ROLES.ADMIN, ROLES.FUNCIONARIO].includes(usuario.role);

const ehAdmin = (usuario) => !!usuario && usuario.role === ROLES.ADMIN;

// Remove o hash da senha antes de devolver o usuário ao cliente.
const semSenha = (usuario) => {
    const dados = usuario.toJSON ? usuario.toJSON() : { ...usuario };
    delete dados.senha;
    return dados;
};

exports.cadastrarUsuario = async (req, res) => {
    try {
        const { nome, email, senha, role } = req.body;

        if (!nome) return res.status(422).json({ msg: 'Nome é obrigatório' });
        if (!email) return res.status(422).json({ msg: 'Email é obrigatório' });
        if (!senha) return res.status(422).json({ msg: 'Senha é obrigatória' });

        // Cadastro público SEMPRE cria um usuário comum. Somente um admin
        // autenticado pode criar funcionários ou outros admins.
        let roleFinal = ROLES.USER;
        if (role && role !== ROLES.USER) {
            if (!ehAdmin(req.usuario)) {
                return res.status(403).json({ msg: 'Apenas administradores podem definir a role do usuário' });
            }
            if (!ROLES_VALIDAS.includes(role)) {
                return res.status(422).json({ msg: `Role inválida. Use: ${ROLES_VALIDAS.join(', ')}` });
            }
            roleFinal = role;
        }

        const usuarioexiste = await Usuario.findOne({ where: { email } });
        if (usuarioexiste) return res.status(422).json({ error: 'Email já cadastrado', msg: 'Email já cadastrado' });

        // Criando Hash da senha
        let senhaHash;
        try {
            const salt = await bcrypt.genSalt(12);
            senhaHash = await bcrypt.hash(senha, salt);
        } catch (hashError) {
            console.error('Erro ao gerar hash:', hashError);
            return res.status(500).json({ error: 'Erro ao gerar hash da senha' });
        }

        await Usuario.create({ nome, email, senha: senhaHash, role: roleFinal });

        res.status(201).json({ msg: 'Usuário cadastrado com sucesso', nome, role: roleFinal });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao cadastrar usuário', detalhes: error.message });
    }
};


exports.loginUsuario = async (req, res) => {
    try {
        const { email, senha } = req.body;

        if (!email) return res.status(422).json({ msg: 'Email é obrigatório' });
        if (!senha) return res.status(422).json({ msg: 'Senha é obrigatória' });

        const usuario = await Usuario.findOne({ where: { email } });

        if (!usuario) {
            return res.status(404).json({ msg: 'Usuário não encontrado' });
        }

        const checkSenha = await bcrypt.compare(senha, usuario.senha);
        if (!checkSenha) {
            return res.status(401).json({ msg: 'Senha inválida' });
        }

        const secret = process.env.JWTSECRET;
        const token = jwt.sign(
            {
                id: usuario.usuario_id,
                nome: usuario.nome,
                email: usuario.email,
                role: usuario.role
            },
            secret,
            { expiresIn: '1d' }
        );

        return res.status(200).json({ msg: 'Autenticação com sucesso', token });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Erro ao autenticar usuário' });
    }
};


exports.atualizarUsuario = async (req, res) => {
    try {
        const { usuario_id } = req.params;
        const { nome, email, senha, role } = req.body;

        // Usuário comum/funcionário só altera o próprio cadastro; admin altera qualquer um.
        if (!ehAdmin(req.usuario) && String(req.usuario.id) !== String(usuario_id)) {
            return res.status(403).json({ msg: 'Acesso negado: você só pode alterar o seu próprio cadastro' });
        }

        const usuario = await Usuario.findByPk(usuario_id);

        if (!usuario) {
            return res.status(404).json({ msg: 'Usuário não encontrado' });
        }

        if (email && email !== usuario.email) {
            const emailEmUso = await Usuario.findOne({ where: { email } });
            if (emailEmUso) return res.status(422).json({ msg: 'Email já cadastrado' });
        }

        if (nome) usuario.nome = nome;
        if (email) usuario.email = email;

        if (role && role !== usuario.role) {
            if (!ehAdmin(req.usuario)) {
                return res.status(403).json({ msg: 'Apenas administradores podem alterar a role' });
            }
            if (!ROLES_VALIDAS.includes(role)) {
                return res.status(422).json({ msg: `Role inválida. Use: ${ROLES_VALIDAS.join(', ')}` });
            }
            usuario.role = role;
        }

        if (senha) {
            try {
                const salt = await bcrypt.genSalt(12);
                usuario.senha = await bcrypt.hash(senha, salt);
            } catch (hashError) {
                console.error('Erro ao gerar hash da senha:', hashError);
                return res.status(500).json({ error: 'Erro ao gerar hash da senha' });
            }
        }

        await usuario.save();

        res.status(200).json({ msg: 'Usuário atualizado com sucesso', usuario: semSenha(usuario) });
    } catch (error) {
        console.error(error);
        res.status(500).json({ msg: 'Erro ao atualizar usuário' });
    }
};


exports.deletarUsuario = async (req, res) => {
    try {
        const { usuario_id } = req.params;

        if (String(req.usuario.id) === String(usuario_id)) {
            return res.status(400).json({ msg: 'Você não pode excluir o seu próprio usuário' });
        }

        const usuario = await Usuario.findByPk(usuario_id);

        if (!usuario) {
            return res.status(404).json({ msg: 'Usuário não encontrado' });
        }
        await usuario.destroy();

        res.status(200).json({ msg: 'Usuário deletado com sucesso', usuario: semSenha(usuario) });
    } catch (error) {
        console.error(error);
        res.status(500).json({ msg: 'Erro ao deletar usuário' });
    }
};

exports.listarUsuarios = async (req, res) => {
    try {
        const usuarios = await Usuario.findAll({
            attributes: { exclude: ['senha'] }
        });
        res.status(200).json(usuarios);
    } catch (error) {
        console.error('Erro ao listar usuários:', error);
        res.status(500).json({ error: 'Erro ao listar usuários' });
    }
};

exports.buscarUsuario = async (req, res) => {
    try {
        const { usuario_id } = req.params;

        if (!ehGestor(req.usuario) && String(req.usuario.id) !== String(usuario_id)) {
            return res.status(403).json({ msg: 'Acesso negado: permissão insuficiente' });
        }

        const usuario = await Usuario.findByPk(usuario_id, {
            attributes: { exclude: ['senha'] }
        });

        if (!usuario) {
            return res.status(404).json({ msg: 'Usuário não encontrado' });
        }
        res.status(200).json({ msg: 'Usuário encontrado', usuario });
    } catch (error) {
        console.error(error);
        res.status(500).json({ msg: 'Erro ao Buscar usuário' });
    }
};
