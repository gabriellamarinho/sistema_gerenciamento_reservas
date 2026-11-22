<template>
  <div v-if="open" class="sidebar-backdrop" @click="$emit('close')"></div>

  <aside class="sidebar" :class="{ open }">
    <div class="brand">
      <img src="@/assets/logo.png" alt="Logo" class="brand-logo" />
      <div class="brand-text">
        <span class="brand-name">Hotel</span>
        <span class="brand-sub">Gestão de Reservas</span>
      </div>
      <button type="button" class="close-btn" aria-label="Fechar menu" @click="$emit('close')">
        <i class="bi bi-x-lg"></i>
      </button>
    </div>

    <nav class="menu" aria-label="Menu principal">
      <span class="menu-title">Menu</span>
      <router-link v-for="item in menuItems" :key="item.path" :to="item.path" class="menu-link" active-class="active">
        <i :class="item.icon"></i>
        <span>{{ item.label }}</span>
      </router-link>
    </nav>

    <div class="sidebar-foot">
      <div class="me">
        <div class="avatar">{{ iniciais }}</div>
        <div class="me-text">
          <span class="me-name">{{ session.nome || 'Usuário' }}</span>
          <span class="me-role">{{ roleLabel }}</span>
        </div>
      </div>
      <button type="button" class="logout" @click="logout">
        <i class="bi bi-box-arrow-left"></i> Sair
      </button>
    </div>
  </aside>
</template>

<script>
import { session, clearSession, ROLES, ROLE_LABELS } from '../utils/auth';

// Cada perfil enxerga apenas o seu menu.
const MENUS = {
  [ROLES.ADMIN]: [
    { label: 'Dashboard', icon: 'bi bi-grid-1x2-fill', path: '/home' },
    { label: 'Quartos', icon: 'bi bi-door-closed-fill', path: '/quartos' },
    { label: 'Reservas', icon: 'bi bi-calendar-check-fill', path: '/reservas' },
    { label: 'Usuários', icon: 'bi bi-people-fill', path: '/usuarios' },
    { label: 'Sobre', icon: 'bi bi-info-circle-fill', path: '/about' },
  ],
  [ROLES.FUNCIONARIO]: [
    { label: 'Nova reserva', icon: 'bi bi-journal-plus', path: '/nova-reserva' },
  ],
  [ROLES.USER]: [
    { label: 'Início', icon: 'bi bi-house-heart-fill', path: '/homeuser' },
    { label: 'Quartos', icon: 'bi bi-door-open-fill', path: '/viewroom' },
    { label: 'Minhas reservas', icon: 'bi bi-calendar-check-fill', path: '/minhasReservas' },
    { label: 'Sobre', icon: 'bi bi-info-circle-fill', path: '/about' },
  ],
};

export default {
  name: 'AppSidebar',
  props: { open: { type: Boolean, default: false } },
  emits: ['close'],
  computed: {
    session() {
      return session;
    },
    menuItems() {
      return MENUS[session.role] || [];
    },
    roleLabel() {
      return ROLE_LABELS[session.role] || '';
    },
    iniciais() {
      const partes = (session.nome || '?').trim().split(/\s+/);
      return ((partes[0]?.[0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
    },
  },
  methods: {
    logout() {
      clearSession();
      this.$emit('close');
      this.$router.push('/login');
    },
  },
};
</script>

<style scoped>
.sidebar {
  position: fixed; top: 0; left: 0; bottom: 0; width: var(--sidebar-w); z-index: 1500;
  display: flex; flex-direction: column;
  background: linear-gradient(185deg, var(--c-primary-700) 0%, var(--c-primary) 100%);
  color: #e9eef5; box-shadow: var(--shadow);
  transition: transform .28s ease;
}
.brand { display: flex; align-items: center; gap: 12px; padding: 24px 22px 18px; }
.brand-logo { width: 42px; height: 42px; border-radius: 12px; background: #fff; padding: 4px; object-fit: contain; }
.brand-text { display: flex; flex-direction: column; line-height: 1.1; flex: 1; }
.brand-name { font-family: var(--font-display); font-size: 1.45rem; font-weight: 700; color: #fff; }
.brand-sub { font-size: 0.72rem; color: var(--c-accent); letter-spacing: .08em; text-transform: uppercase; margin-top: 3px; }
.close-btn { display: none; background: transparent; border: none; color: #fff; font-size: 1.2rem; cursor: pointer; }

.menu { display: flex; flex-direction: column; gap: 4px; padding: 14px 14px; flex: 1; overflow-y: auto; }
.menu-title { font-size: 0.7rem; letter-spacing: .12em; text-transform: uppercase; color: #8fa6bf; padding: 6px 12px 8px; }
.menu-link {
  display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 11px;
  color: #cfd9e6; text-decoration: none; font-weight: 500; transition: background .15s ease, color .15s ease;
}
.menu-link i { font-size: 1.1rem; width: 22px; text-align: center; }
.menu-link:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
.menu-link.active { background: var(--c-accent); color: #2b1d05; font-weight: 700; box-shadow: 0 6px 14px rgba(0,0,0,.18); }

.sidebar-foot { padding: 16px 18px 20px; border-top: 1px solid rgba(255, 255, 255, 0.1); }
.me { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.avatar {
  width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0;
  background: rgba(255,255,255,.14); color: #fff; font-weight: 700; font-size: 0.9rem;
}
.me-text { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
.me-name { color: #fff; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.me-role { color: var(--c-accent); font-size: 0.78rem; }
.logout {
  width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
  padding: 9px 12px; border-radius: 10px; border: 1px solid rgba(255,255,255,.2); background: transparent;
  color: #e9eef5; font-weight: 600; transition: background .15s ease;
}
.logout:hover { background: rgba(255,255,255,.1); }

.sidebar-backdrop { position: fixed; inset: 0; background: rgba(10, 20, 34, .5); z-index: 1400; }

@media (max-width: 991px) {
  .sidebar { transform: translateX(-100%); }
  .sidebar.open { transform: translateX(0); }
  .close-btn { display: block; }
}
</style>
