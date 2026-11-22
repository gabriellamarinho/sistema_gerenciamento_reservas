import { reactive } from 'vue';

// Diálogo de confirmação baseado em Promise (substitui o confirm() do navegador).
//   if (await confirmDialog({ title: 'Excluir?', message: '...', danger: true })) { ... }
export const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  confirmText: 'Confirmar',
  cancelText: 'Cancelar',
  danger: false,
  resolver: null,
});

export function confirmDialog({
  title = 'Confirmar ação',
  message = '',
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    Object.assign(confirmState, { open: true, title, message, confirmText, cancelText, danger, resolver: resolve });
  });
}

export function resolveConfirm(valor) {
  const r = confirmState.resolver;
  confirmState.open = false;
  confirmState.resolver = null;
  if (r) r(valor);
}
