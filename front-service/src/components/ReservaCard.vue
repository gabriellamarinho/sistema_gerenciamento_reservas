<template>
  <div class="reserva-card surface card-hover" @click="$emit('open-popup', reserva.id_reserva)">
    <div class="topo">
      <h3>Reserva #{{ reserva.id_reserva }}</h3>
      <span v-if="pago" class="badge-app success">
        <i class="bi bi-check-circle"></i> Pago<template v-if="reserva.metodo_pagamento"> · {{ rotuloMetodo(reserva.metodo_pagamento) }}</template>
      </span>
      <span v-else class="badge-app warning"><i class="bi bi-hourglass-split"></i> Pendente</span>
    </div>
    <ul class="dados">
      <li v-if="mostrarNomeUsuario"><i class="bi bi-person"></i> {{ nomeUsuario || 'Carregando...' }}</li>
      <li><i class="bi bi-door-open"></i> Quarto {{ reserva.numero_quarto }}</li>
      <li>
        <i class="bi bi-calendar-event"></i>
        {{ formatDate(reserva.check_in) }} <i class="bi bi-arrow-right seta"></i> {{ formatDate(reserva.check_out) }}
      </li>
      <li>
        <i class="bi bi-people"></i> {{ reserva.numero_pessoas }}
        {{ reserva.numero_pessoas > 1 ? 'pessoas' : 'pessoa' }}
      </li>
      <li class="muted"><i class="bi bi-clock-history"></i> Reservado em {{ formatDateLocal(reserva.data_reserva) }}</li>
    </ul>
    <div class="rodape">
      <span class="price">{{ formatCurrency(reserva.preco_reserva) }}</span>
      <div class="row-actions">
        <button v-if="podePagar" type="button" class="btn-app gold sm" @click.stop="$emit('pagar', reserva)">
          <i class="bi bi-credit-card"></i> Pagar
        </button>
        <button type="button" class="btn-app ghost sm" @click.stop="$emit('open-popup', reserva.id_reserva)">
          Detalhes
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { formatDate, formatDateLocal } from '@/utils/date';
import { formatCurrency } from '@/utils/currency';
import { rotuloMetodo, statusPagamento } from '@/utils/pagamento';

export default {
  name: 'ReservaCard',
  props: {
    reserva: { type: Object, required: true },
    nomeUsuario: { type: String, default: '' },
    mostrarNomeUsuario: { type: Boolean, default: false },
    mostrarPagar: { type: Boolean, default: false },
  },
  emits: ['open-popup', 'pagar'],
  computed: {
    pago() {
      return statusPagamento(this.reserva) === 'PAGO';
    },
    podePagar() {
      return this.mostrarPagar && this.reserva.status_pagamento !== 'PAGO';
    },
  },
  methods: { formatDate, formatDateLocal, formatCurrency, rotuloMetodo },
};
</script>

<style scoped>
.reserva-card {
  display: flex;
  flex-direction: column;
  padding: 18px;
  cursor: pointer;
  min-width: 0;
}
.topo {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.topo h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.15rem;
  color: var(--c-primary);
}
.dados {
  list-style: none;
  margin: 0 0 14px;
  padding: 0;
  flex: 1;
}
.dados li {
  margin: 6px 0;
  font-size: 0.92rem;
  color: var(--c-text);
}
.dados li.muted {
  color: var(--c-muted);
  font-size: 0.85rem;
}
.dados i {
  color: var(--c-accent);
  margin-right: 6px;
}
.dados i.seta {
  margin: 0 2px;
  color: var(--c-muted);
}
.rodape {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  border-top: 1px solid var(--c-border);
  padding-top: 12px;
}
</style>
