<template>
  <div class="auth-shell">
    <aside class="auth-hero" :style="{ backgroundImage: `url(${heroImg})` }">
      <div class="hero-overlay"></div>
      <div class="hero-content">
        <div class="brand brand-light">
          <i class="bi bi-building"></i>
          <span>Hotel</span>
        </div>
        <div class="hero-text">
          <h1>Sua estadia começa aqui.</h1>
          <p>Reserve, acompanhe e pague com a tranquilidade de um hotel boutique.</p>
        </div>
      </div>
    </aside>

    <main class="auth-main">
      <div class="auth-panel">
        <div class="brand brand-dark mobile-brand">
          <i class="bi bi-building"></i>
          <span>Hotel</span>
        </div>
        <div class="auth-card">
          <slot></slot>
        </div>
      </div>
    </main>
  </div>
</template>

<script>
import heroImg from '@/assets/back.jpeg';

export default {
  name: 'AuthLayout',
  data() {
    return { heroImg };
  },
};
</script>

<style scoped>
.auth-shell { min-height: 100vh; display: flex; background: var(--c-bg); }
.auth-hero {
  position: relative; flex: 1 1 52%; background-size: cover; background-position: center;
  display: flex; color: #fff;
}
.hero-overlay {
  position: absolute; inset: 0;
  background: linear-gradient(160deg, rgba(27, 58, 92, 0.88), rgba(14, 32, 54, 0.82));
}
.hero-content {
  position: relative; z-index: 1; display: flex; flex-direction: column;
  justify-content: space-between; padding: 48px; width: 100%;
}
.brand { display: flex; align-items: center; gap: 10px; font-family: var(--font-display); font-size: 1.7rem; font-weight: 700; }
.brand i { color: var(--c-accent); }
.brand-light { color: #fff; }
.brand-dark { color: var(--c-primary); }
.hero-text h1 { font-family: var(--font-display); font-size: 2.6rem; line-height: 1.15; margin: 0 0 14px; color: #fff; }
.hero-text p { font-size: 1.1rem; max-width: 420px; color: rgba(255, 255, 255, 0.85); margin: 0; }
.auth-main { flex: 1 1 48%; display: flex; align-items: center; justify-content: center; padding: 32px 20px; }
.auth-panel { width: 100%; max-width: 440px; }
.mobile-brand { display: none; justify-content: center; margin-bottom: 20px; }
.auth-card {
  background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg); padding: 34px 30px;
}
@media (max-width: 860px) {
  .auth-hero { display: none; }
  .mobile-brand { display: flex; }
  .auth-main { padding: 24px 16px; align-items: flex-start; padding-top: 40px; }
  .auth-card { padding: 26px 20px; }
}
</style>
