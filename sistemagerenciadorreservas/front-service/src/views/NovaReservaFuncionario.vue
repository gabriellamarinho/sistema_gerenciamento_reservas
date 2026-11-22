<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Nova reserva</h1>
        <p class="page-subtitle">Cadastre uma reserva para um hóspede.</p>
      </div>
    </div>

    <div v-if="ultima" class="surface surface-pad sucesso">
      <i class="bi bi-check-circle-fill"></i>
      <div>
        <h3>Reserva #{{ ultima.reserva.id_reserva }} cadastrada!</h3>
        <p>
          Quarto {{ ultima.reserva.numero_quarto }} · total {{ formatCurrency(ultima.reserva.preco_reserva) }} ·
          pagamento {{ ultima.pagamento?.status === 'PAGO' ? 'aprovado (' + rotuloMetodo(ultima.pagamento.metodo) + ')' : 'pendente' }}
        </p>
      </div>
      <button type="button" class="btn-app gold" @click="nova"><i class="bi bi-plus-lg"></i> Cadastrar outra</button>
    </div>

    <div v-else class="surface surface-pad form-card">
      <ReservaForm :key="chave" :show-cancel="false" @saved="ultima = $event" />
    </div>
  </div>
</template>

<script>
import ReservaForm from '../components/ReservaForm.vue';
import { formatCurrency } from '../utils/currency';
import { rotuloMetodo } from '../utils/pagamento';

// Única tela do perfil "funcionário": cadastrar reservas.
export default {
  name: 'NovaReservaFuncionario',
  components: { ReservaForm },
  data() { return { ultima: null, chave: 0 }; },
  methods: {
    formatCurrency, rotuloMetodo,
    nova() { this.ultima = null; this.chave++; },
  },
};
</script>

<style scoped>
.form-card { max-width: 760px; }
.sucesso { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; max-width: 760px; border-color: #bfe3cf; background: var(--c-success-50); }
.sucesso > i { font-size: 2.2rem; color: var(--c-success); }
.sucesso div { flex: 1; min-width: 200px; }
.sucesso h3 { margin: 0 0 2px; font-size: 1.2rem; }
.sucesso p { margin: 0; color: var(--c-muted); }
</style>
