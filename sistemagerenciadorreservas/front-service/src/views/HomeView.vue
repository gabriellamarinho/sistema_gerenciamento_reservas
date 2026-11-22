<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Dashboard</h1>
        <p class="page-subtitle">Visão geral do hotel em tempo real.</p>
      </div>
      <div class="page-actions">
        <router-link to="/reservas" class="btn-app gold"><i class="bi bi-calendar-plus"></i> Reservas</router-link>
        <router-link to="/quartos" class="btn-app secondary"><i class="bi bi-door-open"></i> Quartos</router-link>
        <router-link to="/usuarios" class="btn-app secondary"><i class="bi bi-people"></i> Usuários</router-link>
      </div>
    </div>

    <p v-if="erro" class="alert-app error">{{ erro }}</p>

    <div class="grid-cards stats">
      <CardContador titulo="Reservas" descricao="Total registrado" cor="primary" :valor="totais.reservas">
        <template #icone><i class="bi bi-calendar-check"></i></template>
      </CardContador>
      <CardContador titulo="Quartos" descricao="Cadastrados" cor="blue" :valor="totais.quartos">
        <template #icone><i class="bi bi-door-open"></i></template>
      </CardContador>
      <CardContador titulo="Usuários" descricao="Com acesso ao sistema" cor="green" :valor="totais.usuarios">
        <template #icone><i class="bi bi-people"></i></template>
      </CardContador>
      <CardContador titulo="Pagamentos pendentes" descricao="Aguardando pagamento" cor="gold" :valor="totais.pendentes">
        <template #icone><i class="bi bi-hourglass-split"></i></template>
      </CardContador>
    </div>

    <div class="surface surface-pad ocupacao">
      <div class="ocupacao-top">
        <strong>Ocupação dos quartos</strong>
        <span class="text-muted-app">{{ ocupados }} ocupados · {{ disponiveis }} disponíveis</span>
      </div>
      <div class="barra"><div class="barra-fill" :style="{ width: percentual + '%' }"></div></div>
    </div>

    <ListagemReservas ref="lista" />
  </div>
</template>

<script>
import CardContador from '../components/Cards.vue';
import ListagemReservas from '../components/listaReservas.vue';
import { userApi, roomsApi, reservationApi } from '../utils/axios';
import { getErrorMessage } from '../utils/errors';

export default {
  name: 'HomeView',
  components: { CardContador, ListagemReservas },
  data() {
    return {
      totais: { reservas: '...', quartos: '...', usuarios: '...', pendentes: '...' },
      disponiveis: 0,
      ocupados: 0,
      erro: '',
    };
  },
  computed: {
    percentual() {
      const total = this.disponiveis + this.ocupados;
      return total ? Math.round((this.ocupados / total) * 100) : 0;
    },
  },
  mounted() { this.carregar(); },
  methods: {
    async carregar() {
      try {
        const [res, qua, usu] = await Promise.all([reservationApi.get('/listar'), roomsApi.get('/listar'), userApi.get('/listar')]);
        const reservas = Array.isArray(res.data) ? res.data : [];
        const quartos = Array.isArray(qua.data) ? qua.data : [];
        this.totais = {
          reservas: reservas.length,
          quartos: quartos.length,
          usuarios: Array.isArray(usu.data) ? usu.data.length : 0,
          pendentes: reservas.filter((r) => r.status_pagamento !== 'PAGO').length,
        };
        this.disponiveis = quartos.filter((q) => q.disponivel).length;
        this.ocupados = quartos.length - this.disponiveis;
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar os indicadores.');
      }
    },
  },
};
</script>

<style scoped>
.stats { margin-bottom: 20px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.ocupacao { margin-bottom: 20px; }
.ocupacao-top { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.barra { height: 12px; border-radius: 999px; background: var(--c-success-50); overflow: hidden; }
.barra-fill { height: 100%; background: linear-gradient(90deg, var(--c-accent), var(--c-accent-600)); border-radius: 999px; transition: width .6s ease; }
.alert-app { margin-bottom: 16px; }
</style>
