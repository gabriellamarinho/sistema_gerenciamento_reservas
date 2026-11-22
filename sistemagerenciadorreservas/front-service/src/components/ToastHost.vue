<template>
  <Teleport to="body">
    <div class="toast-host" aria-live="polite">
      <transition-group name="toast">
        <div v-for="t in items" :key="t.id" class="toast-item" :class="t.type" role="status">
          <i class="bi" :class="icon(t.type)"></i>
          <span>{{ t.message }}</span>
          <button type="button" aria-label="Fechar" @click="dismiss(t.id)"><i class="bi bi-x"></i></button>
        </div>
      </transition-group>
    </div>
  </Teleport>
</template>

<script>
import { toastState, dismiss } from '../utils/toast';

export default {
  name: 'ToastHost',
  computed: {
    items() {
      return toastState.items;
    },
  },
  methods: {
    dismiss,
    icon(type) {
      return { success: 'bi-check-circle-fill', error: 'bi-exclamation-octagon-fill', info: 'bi-info-circle-fill' }[type];
    },
  },
};
</script>

<style scoped>
.toast-host {
  position: fixed; top: 18px; right: 18px; z-index: 3000;
  display: flex; flex-direction: column; gap: 10px; width: min(380px, calc(100vw - 36px));
}
.toast-item {
  display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border-radius: 12px;
  background: #fff; border: 1px solid var(--c-border); box-shadow: var(--shadow-lg);
  border-left-width: 5px; font-size: 0.92rem;
}
.toast-item > i:first-child { font-size: 1.1rem; margin-top: 1px; }
.toast-item span { flex: 1; }
.toast-item button { border: none; background: none; color: var(--c-muted); cursor: pointer; padding: 0; font-size: 1.2rem; line-height: 1; }
.toast-item.success { border-left-color: var(--c-success); } .toast-item.success > i:first-child { color: var(--c-success); }
.toast-item.error { border-left-color: var(--c-danger); } .toast-item.error > i:first-child { color: var(--c-danger); }
.toast-item.info { border-left-color: var(--c-info); } .toast-item.info > i:first-child { color: var(--c-info); }
.toast-enter-active, .toast-leave-active { transition: all .25s ease; }
.toast-enter-from { opacity: 0; transform: translateX(30px); }
.toast-leave-to { opacity: 0; transform: translateX(30px); }
</style>
