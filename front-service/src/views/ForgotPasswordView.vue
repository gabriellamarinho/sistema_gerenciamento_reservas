<template>
  <AuthLayout>
    <div class="head">
      <h2>Recuperar senha</h2>
      <p>Informe seu e-mail e enviaremos as instruções de redefinição.</p>
    </div>
    <form class="stack" @submit.prevent="handleForgotPassword" novalidate>
      <div class="field">
        <label for="email">E-mail</label>
        <input id="email" type="email" v-model.trim="email" class="input-app" placeholder="voce@exemplo.com" autocomplete="email" required />
      </div>
      <div v-if="error" class="alert-app error">{{ error }}</div>
      <div v-if="message" class="alert-app success">{{ message }}</div>
      <button type="submit" class="btn-app block" :disabled="loading">
        <span v-if="loading" class="spinner"></span>
        {{ loading ? 'Enviando...' : 'Enviar instruções' }}
      </button>
    </form>
    <div class="links">
      <router-link to="/login"><i class="bi bi-arrow-left"></i> Voltar para o login</router-link>
    </div>
  </AuthLayout>
</template>

<script>
import AuthLayout from '@/components/AuthLayout.vue';

export default {
  name: 'ForgotPasswordView',
  components: { AuthLayout },
  data() {
    return { email: '', loading: false, message: null, error: null, timer: null };
  },
  beforeUnmount() {
    clearTimeout(this.timer);
  },
  methods: {
    handleForgotPassword() {
      this.message = null;
      this.error = null;
      if (!/^\S+@\S+\.\S+$/.test(this.email)) {
        this.error = 'Por favor, informe um e-mail válido.';
        return;
      }
      this.loading = true;
      // Fluxo simulado: não há endpoint de recuperação no back-end.
      this.timer = setTimeout(() => {
        this.message = 'Se houver uma conta com esse e-mail, enviaremos as instruções para redefinir a senha.';
        this.email = '';
        this.loading = false;
      }, 1200);
    },
  },
};
</script>

<style scoped>
.head { margin-bottom: 22px; }
.head h2 { margin: 0 0 4px; font-size: 1.7rem; }
.head p { margin: 0; color: var(--c-muted); }
.links { margin-top: 22px; text-align: center; font-size: 0.92rem; }
.links a { color: var(--c-primary); font-weight: 600; text-decoration: none; }
.links a:hover { color: var(--c-accent-600); text-decoration: underline; }
</style>
