<template>
  <header class="topbar">
    <div class="left">
      <button type="button" class="icon-btn menu-btn" aria-label="Abrir menu" @click="$emit('toggle-sidebar')">
        <i class="bi bi-list"></i>
      </button>
      <div class="greeting">
        <h2>{{ greetingMessage }}, {{ primeiroNome }}</h2>
        <span class="date">{{ formattedDate }}</span>
      </div>
    </div>

    <div class="right">
      <div class="clock" title="Horário local">
        <i class="bi bi-clock"></i>
        <span>{{ currentTime }}</span>
      </div>

      <!-- Pagamentos pendentes (admin vê todos; usuário vê os seus) -->
      <div v-if="mostrarSino" class="bell-wrap" ref="bellWrap">
        <button type="button" class="icon-btn" aria-label="Pagamentos pendentes" @click="toggleBell">
          <i class="bi bi-bell"></i>
          <span v-if="pendentes.length" class="bell-count">{{ pendentes.length }}</span>
        </button>

        <div v-if="showBell" class="bell-panel">
          <h4>Pagamentos pendentes</h4>
          <p v-if="!pendentes.length" class="bell-empty">Tudo em dia por aqui. 🎉</p>
          <ul v-else>
            <li v-for="r in pendentes.slice(0, 5)" :key="r.id_reserva">
              <span>Reserva #{{ r.id_reserva }} · Quarto {{ r.numero_quarto }}</span>
              <strong>{{ formatCurrency(r.preco_reserva) }}</strong>
            </li>
          </ul>
          <router-link v-if="pendentes.length" :to="destinoReservas" class="bell-link" @click="showBell = false">
            Ver reservas <i class="bi bi-arrow-right"></i>
          </router-link>
        </div>
      </div>

      <div class="who">
        <div class="avatar"><i class="bi bi-person-fill"></i></div>
        <div class="who-text">
          <span class="who-name">{{ session.nome || 'Usuário' }}</span>
          <span class="badge-app gold">{{ roleLabel }}</span>
        </div>
      </div>
    </div>
  </header>
</template>

<script>
import { session, ROLES, ROLE_LABELS } from '../utils/auth';
import { reservationApi } from '../utils/axios';
import { formatCurrency } from '../utils/currency';

export default {
  name: 'NavbarSuperior',
  emits: ['toggle-sidebar'],
  data() {
    return {
      currentTime: '',
      timer: null,
      showBell: false,
      reservas: [],
    };
  },
  computed: {
    session() {
      return session;
    },
    roleLabel() {
      return ROLE_LABELS[session.role] || '';
    },
    primeiroNome() {
      return (session.nome || 'Usuário').trim().split(/\s+/)[0];
    },
    mostrarSino() {
      return session.role === ROLES.ADMIN || session.role === ROLES.USER;
    },
    destinoReservas() {
      return session.role === ROLES.ADMIN ? '/reservas' : '/minhasReservas';
    },
    pendentes() {
      return this.reservas.filter((r) => r.status_pagamento !== 'PAGO');
    },
    greetingMessage() {
      const h = new Date().getHours();
      if (h >= 5 && h < 12) return 'Bom dia';
      if (h >= 12 && h < 18) return 'Boa tarde';
      return 'Boa noite';
    },
    formattedDate() {
      const d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      return d.charAt(0).toUpperCase() + d.slice(1);
    },
  },
  watch: {
    // Atualiza os pendentes a cada navegação (ex.: depois de pagar uma reserva)
    '$route.fullPath'() {
      this.showBell = false;
      this.carregarPendentes();
    },
  },
  mounted() {
    this.updateTime();
    this.timer = setInterval(this.updateTime, 1000);
    document.addEventListener('click', this.onClickOutside);
    this.carregarPendentes();
  },
  beforeUnmount() {
    clearInterval(this.timer);
    document.removeEventListener('click', this.onClickOutside);
  },
  methods: {
    formatCurrency,
    updateTime() {
      this.currentTime = new Date().toLocaleTimeString('pt-BR');
    },
    toggleBell() {
      this.showBell = !this.showBell;
      if (this.showBell) this.carregarPendentes();
    },
    onClickOutside(e) {
      const wrap = this.$refs.bellWrap;
      if (this.showBell && wrap && !wrap.contains(e.target)) this.showBell = false;
    },
    async carregarPendentes() {
      if (!this.mostrarSino) return;
      try {
        const url = session.role === ROLES.ADMIN ? '/listar' : `/reservasusuario/${session.id}`;
        const { data } = await reservationApi.get(url);
        this.reservas = Array.isArray(data) ? data : [];
      } catch {
        this.reservas = [];
      }
    },
  },
};
</script>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 1000; min-height: var(--topbar-h);
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  padding: 12px 32px; margin-bottom: 8px;
  background: rgba(246, 243, 237, 0.88); backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--c-border);
}
.left { display: flex; align-items: center; gap: 14px; min-width: 0; }
.menu-btn { display: none; }
.greeting h2 { margin: 0; font-size: 1.35rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.date { color: var(--c-muted); font-size: 0.85rem; }

.right { display: flex; align-items: center; gap: 14px; }
.clock {
  display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 10px;
  background: #fff; border: 1px solid var(--c-border); color: var(--c-primary); font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.bell-wrap { position: relative; }
.bell-count {
  position: absolute; top: -6px; right: -6px; min-width: 20px; height: 20px; padding: 0 5px;
  border-radius: 999px; background: var(--c-danger); color: #fff; font-size: 0.7rem; font-weight: 700;
  display: grid; place-items: center; border: 2px solid var(--c-bg);
}
.bell-panel {
  position: absolute; right: 0; top: calc(100% + 10px); width: 320px; padding: 16px;
  background: #fff; border: 1px solid var(--c-border); border-radius: var(--radius); box-shadow: var(--shadow-lg);
}
.bell-panel h4 { margin: 0 0 10px; font-size: 1.05rem; }
.bell-panel ul { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.bell-panel li {
  display: flex; justify-content: space-between; gap: 10px; font-size: 0.88rem;
  padding: 9px 11px; border-radius: 9px; background: var(--c-warning-50);
}
.bell-empty { margin: 0; color: var(--c-muted); font-size: 0.9rem; }
.bell-link { font-weight: 600; font-size: 0.9rem; text-decoration: none; }

.who { display: flex; align-items: center; gap: 10px; padding: 5px 14px 5px 6px; border-radius: 999px; background: #fff; border: 1px solid var(--c-border); }
.avatar { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--c-primary); color: #fff; }
.who-text { display: flex; flex-direction: column; line-height: 1.2; align-items: flex-start; gap: 2px; }
.who-name { font-weight: 600; font-size: 0.88rem; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.who-text .badge-app { padding: 1px 8px; font-size: 0.68rem; }

@media (max-width: 991px) {
  .topbar { padding: 10px 16px; }
  .menu-btn { display: inline-grid; }
  .clock { display: none; }
}
@media (max-width: 600px) {
  .who-text { display: none; }
  .who { padding: 5px; }
  .greeting h2 { font-size: 1.1rem; }
  .date { display: none; }
  .bell-panel { position: fixed; left: 16px; right: 16px; top: 76px; width: auto; }
}
</style>
