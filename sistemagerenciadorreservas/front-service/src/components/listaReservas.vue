<template>
  <section class="surface lista">
    <div class="lista-head">
      <h2 class="section-title">Reservas recentes</h2>
      <button type="button" class="btn-app secondary sm" @click="irParaReservasView">Ver todas <i class="bi bi-arrow-right"></i></button>
    </div>

    <p v-if="erro" class="alert-app error">{{ erro }}</p>

    <div class="table-wrap">
      <table class="table-app">
        <thead>
          <tr><th>Reserva</th><th>Cliente</th><th>Quarto</th><th>Check-in</th><th>Check-out</th><th>Pessoas</th><th>Total</th><th>Pagamento</th></tr>
        </thead>
        <tbody>
          <tr v-if="loading"><td colspan="8"><div class="loading-line"><span class="spinner"></span> Carregando reservas...</div></td></tr>
          <tr v-else-if="!reservasComNomes.length"><td colspan="8" class="text-muted-app">Nenhuma reserva encontrada.</td></tr>
          <tr v-for="r in reservasComNomes" :key="r.id_reserva">
            <td>#{{ r.id_reserva }}</td>
            <td>{{ r.nome_usuario }}</td>
            <td>{{ r.numero_quarto }}</td>
            <td>{{ formatDate(r.check_in) }}</td>
            <td>{{ formatDate(r.check_out) }}</td>
            <td>{{ r.numero_pessoas }}</td>
            <td><strong>{{ formatCurrency(r.preco_reserva) }}</strong></td>
            <td><span class="badge-app" :class="r.status_pagamento === 'PAGO' ? 'success' : 'warning'">{{ r.status_pagamento === 'PAGO' ? 'Pago' : 'Pendente' }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script>
import { userApi, reservationApi } from '../utils/axios';
import { getErrorMessage } from '../utils/errors';
import { formatDate } from '../utils/date';
import { formatCurrency } from '../utils/currency';

export default {
  name: 'ListagemReservas',
  data() {
    return { reservas: [], nomes: {}, loading: false, erro: '', limite: 10 };
  },
  computed: {
    reservasComNomes() {
      return this.reservas.slice(0, this.limite).map((r) => ({ ...r, nome_usuario: this.nomes[r.usuario_id] || `Usuário #${r.usuario_id}` }));
    },
  },
  mounted() { this.fetchReservasRecentes(); },
  methods: {
    formatDate, formatCurrency,
    async fetchReservasRecentes() {
      this.loading = true;
      this.erro = '';
      try {
        const [res, usu] = await Promise.all([reservationApi.get('/listar'), userApi.get('/listar')]);
        this.reservas = Array.isArray(res.data) ? res.data : [];
        this.nomes = Object.fromEntries((Array.isArray(usu.data) ? usu.data : []).map((u) => [u.usuario_id, u.nome]));
      } catch (e) {
        this.reservas = [];
        this.erro = getErrorMessage(e, 'Não foi possível carregar as reservas.');
      } finally {
        this.loading = false;
      }
    },
    irParaReservasView() { this.$router.push({ name: 'Reservas' }); },
  },
};
</script>

<style scoped>
.lista { padding: 20px 22px; }
.lista-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.lista-head .section-title { margin: 0; }
.alert-app { margin-bottom: 12px; }
</style>
