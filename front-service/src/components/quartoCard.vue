<template>
  <div class="quarto-card surface card-hover" :class="{ indisponivel: !quarto.disponivel }" @click="aoClicarCard">
    <div class="foto" :style="{ backgroundImage: `url(${imagem})` }">
      <span class="badge-app foto-badge" :class="quarto.disponivel ? 'success' : 'danger'">
        {{ quarto.disponivel ? 'Disponível' : 'Ocupado' }}
      </span>
    </div>
    <div class="corpo">
      <div class="titulo">
        <h3>Quarto {{ quarto.numero_quarto }}</h3>
        <span class="price">{{ formatCurrency(quarto.preco) }}<small> /noite</small></span>
      </div>
      <p class="info"><i class="bi bi-door-open"></i> {{ quarto.tipo }}</p>
      <p class="info">
        <i class="bi bi-people"></i> {{ quarto.capacidade }}
        {{ quarto.capacidade > 1 ? 'pessoas' : 'pessoa' }}
      </p>
    </div>
    <div v-if="isAdmin || isUser" class="rodape">
      <button v-if="isAdmin" type="button" class="btn-app secondary block" @click.stop="editar">
        <i class="bi bi-pencil-square"></i> Editar
      </button>
      <button
        v-if="isUser"
        type="button"
        class="btn-app gold block"
        :disabled="!quarto.disponivel"
        @click.stop="reservar"
      >
        <i class="bi bi-calendar-check"></i>
        {{ quarto.disponivel ? 'Reservar' : 'Indisponível' }}
      </button>
    </div>
  </div>
</template>

<script>
import { formatCurrency } from '@/utils/currency';
import pexels1 from '@/assets/pexels1.jpg';
import pexels2 from '@/assets/pexels2.jpg';
import pexels3 from '@/assets/pexels3.jpg';

const IMAGENS = [pexels1, pexels2, pexels3];

export default {
  name: 'QuartoCard',
  props: {
    quarto: { type: Object, required: true },
    isAdmin: { type: Boolean, default: false },
    isUser: { type: Boolean, default: false },
  },
  emits: ['editar', 'reservar'],
  computed: {
    imagem() {
      const n = Math.abs(Number(this.quarto.numero_quarto)) || 0;
      return IMAGENS[n % 3];
    },
  },
  methods: {
    formatCurrency,
    editar() {
      this.$emit('editar', this.quarto.numero_quarto);
    },
    reservar() {
      if (this.quarto.disponivel) this.$emit('reservar', this.quarto);
    },
    aoClicarCard() {
      if (this.isAdmin) this.editar();
    },
  },
};
</script>

<style scoped>
.quarto-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
  min-width: 0;
  cursor: default;
}
.quarto-card.indisponivel .foto {
  filter: grayscale(0.7);
}
.foto {
  position: relative;
  height: 160px;
  background-size: cover;
  background-position: center;
}
.foto-badge {
  position: absolute;
  top: 12px;
  right: 12px;
}
.corpo {
  padding: 16px 18px 8px;
  flex: 1;
}
.titulo {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}
.titulo h3 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.2rem;
  color: var(--c-primary);
}
.titulo small {
  font-size: 0.75rem;
  color: var(--c-muted);
  font-weight: 400;
}
.info {
  margin: 4px 0;
  color: var(--c-muted);
  font-size: 0.92rem;
}
.info i {
  color: var(--c-accent);
  margin-right: 6px;
}
.rodape {
  padding: 12px 18px 18px;
  display: flex;
  gap: 8px;
}
.btn-app:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
</style>
