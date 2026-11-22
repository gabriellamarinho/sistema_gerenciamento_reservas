<template>
  <BaseModal :is-visible="isVisible" title="Pagar reserva" :subtitle="subtitulo" size="sm" @close="fechar">
    <div v-if="reserva" class="pay">
      <div class="total">
        <span>Total a pagar</span>
        <strong class="price">{{ formatCurrency(reserva.preco_reserva) }}</strong>
      </div>

      <fieldset class="metodos" :disabled="saving">
        <legend>Forma de pagamento</legend>
        <label
          v-for="m in metodos" :key="m" class="metodo" :class="{ ativo: metodo === m }"
        >
          <input v-model="metodo" type="radio" name="metodo" :value="m" />
          <i class="bi" :class="icone(m)"></i>
          <span>{{ rotuloMetodo(m) }}</span>
        </label>
      </fieldset>

      <p v-if="provedor === 'simulated'" class="alert-app info">
        <i class="bi bi-shield-check"></i> Ambiente de demonstração: o pagamento é simulado e nenhuma cobrança real é feita.
      </p>
      <p v-if="erro" class="alert-app error" role="alert">{{ erro }}</p>
    </div>

    <template #footer>
      <button type="button" class="btn-app secondary" :disabled="saving" @click="fechar">Cancelar</button>
      <button type="button" class="btn-app gold" :disabled="saving || !metodo" @click="pagar">
        <i class="bi bi-lock-fill"></i> {{ saving ? 'Processando...' : 'Pagar agora' }}
      </button>
    </template>
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';
import { reservationApi } from '../../utils/axios';
import { toast } from '../../utils/toast';
import { getErrorMessage } from '../../utils/errors';
import { formatCurrency } from '../../utils/currency';
import { carregarMetodosPagamento, rotuloMetodo, ICONES_METODO } from '../../utils/pagamento';
import { session, ROLES } from '../../utils/auth';

// Pagamento de uma reserva pendente. Usado pelo usuário (Minhas Reservas) e pelo admin.
//   <ModalPagamento :is-visible :reserva @close @paid />
export default {
  name: 'ModalPagamento',
  components: { BaseModal },
  props: {
    isVisible: { type: Boolean, default: false },
    reserva: { type: Object, default: null },
  },
  emits: ['close', 'paid'],
  data() {
    return { metodos: [], provedor: '', metodo: '', saving: false, erro: '' };
  },
  computed: {
    subtitulo() {
      return this.reserva ? `Reserva #${this.reserva.id_reserva} · Quarto ${this.reserva.numero_quarto}` : '';
    },
  },
  watch: {
    isVisible: {
      immediate: true,
      async handler(aberto) {
        if (!aberto) return;
        this.metodo = '';
        this.erro = '';
        const { provedor, metodos } = await carregarMetodosPagamento();
        this.provedor = provedor;
        this.metodos = session.role === ROLES.USER ? metodos.filter((m) => m !== 'dinheiro') : metodos;
        this.metodo = this.metodos[0] || '';
      },
    },
  },
  methods: {
    formatCurrency,
    rotuloMetodo,
    icone: (m) => ICONES_METODO[m] || 'bi-wallet2',
    fechar() {
      if (!this.saving) this.$emit('close');
    },
    async pagar() {
      this.saving = true;
      this.erro = '';
      try {
        const { data } = await reservationApi.post(`/pagar/${this.reserva.id_reserva}`, { metodo_pagamento: this.metodo });
        toast.success('Pagamento aprovado! Obrigado.');
        this.$emit('paid', data);
        this.$emit('close');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível processar o pagamento.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.pay { display: flex; flex-direction: column; gap: 18px; }
.total {
  display: flex; align-items: center; justify-content: space-between; padding: 14px 18px;
  border-radius: 12px; background: var(--c-accent-50); border: 1px solid #f0dfb9; color: var(--c-primary); font-weight: 600;
}
.total .price { font-size: 1.7rem; }
.metodos { border: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.metodos legend { font-size: 0.85rem; font-weight: 600; color: var(--c-primary); margin-bottom: 8px; padding: 0; }
.metodo {
  display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; cursor: pointer;
  border: 1.5px solid var(--c-border); background: #fff; transition: border-color .15s ease, background .15s ease;
}
.metodo:hover { border-color: #cdbf9f; }
.metodo.ativo { border-color: var(--c-accent); background: var(--c-accent-50); }
.metodo input { accent-color: var(--c-accent-600); }
.metodo i { font-size: 1.25rem; color: var(--c-primary); }
.metodo span { font-weight: 600; }
.alert-app { margin: 0; }
</style>
