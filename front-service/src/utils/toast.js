import { reactive } from 'vue';

// Notificações rápidas (substituem os alert() do navegador).
export const toastState = reactive({ items: [] });
let seq = 0;

function push(type, message, timeout) {
  const id = ++seq;
  toastState.items.push({ id, type, message });
  if (timeout > 0) setTimeout(() => dismiss(id), timeout);
  return id;
}

export function dismiss(id) {
  const i = toastState.items.findIndex((t) => t.id === id);
  if (i !== -1) toastState.items.splice(i, 1);
}

export const toast = {
  success: (message) => push('success', message, 3800),
  error: (message) => push('error', message, 6500),
  info: (message) => push('info', message, 4200),
};
