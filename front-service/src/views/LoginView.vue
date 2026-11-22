<template>
  <AuthLayout>
    <div class="head">
      <h2>Bem-vindo(a) de volta</h2>
      <p>Entre com sua conta para continuar.</p>
    </div>
    <form class="stack" @submit.prevent="handleLogin" novalidate>
      <div class="field">
        <label for="email">E-mail</label>
        <input id="email" type="email" v-model.trim="email" class="input-app" placeholder="voce@exemplo.com" autocomplete="email" required />
      </div>
      <div class="field">
        <label for="senha">Senha</label>
        <div class="pw">
          <input id="senha" :type="mostrarSenha ? 'text' : 'password'" v-model="senha" class="input-app" placeholder="Sua senha" autocomplete="current-password" required />
          <button type="button" class="toggle" @click="mostrarSenha = !mostrarSenha" :aria-label="mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'">
            <i :class="['bi', mostrarSenha ? 'bi-eye-slash' : 'bi-eye']"></i>
          </button>
        </div>
      </div>
      <div v-if="error" class="alert-app error">{{ error }}</div>
      <button type="submit" class="btn-app block" :disabled="loading">
        <span v-if="loading" class="spinner"></span>
        {{ loading ? 'Entrando...' : 'Entrar' }}
      </button>
    </form>
    <div class="links">
      <router-link to="/forgot-password">Esqueceu a senha?</router-link>
      <span>Não tem conta? <router-link to="/register">Cadastre-se</router-link></span>
    </div>
  </AuthLayout>
</template>

<script>
import AuthLayout from '@/components/AuthLayout.vue';
import { userApi } from '@/utils/axios';
import { saveSession, clearSession, homeForRole } from '@/utils/auth';
import { getErrorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

export default {
  name: 'LoginView',
  components: { AuthLayout },
  data() {
    return { email: '', senha: '', mostrarSenha: false, loading: false, error: null };
  },
  methods: {
    async handleLogin() {
      if (!this.email || !this.senha) {
        this.error = 'Informe e-mail e senha.';
        return;
      }
      this.loading = true;
      this.error = null;
      try {
        const response = await userApi.post('/login', { email: this.email, senha: this.senha });
        const dados = saveSession(response.data.token);
        const destino = homeForRole(dados.role);
        if (destino === '/login') {
          clearSession();
          this.error = 'Seu perfil de acesso não é reconhecido. Contate o administrador.';
          return;
        }
        toast.success(`Bem-vindo(a), ${dados.nome || 'hóspede'}!`);
        this.$router.push(destino);
      } catch (err) {
        clearSession();
        this.error = getErrorMessage(err, 'Não foi possível entrar.');
      } finally {
        this.loading = false;
      }
    },
  },
};
</script>

<style scoped>
.head { margin-bottom: 22px; }
.head h2 { margin: 0 0 4px; font-size: 1.7rem; }
.head p { margin: 0; color: var(--c-muted); }
.pw { position: relative; }
.pw .input-app { width: 100%; padding-right: 44px; }
.toggle {
  position: absolute; right: 6px; top: 50%; transform: translateY(-50%);
  background: none; border: 0; color: var(--c-muted); padding: 6px 8px; cursor: pointer;
}
.toggle:hover { color: var(--c-primary); }
.links { margin-top: 22px; display: flex; flex-direction: column; gap: 8px; align-items: center; font-size: 0.92rem; color: var(--c-muted); }
.links a { color: var(--c-primary); font-weight: 600; text-decoration: none; }
.links a:hover { color: var(--c-accent-600); text-decoration: underline; }
</style>
