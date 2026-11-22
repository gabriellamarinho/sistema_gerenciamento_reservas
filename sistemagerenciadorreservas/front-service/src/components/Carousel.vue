<template>
  <div class="carousel" @mouseenter="pausar" @mouseleave="iniciar">
    <div class="slides" :style="{ transform: `translateX(-${atual * 100}%)` }">
      <img v-for="(img, i) in imagens" :key="i" :src="img" alt="Imagem do hotel" class="slide" />
    </div>
    <div class="overlay">
      <slot>
        <div v-if="titulo" class="texto">
          <h2>{{ titulo }}</h2>
          <p v-if="subtitulo">{{ subtitulo }}</p>
        </div>
      </slot>
    </div>
    <button type="button" class="seta esq" aria-label="Imagem anterior" @click="anterior">
      <i class="bi bi-chevron-left"></i>
    </button>
    <button type="button" class="seta dir" aria-label="Próxima imagem" @click="proximo">
      <i class="bi bi-chevron-right"></i>
    </button>
    <div class="indicadores">
      <button
        v-for="(img, i) in imagens"
        :key="i"
        type="button"
        :class="{ ativo: i === atual }"
        :aria-label="`Ir para imagem ${i + 1}`"
        @click="ir(i)"
      ></button>
    </div>
  </div>
</template>

<script>
import img1 from '@/assets/pexels1.jpg';
import img2 from '@/assets/pexels2.jpg';
import img3 from '@/assets/pexels3.jpg';

export default {
  name: 'Carousel',
  props: {
    titulo: { type: String, default: '' },
    subtitulo: { type: String, default: '' },
    intervalo: { type: Number, default: 5000 },
  },
  data() {
    return { imagens: [img1, img2, img3], atual: 0, timer: null };
  },
  mounted() {
    this.iniciar();
  },
  beforeUnmount() {
    this.pausar();
  },
  methods: {
    iniciar() {
      this.pausar();
      this.timer = setInterval(this.proximo, this.intervalo);
    },
    pausar() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    },
    ir(i) {
      this.atual = i;
      this.iniciar();
    },
    proximo() {
      this.atual = (this.atual + 1) % this.imagens.length;
    },
    anterior() {
      this.atual = (this.atual - 1 + this.imagens.length) % this.imagens.length;
      this.iniciar();
    },
  },
};
</script>

<style scoped>
.carousel {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow);
  height: 340px;
}
.slides {
  display: flex;
  height: 100%;
  transition: transform 0.6s ease;
}
.slide {
  flex: 0 0 100%;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-end;
  padding: 28px 32px;
  background: linear-gradient(to top, rgba(27, 58, 92, 0.78), rgba(27, 58, 92, 0.05) 65%);
  color: #fff;
  pointer-events: none;
}
.texto h2 {
  margin: 0 0 4px;
  font-family: var(--font-display);
  font-size: 1.9rem;
}
.texto p {
  margin: 0;
  opacity: 0.92;
}
.seta {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.85);
  color: var(--c-primary);
  cursor: pointer;
}
.seta:hover {
  background: #fff;
}
.esq { left: 12px; }
.dir { right: 12px; }
.indicadores {
  position: absolute;
  bottom: 12px;
  right: 20px;
  display: flex;
  gap: 8px;
}
.indicadores button {
  width: 10px;
  height: 10px;
  padding: 0;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.55);
  cursor: pointer;
}
.indicadores button.ativo {
  background: var(--c-accent);
  transform: scale(1.2);
}
@media (max-width: 600px) {
  .carousel { height: 220px; }
  .texto h2 { font-size: 1.3rem; }
  .overlay { padding: 16px; }
}
</style>
