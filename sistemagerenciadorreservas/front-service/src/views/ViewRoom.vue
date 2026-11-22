<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Quartos</h1>
        <p class="page-subtitle">Encontre o quarto ideal para a sua estadia.</p>
      </div>
    </div>

    <div class="surface surface-pad filtros">
      <div class="field busca">
        <label for="busca">Buscar</label>
        <input id="busca" v-model="busca" class="input-app" type="search" placeholder="Número ou tipo do quarto" />
      </div>
      <div class="field">
        <label for="cap">Capacidade mínima</label>
        <select id="cap" v-model.number="capacidadeMin" class="select-app">
          <option v-for="n in 6" :key="n" :value="n">{{ n }}+ {{ n > 1 ? 'pessoas' : 'pessoa' }}</option>
        </select>
      </div>
      <div class="field">
        <label for="ord">Ordenar por preço</label>
        <select id="ord" v-model="ordem" class="select-app">
          <option value="asc">Menor preço</option>
          <option value="desc">Maior preço</option>
        </select>
      </div>
      <label class="check">
        <input v-model="somenteDisponiveis" type="checkbox" /> Somente disponíveis
      </label>
    </div>

    <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando quartos...</div>
    <div v-else-if="erro" class="alert-app error">{{ erro }}</div>
    <div v-else-if="filtrados.length === 0" class="empty-state">
      <i class="bi bi-search"></i>
      <p>Nenhum quarto encontrado com esses filtros.</p>
    </div>
    <div v-else class="grid-cards lista">
      <quartoCard
        v-for="q in filtrados"
        :key="q.numero_quarto"
        :quarto="q"
        :is-user="true"
        @reservar="abrir"
      />
    </div>

    <ModalReserva
      :is-visible="modalAberto"
      :modo-usuario="true"
      :preset-quarto="selecionado ? selecionado.numero_quarto : null"
      @close="fechar"
      @saved="carregarQuartos"
    />
  </div>
</template>

<script>
import quartoCard from '@/components/quartoCard.vue';
import ModalReserva from '@/components/modals/ModalReserva.vue';
import { roomsApi } from '@/utils/axios';
import { getErrorMessage } from '@/utils/errors';

export default {
  name: 'ViewRoom',
  components: { quartoCard, ModalReserva },
  data() {
    return {
      quartos: [],
      loading: true,
      erro: '',
      busca: '',
      capacidadeMin: 1,
      ordem: 'asc',
      somenteDisponiveis: true,
      modalAberto: false,
      selecionado: null,
    };
  },
  computed: {
    filtrados() {
      const termo = this.busca.trim().toLowerCase();
      const lista = this.quartos.filter((q) => {
        if (this.somenteDisponiveis && !q.disponivel) return false;
        if (Number(q.capacidade) < this.capacidadeMin) return false;
        if (!termo) return true;
        return String(q.numero_quarto).includes(termo) || String(q.tipo || '').toLowerCase().includes(termo);
      });
      const fator = this.ordem === 'asc' ? 1 : -1;
      return lista.sort((a, b) => (Number(a.preco) - Number(b.preco)) * fator);
    },
  },
  created() {
    this.carregarQuartos();
  },
  methods: {
    async carregarQuartos() {
      this.erro = '';
      try {
        const { data } = await roomsApi.get('/listar');
        this.quartos = data || [];
      } catch (err) {
        this.quartos = [];
        this.erro = getErrorMessage(err, 'Não foi possível carregar os quartos.');
      } finally {
        this.loading = false;
      }
    },
    abrir(quarto) {
      this.selecionado = quarto;
      this.modalAberto = true;
    },
    fechar() {
      this.modalAberto = false;
      this.selecionado = null;
    },
  },
};
</script>

<style scoped>
.filtros {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr auto;
  gap: 16px;
  align-items: end;
  margin-bottom: 24px;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  white-space: nowrap;
  font-size: 0.92rem;
}
@media (max-width: 800px) {
  .filtros {
    grid-template-columns: 1fr 1fr;
  }
  .busca {
    grid-column: 1 / -1;
  }
}
@media (max-width: 480px) {
  .filtros {
    grid-template-columns: 1fr;
  }
}
</style>
