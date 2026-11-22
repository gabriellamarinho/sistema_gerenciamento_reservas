// Papéis (roles) do sistema — mesmos valores usados pelo usuarios-service e pelo token JWT.
const ROLES = Object.freeze({
  ADMIN: 'admin',
  FUNCIONARIO: 'funcionario',
  USER: 'user',
});

module.exports = { ROLES };
