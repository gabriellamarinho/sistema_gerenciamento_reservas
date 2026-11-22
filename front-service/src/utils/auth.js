import { reactive } from 'vue';
import { jwtDecode } from 'jwt-decode';

// Papéis do sistema (mesmos valores do token JWT emitido pelo usuarios-service)
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  FUNCIONARIO: 'funcionario',
  USER: 'user',
});

export const ROLE_LABELS = Object.freeze({
  admin: 'Administrador',
  funcionario: 'Funcionário',
  user: 'Usuário',
});

// Página inicial de cada papel
export const HOME_BY_ROLE = Object.freeze({
  admin: '/home',
  funcionario: '/nova-reserva',
  user: '/homeuser',
});

export function homeForRole(role) {
  return HOME_BY_ROLE[role] || '/login';
}

function lerSessao() {
  return {
    token: localStorage.getItem('token'),
    role: localStorage.getItem('role'),
    id: localStorage.getItem('usuario_id') ? Number(localStorage.getItem('usuario_id')) : null,
    nome: localStorage.getItem('userName') || '',
    email: localStorage.getItem('userEmail') || '',
  };
}

// Sessão reativa: componentes (sidebar, navbar...) atualizam sozinhos ao logar/deslogar.
export const session = reactive(lerSessao());

export function saveSession(token) {
  const dados = jwtDecode(token);
  localStorage.setItem('token', token);
  localStorage.setItem('role', dados.role);
  localStorage.setItem('usuario_id', String(dados.id));
  localStorage.setItem('userName', dados.nome || '');
  localStorage.setItem('userEmail', dados.email || '');
  Object.assign(session, lerSessao());
  return dados;
}

export function clearSession() {
  ['token', 'role', 'usuario_id', 'userName', 'userEmail', 'userId'].forEach((k) => localStorage.removeItem(k));
  Object.assign(session, lerSessao());
}

export function isAuthenticated() {
  if (!session.token) return false;
  try {
    const { exp } = jwtDecode(session.token);
    if (exp && exp * 1000 < Date.now()) {
      clearSession();
      return false;
    }
    return true;
  } catch {
    clearSession();
    return false;
  }
}
