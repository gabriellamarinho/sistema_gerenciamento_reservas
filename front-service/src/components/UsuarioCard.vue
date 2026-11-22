<template>
  <div class="usuario-card surface card-hover" role="button" tabindex="0" @click="abrir" @keydown.enter="abrir">
    <div class="avatar" :class="usuario.role">{{ iniciais }}</div>
    <div class="info">
      <h3>{{ usuario.nome }}</h3>
      <p><i class="bi bi-envelope"></i> {{ usuario.email }}</p>
      <span class="badge-app" :class="badge">{{ rotulo }}</span>
    </div>
    <button type="button" class="btn-app secondary sm" @click.stop="abrir"><i class="bi bi-pencil"></i> Editar</button>
  </div>
</template>

<script>
import { ROLE_LABELS } from '../utils/auth';

export default {
  name: 'UsuarioCard',
  props: { usuario: { type: Object, required: true } },
  emits: ['open-popup'],
  computed: {
    rotulo() { return ROLE_LABELS[this.usuario.role] || this.usuario.role; },
    badge() { return { admin: 'gold', funcionario: 'info' }[this.usuario.role] || ''; },
    iniciais() {
      const p = (this.usuario.nome || '?').trim().split(/\s+/);
      return ((p[0]?.[0] || '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
    },
  },
  methods: {
    abrir() { this.$emit('open-popup', this.usuario.usuario_id); },
  },
};
</script>

<style scoped>
.usuario-card { display: flex; align-items: center; gap: 14px; padding: 16px 18px; cursor: pointer; }
.avatar { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; flex-shrink: 0; background: var(--c-primary-50); color: var(--c-primary); }
.avatar.admin { background: var(--c-accent-50); color: var(--c-accent-600); }
.avatar.funcionario { background: var(--c-info-50); color: var(--c-info); }
.info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
.info h3 { margin: 0; font-size: 1.05rem; font-family: var(--font-body); font-weight: 600; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.info p { margin: 0; color: var(--c-muted); font-size: 0.85rem; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
