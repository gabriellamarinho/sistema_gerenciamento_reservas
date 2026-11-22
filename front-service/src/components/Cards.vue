<template>
  <div class="stat surface" :class="cor">
    <div class="stat-icon"><slot name="icone"></slot></div>
    <div class="stat-info">
      <span class="stat-value">{{ formatarContagem(valor) }}</span>
      <span class="stat-label">{{ titulo }}</span>
      <span class="stat-sub">{{ descricao }}</span>
    </div>
  </div>
</template>

<script>
export default {
  name: 'CardContador',
  props: {
    titulo: String,
    descricao: String,
    cor: { type: String, default: 'primary' }, // primary | gold | green | blue
    valor: { type: [Number, String], default: '...' },
  },
  methods: {
    formatarContagem(v) {
      return typeof v === 'number' ? v.toLocaleString('pt-BR') : v;
    },
  },
};
</script>

<style scoped>
.stat { display: flex; align-items: center; gap: 16px; padding: 20px 22px; }
.stat-icon { width: 54px; height: 54px; border-radius: 16px; display: grid; place-items: center; font-size: 1.5rem; flex-shrink: 0; }
.primary .stat-icon { background: var(--c-primary-50); color: var(--c-primary); }
.gold .stat-icon { background: var(--c-accent-50); color: var(--c-accent-600); }
.green .stat-icon { background: var(--c-success-50); color: var(--c-success); }
.blue .stat-icon { background: var(--c-info-50); color: var(--c-info); }
.stat-info { display: flex; flex-direction: column; line-height: 1.2; min-width: 0; }
.stat-value { font-family: var(--font-display); font-size: 2rem; font-weight: 700; color: var(--c-primary); }
.stat-label { font-weight: 600; }
.stat-sub { font-size: 0.8rem; color: var(--c-muted); }
</style>
