<template>
  <BaseModal :is-visible="isVisible" :title="titulo" :subtitle="subtitulo" size="md" @close="$emit('close')">
    <form id="form-quarto" class="form-grid" novalidate @submit.prevent="handleSubmit">
      <div class="field">
        <label for="q-numero">Número do quarto</label>
        <input id="q-numero" v-model.number="form.numero_quarto" type="number" min="1" class="input-app" :disabled="isEditing" />
      </div>

      <div class="field">
        <label for="q-tipo">Tipo</label>
        <input id="q-tipo" v-model.trim="form.tipo" type="text" list="tipos-quarto" class="input-app" placeholder="Ex.: Casal, Suíte..." />
        <datalist id="tipos-quarto">
          <option v-for="t in tiposSugeridos" :key="t" :value="t" />
        </datalist>
      </div>

      <div class="field">
        <label for="q-preco">Preço da diária (R$)</label>
        <input id="q-preco" v-model.number="form.preco" type="number" min="0" step="0.01" class="input-app" />
      </div>

      <div class="field">
        <label for="q-cap">Capacidade (pessoas)</label>
        <input id="q-cap" v-model.number="form.capacidade" type="number" min="1" class="input-app" />
      </div>

      <label class="switch full">
        <input v-model="form.disponivel" type="checkbox" />
        <span class="track"><span class="thumb"></span></span>
        <span>
          <strong>{{ form.disponivel ? 'Disponível para reservas' : 'Indisponível / ocupado' }}</strong>
          <small>Quartos reservados ficam indisponíveis automaticamente.</small>
        </span>
      </label>

      <p v-if="erro" class="alert-app error full" role="alert">{{ erro }}</p>
    </form>

    <template #footer>
      <button v-if="isEditing" type="button" class="btn-app danger-outline push-left" :disabled="saving" @click="handleDelete">
        <i class="bi bi-trash3"></i> Excluir
      </button>
      <button type="button" class="btn-app secondary" :disabled="saving" @click="$emit('close')">Cancelar</button>
      <button type="submit" form="form-quarto" class="btn-app" :disabled="saving">
        <i class="bi bi-check2-circle"></i> {{ saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Criar quarto' }}
      </button>
    </template>
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';
import { roomsApi } from '../../utils/axios';
import { toast } from '../../utils/toast';
import { confirmDialog } from '../../utils/confirm';
import { getErrorMessage } from '../../utils/errors';

const vazio = () => ({ numero_quarto: null, tipo: '', preco: 0, capacidade: 1, disponivel: true });

// Admin: cria, edita e exclui quartos. Faz as chamadas à API e avisa o pai com "saved"/"deleted".
export default {
  name: 'ModalQuarto',
  components: { BaseModal },
  props: {
    isVisible: { type: Boolean, default: false },
    quartoToEdit: { type: Object, default: null },
  },
  emits: ['close', 'saved', 'deleted'],
  data() {
    return {
      form: vazio(),
      saving: false,
      erro: '',
      tiposSugeridos: ['Solteiro', 'Casal', 'Duplo', 'Família', 'Suíte', 'Luxo'],
    };
  },
  computed: {
    isEditing() {
      return !!this.quartoToEdit;
    },
    titulo() {
      return this.isEditing ? `Editar quarto ${this.quartoToEdit.numero_quarto}` : 'Novo quarto';
    },
    subtitulo() {
      return this.isEditing ? 'Atualize as informações do quarto.' : 'Cadastre um novo quarto no hotel.';
    },
  },
  watch: {
    isVisible: {
      immediate: true,
      handler(aberto) {
        if (!aberto) return;
        this.erro = '';
        this.form = this.quartoToEdit
          ? { ...vazio(), ...this.quartoToEdit, disponivel: !!this.quartoToEdit.disponivel }
          : vazio();
      },
    },
  },
  methods: {
    validar() {
      const f = this.form;
      if (!f.numero_quarto || f.numero_quarto < 1) return 'Informe o número do quarto.';
      if (!f.tipo) return 'Informe o tipo do quarto.';
      if (!(f.preco > 0)) return 'Informe um preço maior que zero.';
      if (!(f.capacidade >= 1)) return 'A capacidade deve ser de pelo menos 1 pessoa.';
      return '';
    },
    async handleSubmit() {
      this.erro = this.validar();
      if (this.erro) return;

      this.saving = true;
      const f = this.form;
      try {
        if (this.isEditing) {
          await roomsApi.put(`/atualizar/${f.numero_quarto}`, {
            tipo: f.tipo, preco: f.preco, capacidade: f.capacidade, disponivel: f.disponivel,
          });
          toast.success('Quarto atualizado com sucesso!');
        } else {
          await roomsApi.post('/cadastrar', {
            numero_quarto: f.numero_quarto, tipo: f.tipo, preco: f.preco, capacidade: f.capacidade, disponivel: f.disponivel,
          });
          toast.success('Quarto criado com sucesso!');
        }
        this.$emit('saved');
        this.$emit('close');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível salvar o quarto.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
    async handleDelete() {
      const ok = await confirmDialog({
        title: 'Excluir quarto',
        message: `Tem certeza que deseja excluir o quarto ${this.form.numero_quarto}? Esta ação não pode ser desfeita.`,
        confirmText: 'Excluir',
        danger: true,
      });
      if (!ok) return;

      this.saving = true;
      try {
        await roomsApi.delete(`/deletar/${this.form.numero_quarto}`);
        toast.success('Quarto excluído com sucesso!');
        this.$emit('deleted');
        this.$emit('close');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível excluir o quarto.');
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
.switch { display: flex; align-items: center; gap: 14px; cursor: pointer; padding: 12px 14px; border: 1px solid var(--c-border); border-radius: 12px; background: #fbf9f4; }
.switch input { position: absolute; opacity: 0; pointer-events: none; }
.switch .track { width: 44px; height: 26px; border-radius: 999px; background: #cfc9b8; position: relative; flex-shrink: 0; transition: background .2s ease; }
.switch .thumb { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .2s ease; }
.switch input:checked + .track { background: var(--c-success); }
.switch input:checked + .track .thumb { transform: translateX(18px); }
.switch input:focus-visible + .track { outline: 3px solid rgba(200,150,62,.55); outline-offset: 2px; }
.switch strong { display: block; color: var(--c-primary); }
.switch small { color: var(--c-muted); }
</style>
