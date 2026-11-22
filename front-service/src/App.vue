<template>
  <div class="app-shell">
    <AppSidebar v-if="!isAuthPage" :open="sidebarOpen" @close="sidebarOpen = false" />

    <div class="app-main" :class="{ 'with-sidebar': !isAuthPage }">
      <NavbarSuperior v-if="!isAuthPage" @toggle-sidebar="sidebarOpen = !sidebarOpen" />

      <main class="app-content" :class="{ 'auth-content': isAuthPage }">
        <router-view />
      </main>
    </div>

    <ToastHost />
    <ConfirmDialog />
  </div>
</template>

<script>
import AppSidebar from './components/AppSidebar.vue';
import NavbarSuperior from './components/NavbarSuperior.vue';
import ToastHost from './components/ToastHost.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';

export default {
  name: 'App',
  components: { AppSidebar, NavbarSuperior, ToastHost, ConfirmDialog },
  data() {
    return { sidebarOpen: false };
  },
  computed: {
    // Rotas com layout limpo (sem menu/navbar): login, registro, recuperar senha, acesso negado
    isAuthPage() {
      return this.$route.meta?.layout === 'auth';
    },
  },
  watch: {
    // Fecha o menu (modo celular) ao navegar
    '$route.fullPath'() {
      this.sidebarOpen = false;
    },
  },
};
</script>

<style>
.app-shell { min-height: 100vh; }
.app-main { min-height: 100vh; display: flex; flex-direction: column; }
.app-main.with-sidebar { margin-left: var(--sidebar-w); }
.app-content { flex: 1; padding: 8px 32px 56px; }
.app-content.auth-content { padding: 0; }

@media (max-width: 991px) {
  .app-main.with-sidebar { margin-left: 0; }
  .app-content { padding: 4px 16px 48px; }
}
</style>
