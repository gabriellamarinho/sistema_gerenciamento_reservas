<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Usuários</h1>
        <p class="page-subtitle">Hóspedes, funcionários e administradores.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn-app gold" @click="abrirCriacao"><i class="bi bi-person-plus"></i> Novo usuário</button>
      </div>
    </div>

    <input v-model="busca" type="search" class="input-app busca" placeholder="Buscar por nome ou e-mail..." />

    <div class="chips">
      <button v-for="c in chips" :key="c.valor" type="button" class="chip" :class="{ ativo: filtro === c.valor }" @click="filtro = c.valor">
        {{ c.rotulo }} <span>{{ contagem(c.valor) }}</span>
      </button>
    </div>

    <p v-if="erro" class="alert-app error">{{ erro }}</p>
    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando usuários...</div>

    <div v-else-if="filtrados.length" class="grid-cards">
      <UsuarioCard v-for="u in filtrados" :key="u.usuario_id" :usuario="u" @open-popup="abrirEdicao" />
    </div>
    <div v-else-if="!erro" class="empty-state">
      <i class="bi bi-people"></i>
      <h3>Nenhum usuário encontrado</h3>
    </div>

    <UsuarioModal :is-visible="modalAberto" :user-to-edit="selecionado" @close="fechar" @saved="carregar" @deleted="carregar" />
  </div>
</template>

<script>
import UsuarioCard from '@/components/UsuarioCard.vue';
import UsuarioModal from '../components/modals/ModalUser.vue';
import { userApi } from '../utils/axios';
import { getErrorMessage } from '../utils/errors';

export default {
  name: 'UsuariosPage',
  components: { UsuarioCard, UsuarioModal },
  data() {
    return {
      usuarios: [], loading: true, erro: '', modalAberto: false, selecionado: null, busca: '', filtro: 'todos',
      chips: [
        { valor: 'todos', rotulo: 'Todos' },
        { valor: 'user', rotulo: 'Usuários' },
        { valor: 'funcionario', rotulo: 'Funcionários' },
        { valor: 'admin', rotulo: 'Administradores' },
      ],
    };
  },
  computed: {
    filtrados() {
      const t = this.busca.trim().toLowerCase();
      return this.usuarios
        .filter((u) => this.filtro === 'todos' || u.role === this.filtro)
        .filter((u) => !t || u.nome.toLowerCase().includes(t) || u.email.toLowerCase().includes(t));
    },
  },
  created() { this.carregar(); },
  methods: {
    contagem(valor) { return valor === 'todos' ? this.usuarios.length : this.usuarios.filter((u) => u.role === valor).length; },
    async carregar() {
      this.erro = '';
      try {
        const { data } = await userApi.get('/listar');
        this.usuarios = Array.isArray(data) ? data : [];
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar os usuários.');
      } finally {
        this.loading = false;
      }
    },
    abrirCriacao() { this.selecionado = null; this.modalAberto = true; },
    abrirEdicao(id) {
      this.selecionado = this.usuarios.find((u) => u.usuario_id === id) || null;
      this.modalAberto = !!this.selecionado;
    },
    fechar() { this.modalAberto = false; this.selecionado = null; },
  },
};
</script>

<style scoped>
.busca { margin-bottom: 14px; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
.chip { border: 1px solid var(--c-border); background: #fff; color: var(--c-primary); padding: 7px 14px; border-radius: 999px; font: 600 0.85rem var(--font-body); cursor: pointer; }
.chip span { margin-left: 6px; padding: 1px 8px; border-radius: 999px; background: var(--c-primary-50); font-size: 0.75rem; }
.chip.ativo { background: var(--c-primary); color: #fff; border-color: var(--c-primary); }
.chip.ativo span { background: rgba(255,255,255,.2); }
.alert-app { margin-bottom: 16px; }
</style>
