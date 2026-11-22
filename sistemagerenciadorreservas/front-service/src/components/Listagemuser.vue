<template>
  <div class="surface lista">
    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando reservas...</div>
    <div v-else-if="erro" class="alert-app error">{{ erro }}</div>
    <div v-else-if="reservas.length === 0" class="empty-state">
      <i class="bi bi-calendar-x"></i>
      <p>Você ainda não tem reservas.</p>
      <button type="button" class="btn-app gold" @click="$router.push('/viewroom')">
        <i class="bi bi-search"></i> Ver quartos
      </button>
    </div>
    <template v-else>
      <div class="table-wrap">
        <table class="table-app">
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Quarto</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Total</th>
              <th>Pagamento</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in reservas" :key="r.id_reserva">
              <td>#{{ r.id_reserva }}</td>
              <td>{{ r.numero_quarto }}</td>
              <td>{{ formatDate(r.check_in) }}</td>
              <td>{{ formatDate(r.check_out) }}</td>
              <td>{{ formatCurrency(r.preco_reserva) }}</td>
              <td>
                <span
                  class="badge-app"
                  :class="statusPagamento(r) === 'PAGO' ? 'success' : 'warning'"
                >{{ statusPagamento(r) === 'PAGO' ? 'Pago' : 'Pendente' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="rodape">
        <button type="button" class="btn-app secondary sm" @click="$router.push('/minhasReservas')">
          Ver todas <i class="bi bi-arrow-right"></i>
        </button>
      </div>
    </template>
  </div>
</template>

<script>
import { reservationApi } from '@/utils/axios';
import { session } from '@/utils/auth';
import { formatDate } from '@/utils/date';
import { formatCurrency } from '@/utils/currency';
import { statusPagamento } from '@/utils/pagamento';
import { getErrorMessage } from '@/utils/errors';

export default {
  name: 'ListagemUser',
  data() {
    return { reservas: [], loading: false, erro: '' };
  },
  mounted() {
    this.carregar();
  },
  methods: {
    formatDate,
    formatCurrency,
    statusPagamento,
    async carregar() {
      this.loading = true;
      this.erro = '';
      try {
        const { data } = await reservationApi.get('/reservasusuario/' + session.id);
        const lista = Array.isArray(data) ? data : [];
        this.reservas = [...lista].sort((a, b) => b.id_reserva - a.id_reserva).slice(0, 5);
      } catch (err) {
        this.reservas = [];
        this.erro = getErrorMessage(err, 'Não foi possível carregar suas reservas.');
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.lista {
  padding: 8px;
}
.rodape {
  display: flex;
  justify-content: flex-end;
  padding: 10px 8px 6px;
}
</style>
