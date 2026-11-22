<template>
  <div class="page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Sobre o sistema</h1>
        <p class="page-subtitle">Gestão de reservas de hotel simples, segura e transparente.</p>
      </div>
    </div>

    <section class="surface surface-pad intro">
      <p>
        O <strong>Sistema de Gestão de Reservas</strong> reúne em um só lugar o controle de
        <strong>quartos</strong>, <strong>usuários</strong> e <strong>reservas</strong> de um hotel,
        pousada ou hospedagem. Do cadastro à confirmação do pagamento, tudo é feito com poucos cliques.
      </p>
    </section>

    <h2 class="section-title">Perfis de acesso</h2>
    <div class="grid-cards">
      <article class="surface surface-pad item" v-for="p in perfis" :key="p.titulo">
        <div class="icon"><i :class="['bi', p.icone]"></i></div>
        <h3>{{ p.titulo }}</h3>
        <p>{{ p.texto }}</p>
      </article>
    </div>

    <h2 class="section-title mt">Como funciona</h2>
    <div class="grid-cards">
      <article class="surface surface-pad item" v-for="r in recursos" :key="r.titulo">
        <div class="icon gold"><i :class="['bi', r.icone]"></i></div>
        <h3>{{ r.titulo }}</h3>
        <p>{{ r.texto }}</p>
      </article>
    </div>

    <h2 class="section-title mt">Arquitetura em microsserviços</h2>
    <section class="surface surface-pad">
      <p class="arq-text">
        O sistema é dividido em serviços independentes, o que facilita a manutenção e a evolução de cada parte.
      </p>
      <ul class="arq">
        <li v-for="s in servicos" :key="s.titulo">
          <i :class="['bi', s.icone]"></i>
          <span><strong>{{ s.titulo }}:</strong> {{ s.texto }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script>
export default {
  name: 'AboutView',
  data() {
    return {
      perfis: [
        { titulo: 'Administrador', icone: 'bi-shield-check', texto: 'Tem acesso completo: gerencia quartos, usuários e todas as reservas, além de acompanhar os indicadores do hotel.' },
        { titulo: 'Funcionário', icone: 'bi-person-badge', texto: 'Atua na recepção cadastrando reservas em nome dos hóspedes, de forma rápida e sem acesso à gestão do sistema.' },
        { titulo: 'Usuário / hóspede', icone: 'bi-person-heart', texto: 'Consulta os quartos disponíveis, faz suas próprias reservas, acompanha o histórico e realiza o pagamento.' },
      ],
      recursos: [
        { titulo: 'Reservas', icone: 'bi-calendar-check', texto: 'Escolha de quarto, datas e número de pessoas, com cálculo automático do valor da estadia.' },
        { titulo: 'Pagamento simulado', icone: 'bi-credit-card', texto: 'O pagamento é simulado para fins de demonstração: nenhuma cobrança real é feita e a reserva passa de Pendente para Paga.' },
        { titulo: 'Segurança', icone: 'bi-lock', texto: 'Autenticação por token e controle de acesso por perfil: cada pessoa vê apenas o que lhe cabe.' },
      ],
      servicos: [
        { titulo: 'Serviço de usuários', icone: 'bi-people', texto: 'cadastro, login e perfis de acesso.' },
        { titulo: 'Serviço de quartos', icone: 'bi-door-open', texto: 'catálogo, preços e disponibilidade.' },
        { titulo: 'Serviço de reservas', icone: 'bi-journal-check', texto: 'reservas e pagamentos.' },
        { titulo: 'Balanceador de carga', icone: 'bi-diagram-3', texto: 'distribui as requisições entre os serviços para manter o sistema estável e disponível.' },
      ],
    };
  },
};
</script>

<style scoped>
.intro p { margin: 0; line-height: 1.7; }
.mt { margin-top: 28px; }
.item h3 { font-size: 1.1rem; margin: 12px 0 6px; }
.item p { margin: 0; color: var(--c-muted); line-height: 1.6; }
.icon {
  width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center;
  background: var(--c-primary-50); color: var(--c-primary); font-size: 1.3rem;
}
.icon.gold { background: var(--c-accent-50); color: var(--c-accent-600); }
.arq-text { margin: 0 0 12px; color: var(--c-muted); }
.arq { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.arq li { display: flex; gap: 12px; align-items: flex-start; line-height: 1.5; }
.arq li i { color: var(--c-accent-600); font-size: 1.2rem; }
</style>
