import { createRouter, createWebHistory } from 'vue-router';
import { ROLES, homeForRole, session, isAuthenticated } from '../utils/auth';

const { ADMIN, FUNCIONARIO, USER } = ROLES;

// Perfis:
//  - admin       : gerencia quartos, reservas e usuários
//  - funcionario : apenas cadastra reservas (/nova-reserva)
//  - user        : faz e acompanha as suas próprias reservas
const routes = [
  {
    path: '/',
    redirect: () => (isAuthenticated() ? homeForRole(session.role) : '/login'),
  },

  // ---------- Públicas ----------
  { path: '/login', name: 'Login', component: () => import('../views/LoginView.vue'), meta: { public: true, layout: 'auth' } },
  { path: '/register', name: 'Register', component: () => import('../views/RegisterView.vue'), meta: { public: true, layout: 'auth' } },
  { path: '/forgot-password', name: 'ForgotPassword', component: () => import('../views/ForgotPasswordView.vue'), meta: { public: true, layout: 'auth' } },
  { path: '/not-authorized', name: 'NotAuthorized', component: () => import('../views/NaoAutorizado.vue'), meta: { public: true, layout: 'auth' } },

  // ---------- Admin ----------
  { path: '/home', name: 'Home', component: () => import('../views/HomeView.vue'), meta: { roles: [ADMIN] } },
  { path: '/reservas', name: 'Reservas', component: () => import('../views/ReservasView.vue'), meta: { roles: [ADMIN] } },
  { path: '/usuarios', name: 'Usuarios', component: () => import('../views/UsuariosView.vue'), meta: { roles: [ADMIN] } },
  { path: '/quartos', name: 'Quartos', component: () => import('../views/QuartosView.vue'), meta: { roles: [ADMIN] } },

  // ---------- Funcionário ----------
  { path: '/nova-reserva', name: 'NovaReserva', component: () => import('../views/NovaReservaFuncionario.vue'), meta: { roles: [FUNCIONARIO] } },

  // ---------- Usuário ----------
  { path: '/homeuser', name: 'HomeUser', component: () => import('../views/HomeUser.vue'), meta: { roles: [USER] } },
  { path: '/viewroom', name: 'ViewRoom', component: () => import('../views/ViewRoom.vue'), meta: { roles: [USER] } },
  { path: '/minhasReservas', name: 'MinhasReservas', component: () => import('../views/MinhasReservas.vue'), meta: { roles: [USER] } },

  // ---------- Admin + Usuário ----------
  { path: '/about', name: 'About', component: () => import('../views/AboutView.vue'), meta: { roles: [ADMIN, USER] } },

  // Qualquer outro caminho volta para a página inicial do perfil (ou login)
  { path: '/:catchAll(.*)', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to) => {
  const logado = isAuthenticated();

  if (to.meta.public) {
    if (logado && ['Login', 'Register'].includes(to.name)) return homeForRole(session.role);
    return true;
  }

  if (!logado) return { name: 'Login' };

  if (to.meta.roles && !to.meta.roles.includes(session.role)) {
    return { name: 'NotAuthorized' };
  }

  return true;
});

export default router;
