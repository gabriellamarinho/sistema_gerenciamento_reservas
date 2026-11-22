<template>
  <BaseModal :is-visible="state.open" :title="state.title" size="sm" @close="resolveConfirm(false)">
    <p class="confirm-message">{{ state.message }}</p>
    <template #footer>
      <button type="button" class="btn-app secondary" @click="resolveConfirm(false)">{{ state.cancelText }}</button>
      <button type="button" class="btn-app" :class="state.danger ? 'danger' : ''" @click="resolveConfirm(true)">
        {{ state.confirmText }}
      </button>
    </template>
  </BaseModal>
</template>

<script>
import BaseModal from './BaseModal.vue';
import { confirmState, resolveConfirm } from '../utils/confirm';

export default {
  name: 'ConfirmDialog',
  components: { BaseModal },
  computed: {
    state() {
      return confirmState;
    },
  },
  methods: { resolveConfirm },
};
</script>

<style scoped>
.confirm-message { margin: 0; color: var(--c-text); line-height: 1.55; }
</style>
