<template>
  <Teleport to="body">
    <transition name="modal-fade">
      <div
        v-if="isVisible"
        class="modal-overlay"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @mousedown.self="onBackdrop"
      >
        <div class="modal-card" :class="`size-${size}`" ref="card">
          <header class="modal-head">
            <div class="modal-head-text">
              <h3 :id="titleId">{{ title }}</h3>
              <p v-if="subtitle">{{ subtitle }}</p>
            </div>
            <button type="button" class="modal-x" aria-label="Fechar" @click="$emit('close')">
              <i class="bi bi-x-lg"></i>
            </button>
          </header>

          <div class="modal-content">
            <slot />
          </div>

          <footer v-if="$slots.footer" class="modal-foot">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script>
let contador = 0;

// Casca padrão de todos os modais: overlay, Esc para fechar, clique fora,
// bloqueio de scroll, foco no primeiro campo e animação de entrada/saída.
export default {
  name: 'BaseModal',
  props: {
    isVisible: { type: Boolean, default: false },
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    size: { type: String, default: 'md' }, // sm | md | lg
    closeOnBackdrop: { type: Boolean, default: true },
  },
  emits: ['close'],
  data() {
    return { titleId: `modal-title-${++contador}` };
  },
  watch: {
    isVisible: {
      immediate: true,
      handler(aberto) {
        if (aberto) {
          document.body.classList.add('modal-open');
          document.addEventListener('keydown', this.onKeydown);
          this.$nextTick(() => {
            const alvo = this.$refs.card?.querySelector(
              'input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])'
            );
            if (alvo) alvo.focus();
          });
        } else {
          this.liberar();
        }
      },
    },
  },
  beforeUnmount() {
    this.liberar();
  },
  methods: {
    liberar() {
      document.body.classList.remove('modal-open');
      document.removeEventListener('keydown', this.onKeydown);
    },
    onKeydown(e) {
      if (e.key === 'Escape') this.$emit('close');
    },
    onBackdrop() {
      if (this.closeOnBackdrop) this.$emit('close');
    },
  },
};
</script>

<style>
body.modal-open { overflow: hidden; }

.modal-overlay {
  position: fixed; inset: 0; z-index: 2000;
  display: flex; align-items: center; justify-content: center; padding: 20px;
  background: rgba(15, 28, 44, 0.55); backdrop-filter: blur(3px);
}
.modal-card {
  width: 100%; max-height: calc(100vh - 40px); display: flex; flex-direction: column;
  background: var(--c-surface); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg);
  overflow: hidden; border: 1px solid var(--c-border);
}
.modal-card.size-sm { max-width: 420px; }
.modal-card.size-md { max-width: 560px; }
.modal-card.size-lg { max-width: 760px; }

.modal-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
  padding: 20px 24px 16px; border-bottom: 1px solid var(--c-border);
  background: linear-gradient(180deg, #fbf9f4, #fff);
}
.modal-head h3 { margin: 0; font-size: 1.3rem; }
.modal-head p { margin: 4px 0 0; color: var(--c-muted); font-size: 0.9rem; }
.modal-x {
  border: none; background: transparent; color: var(--c-muted); cursor: pointer;
  width: 34px; height: 34px; border-radius: 8px; font-size: 1rem; flex-shrink: 0;
}
.modal-x:hover { background: var(--c-primary-50); color: var(--c-primary); }
.modal-content { padding: 22px 24px; overflow-y: auto; }
.modal-foot {
  display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px;
  padding: 14px 24px 18px; border-top: 1px solid var(--c-border); background: #fbf9f4;
}
.modal-foot .push-left { margin-right: auto; }

.modal-fade-enter-active, .modal-fade-leave-active { transition: opacity .22s ease; }
.modal-fade-enter-active .modal-card, .modal-fade-leave-active .modal-card { transition: transform .22s ease, opacity .22s ease; }
.modal-fade-enter-from, .modal-fade-leave-to { opacity: 0; }
.modal-fade-enter-from .modal-card, .modal-fade-leave-to .modal-card { transform: translateY(16px) scale(.98); opacity: 0; }
</style>
