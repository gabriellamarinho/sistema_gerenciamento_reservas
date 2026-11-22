<template>
  <BaseModal :is-visible="isVisible" :title="titulo" :subtitle="subtitulo" size="md" @close="$emit('close')">
    <form id="form-usuario" class="form-grid" novalidate autocomplete="off" @submit.prevent="handleSubmit">
      <div class="field full">
        <label for="u-nome">Nome</label>
        <input id="u-nome" v-model.trim="form.nome" type="text" class="input-app" />
      </div>

      <div class="field full">
        <label for="u-email">E-mail</label>
        <input id="u-email" v-model.trim="form.email" type="email" class="input-app" autocomplete="off" />
      </div>

      <div class="field">
        <label for="u-role">Perfil de acesso</label>
        <select id="u-role" v-model="form.role" class="select-app" :disabled="ehEuMesmo">
          <option v-for="r in perfis" :key="r.value" :value="r.value">{{ r.label }}</option>
        </select>
        <span class="field-hint">{{ perfilAtual.descricao }}</span>
      </div>

      <div class="field">
        <label for="u-senha">{{ isEditing ? 'Nova senha (opcional)' : 'Senha' }}</label>
        <input id="u-senha" v-model="form.senha" type="password" class="input-app" autocomplete="new-password" />
        <span v-if="isEditing" class="field-hint">Deixe em branco para manter a atual.</span>
      </div>

      <p v-if="erro" class="alert-app error full" role="alert">{{ erro }}</p>
    </form>

    <template #footer>
      <button
        v-if="isEditing" type="button" class="btn-app danger-outline push-left"
        :disabled="saving || ehEuMesmo" :title="ehEuMesmo ? 'Você não pode excluir o seu próprio usuário' : ''"
        @click="handleDelete"
      >
        <i class="bi bi-trash3"></i> Excluir
      </button>
      <button type="button" class="btn-app secondary" :disabled="saving" @click="$emit('close')">Cancelar</button>
      <button type="submit" form="form-usuario" class="btn-app" :disabled="saving">
        <i class="bi bi-check2-circle"></i> {{ saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Criar usuário' }}
      </button>
    </template>
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';
import { userApi } from '../../utils/axios';
import { session, ROLES } from '../../utils/auth';
import { toast } from '../../utils/toast';
import { confirmDialog } from '../../utils/confirm';
import { getErrorMessage } from '../../utils/errors';

const PERFIS = [
  { value: ROLES.USER, label: 'Usuário', descricao: 'Faz e acompanha as suas próprias reservas.' },
  { value: ROLES.FUNCIONARIO, label: 'Funcionário', descricao: 'Pode apenas cadastrar reservas para os hóspedes.' },
  { value: ROLES.ADMIN, label: 'Administrador', descricao: 'Acesso total: quartos, reservas e usuários.' },
];

const vazio = () => ({ nome: '', email: '', senha: '', role: ROLES.USER });

// Admin: cria (inclusive funcionários) e edita/exclui usuários.
//   <ModalUser :is-visible :user-to-edit="null | usuario" @close @saved @deleted />
export default {
  name: 'UserModal',
  components: { BaseModal },
  props: {
    isVisible: { type: Boolean, default: false },
    userToEdit: { type: Object, default: null },
  },
  emits: ['close', 'saved', 'deleted'],
  data() {
    return { form: vazio(), saving: false, erro: '', perfis: PERFIS };
  },
  computed: {
    isEditing() {
      return !!this.userToEdit;
    },
    ehEuMesmo() {
      return this.isEditing && Number(this.userToEdit.usuario_id) === Number(session.id);
    },
    perfilAtual() {
      return PERFIS.find((p) => p.value === this.form.role) || PERFIS[0];
    },
    titulo() {
      return this.isEditing ? `Editar usuário #${this.userToEdit.usuario_id}` : 'Novo usuário';
    },
    subtitulo() {
      return this.isEditing ? 'Atualize os dados e o perfil de acesso.' : 'Crie um acesso para um hóspede, funcionário ou administrador.';
    },
  },
  watch: {
    isVisible: {
      immediate: true,
      handler(aberto) {
        if (!aberto) return;
        this.erro = '';
        this.form = this.userToEdit
          ? { nome: this.userToEdit.nome, email: this.userToEdit.email, senha: '', role: this.userToEdit.role || ROLES.USER }
          : vazio();
      },
    },
  },
  methods: {
    validar() {
      const f = this.form;
      if (!f.nome) return 'Informe o nome.';
      if (!f.email || !/^\S+@\S+\.\S+$/.test(f.email)) return 'Informe um e-mail válido.';
      if (!this.isEditing && (!f.senha || f.senha.length < 6)) return 'A senha deve ter pelo menos 6 caracteres.';
      if (this.isEditing && f.senha && f.senha.length < 6) return 'A nova senha deve ter pelo menos 6 caracteres.';
      return '';
    },
    async handleSubmit() {
      this.erro = this.validar();
      if (this.erro) return;

      this.saving = true;
      const f = this.form;
      try {
        if (this.isEditing) {
          const corpo = { nome: f.nome, email: f.email, role: f.role };
          if (f.senha) corpo.senha = f.senha;
          await userApi.put(`/atualizar/${this.userToEdit.usuario_id}`, corpo);
          toast.success('Usuário atualizado com sucesso!');
        } else {
          await userApi.post('/cadastrar', { nome: f.nome, email: f.email, senha: f.senha, role: f.role });
          toast.success('Usuário criado com sucesso!');
        }
        this.$emit('saved');
        this.$emit('close');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível salvar o usuário.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
    async handleDelete() {
      const ok = await confirmDialog({
        title: 'Excluir usuário',
        message: `Tem certeza que deseja excluir ${this.userToEdit.nome}? Esta ação não pode ser desfeita.`,
        confirmText: 'Excluir',
        danger: true,
      });
      if (!ok) return;

      this.saving = true;
      try {
        await userApi.delete(`/deletar/${this.userToEdit.usuario_id}`);
        toast.success('Usuário excluído com sucesso!');
        this.$emit('deleted');
        this.$emit('close');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível excluir o usuário.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.alert-app { margin: 0; }
.push-left { margin-right: auto; }
</style>
