// Papéis (roles) do sistema.
// O valor 'user' foi mantido (em vez de 'usuario') para não invalidar
// registros e tokens já existentes no banco.
const ROLES = Object.freeze({
  ADMIN: 'admin',
  FUNCIONARIO: 'funcionario',
  USER: 'user',
});

const ROLES_VALIDAS = Object.values(ROLES);

module.exports = { ROLES, ROLES_VALIDAS };
