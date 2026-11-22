<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Minhas reservas</h1>
        <p class="page-subtitle">Acompanhe suas estadias e pagamentos.</p>
      </div>
    </div>

    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando reservas...</div>
    <div v-else-if="erro" class="alert-app error">{{ erro }}</div>
    <div v-else-if="reservas.length === 0" class="empty-state">
      <i class="bi bi-calendar-x"></i>
      <p>Você ainda não fez nenhuma reserva.</p>
      <button type="button" class="btn-app gold" @click="$router.push('/viewroom')">
        <i class="bi bi-search"></i> Ver quartos
      </button>
    </div>
    <template v-else>
      <div class="resumo">
        <div class="surface surface-pad item">
          <span class="rotulo">Total de reservas</span>
          <strong>{{ reservas.length }}</strong>
        </div>
        <div class="surface surface-pad item">
          <span class="rotulo">Pendentes de pagamento</span>
          <strong>{{ pendentes }}</strong>
        </div>
        <div class="surface surface-pad item">
          <span class="rotulo">Valor total</span>
          <strong>{{ formatCurrency(valorTotal) }}</strong>
        </div>
      </div>

      <div class="filtro">
        <button
          v-for="f in filtros"
          :key="f.valor"
          type="button"
          class="btn-app sm"
          :class="filtro === f.valor ? 'gold' : 'secondary'"
          @click="filtro = f.valor"
        >{{ f.rotulo }}</button>
      </div>

      <div v-if="filtradas.length === 0" class="empty-state">
        <i class="bi bi-funnel"></i>
        <p>Nenhuma reserva neste filtro.</p>
      </div>
      <div v-else class="grid-cards">
        <ReservaCard
          v-for="r in filtradas"
          :key="r.id_reserva"
          :reserva="r"
          :mostrar-pagar="true"
          @pagar="abrirPagamento"
        />
      </div>
    </template>

    <ModalPagamento
      :is-visible="modalAberto"
      :reserva="selecionada"
      @close="fechar"
      @paid="carregar"
    />
  </div>
</template>

<script>
import ReservaCard from '@/components/ReservaCard.vue';
import ModalPagamento from '@/components/modals/ModalPagamento.vue';
import { reservationApi } from '@/utils/axios';
import { session } from '@/utils/auth';
import { formatCurrency } from '@/utils/currency';
import { statusPagamento } from '@/utils/pagamento';
import { getErrorMessage } from '@/utils/errors';

export default {
  name: 'MinhasReservas',
  components: { ReservaCard, ModalPagamento },
  data() {
    return {
      reservas: [],
      loading: true,
      erro: '',
      filtro: 'todas',
      filtros: [
        { valor: 'todas', rotulo: 'Todas' },
        { valor: 'pendentes', rotulo: 'Pendentes' },
        { valor: 'pagas', rotulo: 'Pagas' },
      ],
      modalAberto: false,
      selecionada: null,
    };
  },
  computed: {
    pendentes() {
      return this.reservas.filter((r) => statusPagamento(r) !== 'PAGO').length;
    },
    valorTotal() {
      return this.reservas.reduce((s, r) => s + (Number(r.preco_reserva) || 0), 0);
    },
    filtradas() {
      if (this.filtro === 'pendentes') return this.reservas.filter((r) => statusPagamento(r) !== 'PAGO');
      if (this.filtro === 'pagas') return this.reservas.filter((r) => statusPagamento(r) === 'PAGO');
      return this.reservas;
    },
  },
  created() {
    this.carregar();
  },
  methods: {
    formatCurrency,
    async carregar() {
      this.erro = '';
      try {
        const { data } = await reservationApi.get('/reservasusuario/' + session.id);
        this.reservas = Array.isArray(data) ? data : [];
      } catch (err) {
        this.reservas = [];
        this.erro = getErrorMessage(err, 'Não foi possível carregar suas reservas.');
      } finally {
        this.loading = false;
      }
    },
    abrirPagamento(reserva) {
      this.selecionada = reserva;
      this.modalAberto = true;
    },
    fechar() {
      this.modalAberto = false;
      this.selecionada = null;
    },
  },
};
</script>

<style scoped>
.resumo {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}
.item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rotulo {
  font-size: 0.82rem;
  color: var(--c-muted);
}
.item strong {
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--c-primary);
}
.filtro {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
</style>
