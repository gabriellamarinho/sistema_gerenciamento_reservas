<template>
  <AuthLayout>
    <div class="head">
      <h2>Crie sua conta</h2>
      <p>Cadastre-se para reservar seus quartos.</p>
    </div>
    <form class="stack" @submit.prevent="handleRegister" novalidate>
      <div class="field">
        <label for="nome">Nome completo</label>
        <input id="nome" type="text" v-model.trim="nome" class="input-app" autocomplete="name" required />
      </div>
      <div class="field">
        <label for="email">E-mail</label>
        <input id="email" type="email" v-model.trim="email" class="input-app" autocomplete="email" required />
      </div>
      <div class="field">
        <label for="senha">Senha</label>
        <div class="pw">
          <input id="senha" :type="mostrarSenha ? 'text' : 'password'" v-model="senha" class="input-app" autocomplete="new-password" required />
          <button type="button" class="toggle" @click="mostrarSenha = !mostrarSenha" :aria-label="mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'">
            <i :class="['bi', mostrarSenha ? 'bi-eye-slash' : 'bi-eye']"></i>
          </button>
        </div>
        <span class="field-hint">Mínimo de 6 caracteres.</span>
      </div>
      <div class="field">
        <label for="confirmar">Confirmar senha</label>
        <input id="confirmar" :type="mostrarSenha ? 'text' : 'password'" v-model="confirmarSenha" class="input-app" autocomplete="new-password" required />
      </div>
      <div v-if="error" class="alert-app error">{{ error }}</div>
      <button type="submit" class="btn-app block" :disabled="loading">
        <span v-if="loading" class="spinner"></span>
        {{ loading ? 'Cadastrando...' : 'Criar conta' }}
      </button>
    </form>
    <div class="links">
      <span>Já tem conta? <router-link to="/login">Entrar</router-link></span>
    </div>
  </AuthLayout>
</template>

<script>
import AuthLayout from '@/components/AuthLayout.vue';
import { userApi } from '@/utils/axios';
import { getErrorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

export default {
  name: 'RegisterView',
  components: { AuthLayout },
  data() {
    return { nome: '', email: '', senha: '', confirmarSenha: '', mostrarSenha: false, loading: false, error: null };
  },
  methods: {
    async handleRegister() {
      this.error = null;
      if (!this.nome || !this.email || !this.senha) {
        this.error = 'Preencha todos os campos.';
        return;
      }
      if (this.senha.length < 6) {
        this.error = 'A senha deve ter pelo menos 6 caracteres.';
        return;
      }
      if (this.senha !== this.confirmarSenha) {
        this.error = 'As senhas não coincidem.';
        return;
      }
      this.loading = true;
      try {
        const response = await userApi.post('/cadastrar', { nome: this.nome, email: this.email, senha: this.senha });
        toast.success(response.data?.msg || 'Cadastro realizado! Faça login para continuar.');
        this.$router.push('/login');
      } catch (err) {
        this.error = getErrorMessage(err, 'Não foi possível concluir o cadastro.');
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
.links { margin-top: 22px; text-align: center; font-size: 0.92rem; color: var(--c-muted); }
.links a { color: var(--c-primary); font-weight: 600; text-decoration: none; }
.links a:hover { color: var(--c-accent-600); text-decoration: underline; }
</style>
