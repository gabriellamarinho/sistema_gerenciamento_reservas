const jwt = require('jsonwebtoken');
require('dotenv').config();

// Se houver um token válido, popula req.usuario. Se não houver (ou for inválido),
// segue como visitante. Usado no cadastro público, onde apenas um admin
// autenticado pode definir a role do novo usuário.
function tokenOpcional(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return next();

  jwt.verify(token, process.env.JWTSECRET, (err, decoded) => {
    if (!err) req.usuario = decoded;
    next();
  });
}

module.exports = tokenOpcional;
