<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Quartos</h1>
        <p class="page-subtitle">Gerencie os quartos do hotel.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn-app gold" @click="abrirCriacao"><i class="bi bi-plus-lg"></i> Novo quarto</button>
      </div>
    </div>

    <div class="filtros">
      <input v-model="busca" type="search" class="input-app" placeholder="Buscar por número ou tipo..." />
      <select v-model="filtro" class="select-app">
        <option value="todos">Todos</option>
        <option value="disponiveis">Disponíveis</option>
        <option value="ocupados">Ocupados</option>
      </select>
    </div>

    <p v-if="erro" class="alert-app error">{{ erro }}</p>
    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando quartos...</div>

    <div v-else-if="filtrados.length" class="grid-cards">
      <QuartoCard v-for="q in paginados" :key="q.numero_quarto" :quarto="q" :is-admin="true" @editar="abrirEdicao" />
    </div>
    <div v-else-if="!erro" class="empty-state">
      <i class="bi bi-door-closed"></i>
      <h3>Nenhum quarto encontrado</h3>
      <p>Ajuste os filtros ou cadastre um novo quarto.</p>
    </div>

    <div v-if="totalPaginas > 1" class="pagination-bar">
      <button type="button" class="btn-app secondary sm" :disabled="pagina === 1" @click="pagina--">Anterior</button>
      <span>Página {{ pagina }} de {{ totalPaginas }}</span>
      <button type="button" class="btn-app secondary sm" :disabled="pagina === totalPaginas" @click="pagina++">Próxima</button>
    </div>

    <QuartoModal :is-visible="modalAberto" :quarto-to-edit="selecionado" @close="fechar" @saved="carregar" @deleted="carregar" />
  </div>
</template>

<script>
import QuartoCard from '@/components/quartoCard.vue';
import QuartoModal from '@/components/modals/ModalQuarto.vue';
import { roomsApi } from '../utils/axios';
import { getErrorMessage } from '../utils/errors';

export default {
  name: 'QuartosPage',
  components: { QuartoCard, QuartoModal },
  data() {
    return { quartos: [], loading: true, erro: '', modalAberto: false, selecionado: null, busca: '', filtro: 'todos', pagina: 1, porPagina: 9 };
  },
  computed: {
    filtrados() {
      const t = this.busca.trim().toLowerCase();
      return this.quartos
        .filter((q) => (this.filtro === 'disponiveis' ? q.disponivel : this.filtro === 'ocupados' ? !q.disponivel : true))
        .filter((q) => !t || String(q.numero_quarto).includes(t) || (q.tipo || '').toLowerCase().includes(t))
        .sort((a, b) => a.numero_quarto - b.numero_quarto);
    },
    totalPaginas() { return Math.max(1, Math.ceil(this.filtrados.length / this.porPagina)); },
    paginados() { return this.filtrados.slice((this.pagina - 1) * this.porPagina, this.pagina * this.porPagina); },
  },
  watch: {
    busca() { this.pagina = 1; },
    filtro() { this.pagina = 1; },
  },
  created() { this.carregar(); },
  methods: {
    async carregar() {
      this.erro = '';
      try {
        const { data } = await roomsApi.get('/listar');
        this.quartos = Array.isArray(data) ? data : [];
        if (this.pagina > this.totalPaginas) this.pagina = this.totalPaginas;
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar os quartos.');
      } finally {
        this.loading = false;
      }
    },
    abrirCriacao() { this.selecionado = null; this.modalAberto = true; },
    abrirEdicao(numero) {
      this.selecionado = this.quartos.find((q) => q.numero_quarto === numero) || null;
      this.modalAberto = !!this.selecionado;
    },
    fechar() { this.modalAberto = false; this.selecionado = null; },
  },
};
</script>

<style scoped>
.filtros { display: grid; grid-template-columns: 1fr 200px; gap: 12px; margin-bottom: 20px; }
.alert-app { margin-bottom: 16px; }
@media (max-width: 560px) { .filtros { grid-template-columns: 1fr; } }
</style>
