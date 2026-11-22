<template>
  <AuthLayout>
    <div class="denied">
      <div class="lock"><i class="bi bi-lock-fill"></i></div>
      <h2>Acesso negado</h2>
      <p>Você não tem permissão para acessar esta página. Se acredita que isso é um engano, fale com o administrador.</p>
      <router-link to="/" class="btn-app block">
        <i class="bi bi-house-door"></i> Voltar para o início
      </router-link>
    </div>
  </AuthLayout>
</template>

<script>
import AuthLayout from '@/components/AuthLayout.vue';

export default {
  name: 'NaoAutorizado',
  components: { AuthLayout },
};
</script>

<style scoped>
.denied { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.lock {
  width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center;
  background: var(--c-danger-50); color: var(--c-danger); font-size: 2rem;
}
.denied h2 { margin: 6px 0 0; font-size: 1.7rem; }
.denied p { margin: 0 0 10px; color: var(--c-muted); }
.btn-app { text-decoration: none; }
</style>
