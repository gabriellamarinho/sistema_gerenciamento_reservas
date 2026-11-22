<template>
  <BaseModal
    :is-visible="isVisible"
    :title="titulo"
    :subtitle="subtitulo"
    size="md"
    @close="$emit('close')"
  >
    <ReservaForm
      v-if="isVisible"
      :reserva-to-edit="reservaToEdit"
      :modo-usuario="modoUsuario"
      :preset-quarto="presetQuarto"
      :allow-delete="!modoUsuario"
      @cancel="$emit('close')"
      @saved="onSaved"
      @deleted="onDeleted"
    />
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';
import ReservaForm from '../ReservaForm.vue';

// Modal de reserva.
//  - Admin: cria / edita / exclui qualquer reserva
//  - Usuário (modo-usuario): reserva um quarto para si (use preset-quarto para fixar o quarto)
// Faz as chamadas à API sozinho; avisa o pai por "saved" / "deleted" e por "close".
export default {
  name: 'ReservaModal',
  components: { BaseModal, ReservaForm },
  props: {
    isVisible: { type: Boolean, default: false },
    reservaToEdit: { type: Object, default: null },
    modoUsuario: { type: Boolean, default: false },
    presetQuarto: { type: Number, default: null },
  },
  emits: ['close', 'saved', 'deleted'],
  computed: {
    titulo() {
      return this.reservaToEdit?.id_reserva ? `Editar reserva #${this.reservaToEdit.id_reserva}` : 'Nova reserva';
    },
    subtitulo() {
      if (this.reservaToEdit?.id_reserva) return 'Altere datas, quarto ou número de pessoas.';
      return this.modoUsuario && this.presetQuarto != null
        ? `Quarto ${this.presetQuarto} — escolha as datas da sua estadia.`
        : 'Preencha os dados da estadia.';
    },
  },
  methods: {
    onSaved(payload) {
      this.$emit('saved', payload);
      this.$emit('close');
    },
    onDeleted(id) {
      this.$emit('deleted', id);
      this.$emit('close');
    },
  },
};
</script>
