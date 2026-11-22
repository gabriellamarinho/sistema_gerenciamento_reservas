<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Olá, {{ primeiroNome }}!</h1>
        <p class="page-subtitle">Veja suas reservas e aproveite os melhores quartos disponíveis.</p>
      </div>
    </div>

    <Carousel
      titulo="Bem-vindo ao seu refúgio"
      subtitulo="Escolha um quarto e reserve em poucos cliques."
    />

    <section class="secao">
      <h2 class="section-title">Minhas reservas</h2>
      <Listagemuser ref="lista" />
    </section>

    <section class="secao">
      <h2 class="section-title">Quartos disponíveis</h2>
      <div v-if="loading" class="loading-line"><span class="spinner"></span> Carregando quartos...</div>
      <div v-else-if="erro" class="alert-app error">{{ erro }}</div>
      <div v-else-if="quartos.length === 0" class="empty-state">
        <i class="bi bi-door-closed"></i>
        <p>Nenhum quarto disponível no momento.</p>
      </div>
      <div v-else class="grid-cards">
        <quartoCard
          v-for="q in quartos"
          :key="q.numero_quarto"
          :quarto="q"
          :is-user="true"
          @reservar="abrir"
        />
      </div>
    </section>

    <ModalReserva
      :is-visible="modalAberto"
      :modo-usuario="true"
      :preset-quarto="selecionado ? selecionado.numero_quarto : null"
      @close="fechar"
      @saved="aoSalvar"
    />
  </div>
</template>

<script>
import Listagemuser from '@/components/Listagemuser.vue';
import quartoCard from '@/components/quartoCard.vue';
import Carousel from '@/components/Carousel.vue';
import ModalReserva from '@/components/modals/ModalReserva.vue';
import { roomsApi } from '@/utils/axios';
import { session } from '@/utils/auth';
import { getErrorMessage } from '@/utils/errors';

export default {
  name: 'HomeUser',
  components: { Listagemuser, quartoCard, Carousel, ModalReserva },
  data() {
    return { quartos: [], loading: true, erro: '', modalAberto: false, selecionado: null };
  },
  computed: {
    primeiroNome() {
      return (session.nome || '').trim().split(' ')[0] || 'hóspede';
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
        this.quartos = (data || []).filter((q) => q.disponivel);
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
    aoSalvar() {
      this.carregarQuartos();
      if (this.$refs.lista) this.$refs.lista.carregar();
    },
  },
};
</script>

<style scoped>
.secao {
  margin-top: 32px;
}
</style>
