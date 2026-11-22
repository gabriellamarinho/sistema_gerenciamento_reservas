<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Reservas</h1>
        <p class="page-subtitle">Acompanhe, edite e cobre as reservas.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn-app gold" @click="abrirCriacao"><i class="bi bi-plus-lg"></i> Nova reserva</button>
      </div>
    </div>

    <div class="filtros">
      <input v-model="busca" type="search" class="input-app" placeholder="Buscar por nº da reserva, quarto ou hóspede..." />
      <select v-model="filtro" class="select-app">
        <option value="todas">Todas</option>
        <option value="pendentes">Pagamento pendente</option>
        <option value="pagas">Pagas</option>
      </select>
    </div>

    <p v-if="erro" class="alert-app error">{{ erro }}</p>
    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando reservas...</div>

    <div v-else-if="filtradas.length" class="grid-cards">
      <ReservaCard
        v-for="r in filtradas" :key="r.id_reserva" :reserva="r"
        :nome-usuario="r.nome_usuario" :mostrar-nome-usuario="true" :mostrar-pagar="true"
        @open-popup="abrirEdicao" @pagar="abrirPagamento"
      />
    </div>
    <div v-else-if="!erro" class="empty-state">
      <i class="bi bi-calendar-x"></i>
      <h3>Nenhuma reserva encontrada</h3>
      <p>Ajuste os filtros ou crie uma nova reserva.</p>
    </div>

    <ReservaModal :is-visible="modalAberto" :reserva-to-edit="selecionada" @close="fechar" @saved="carregar" @deleted="carregar" />
    <ModalPagamento :is-visible="pagamentoAberto" :reserva="paga" @close="pagamentoAberto = false" @paid="carregar" />
  </div>
</template>

<script>
import ReservaCard from '@/components/ReservaCard.vue';
import ReservaModal from '@/components/modals/ModalReserva.vue';
import ModalPagamento from '@/components/modals/ModalPagamento.vue';
import { userApi, reservationApi } from '../utils/axios';
import { getErrorMessage } from '../utils/errors';

export default {
  name: 'ReservasPage',
  components: { ReservaCard, ReservaModal, ModalPagamento },
  data() {
    return { reservas: [], nomes: {}, loading: true, erro: '', modalAberto: false, selecionada: null, pagamentoAberto: false, paga: null, busca: '', filtro: 'todas' };
  },
  computed: {
    comNomes() {
      return this.reservas.map((r) => ({ ...r, nome_usuario: this.nomes[r.usuario_id] || `Usuário #${r.usuario_id}` }));
    },
    filtradas() {
      const t = this.busca.trim().toLowerCase();
      return this.comNomes
        .filter((r) => (this.filtro === 'pendentes' ? r.status_pagamento !== 'PAGO' : this.filtro === 'pagas' ? r.status_pagamento === 'PAGO' : true))
        .filter((r) => !t || String(r.id_reserva).includes(t) || String(r.numero_quarto).includes(t) || r.nome_usuario.toLowerCase().includes(t));
    },
  },
  created() { this.carregar(); },
  methods: {
    async carregar() {
      this.erro = '';
      try {
        const [res, usu] = await Promise.all([reservationApi.get('/listar'), userApi.get('/listar')]);
        this.reservas = Array.isArray(res.data) ? res.data : [];
        this.nomes = Object.fromEntries((Array.isArray(usu.data) ? usu.data : []).map((u) => [u.usuario_id, u.nome]));
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar as reservas.');
      } finally {
        this.loading = false;
      }
    },
    abrirCriacao() { this.selecionada = null; this.modalAberto = true; },
    abrirEdicao(id) {
      this.selecionada = this.reservas.find((r) => r.id_reserva === id) || null;
      this.modalAberto = !!this.selecionada;
    },
    fechar() { this.modalAberto = false; this.selecionada = null; },
    abrirPagamento(reserva) { this.paga = reserva; this.pagamentoAberto = true; },
  },
};
</script>

<style scoped>
.filtros { display: grid; grid-template-columns: 1fr 220px; gap: 12px; margin-bottom: 20px; }
.alert-app { margin-bottom: 16px; }
@media (max-width: 560px) { .filtros { grid-template-columns: 1fr; } }
</style>
