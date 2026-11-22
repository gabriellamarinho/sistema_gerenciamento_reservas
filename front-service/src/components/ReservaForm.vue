<template>
  <form class="reserva-form" novalidate @submit.prevent="handleSubmit">
    <div class="form-grid">
      <!-- Hóspede: admin/funcionário escolhem; usuário comum reserva sempre para si -->
      <div v-if="!modoUsuario" class="field full">
        <label :for="`${uid}-usuario`">Hóspede</label>
        <select :id="`${uid}-usuario`" v-model="form.usuario_id" class="select-app" :disabled="isEditing || loadingUsers">
          <option :value="null" disabled>{{ loadingUsers ? 'Carregando hóspedes...' : 'Selecione o hóspede' }}</option>
          <option v-for="u in users" :key="u.usuario_id" :value="u.usuario_id">
            {{ u.nome }} — {{ u.email }}
          </option>
        </select>
        <span v-if="isEditing" class="field-hint">O hóspede não pode ser trocado após a criação.</span>
      </div>

      <div class="field full">
        <label :for="`${uid}-quarto`">Quarto</label>
        <select :id="`${uid}-quarto`" v-model="form.numero_quarto" class="select-app" :disabled="lockQuarto || loadingQuartos">
          <option :value="null" disabled>{{ loadingQuartos ? 'Carregando quartos...' : 'Selecione um quarto' }}</option>
          <option v-for="q in availableQuartos" :key="q.numero_quarto" :value="q.numero_quarto">
            Quarto {{ q.numero_quarto }} · {{ q.tipo }} · {{ formatCurrency(q.preco) }}/noite · até {{ q.capacidade }}
            {{ q.capacidade > 1 ? 'pessoas' : 'pessoa' }}
          </option>
        </select>
        <span v-if="!loadingQuartos && !availableQuartos.length" class="field-hint">Nenhum quarto disponível no momento.</span>
      </div>

      <div class="field">
        <label :for="`${uid}-in`">Check-in</label>
        <input :id="`${uid}-in`" v-model="form.check_in" type="date" class="input-app" :min="isEditing ? null : hoje" />
      </div>

      <div class="field">
        <label :for="`${uid}-out`">Check-out</label>
        <input :id="`${uid}-out`" v-model="form.check_out" type="date" class="input-app" :min="minCheckOut" />
      </div>

      <div class="field">
        <label :for="`${uid}-pessoas`">Nº de pessoas</label>
        <input
          :id="`${uid}-pessoas`" v-model.number="form.numero_pessoas" type="number" class="input-app"
          min="1" :max="quartoSelecionado ? quartoSelecionado.capacidade : null"
        />
        <span v-if="quartoSelecionado" class="field-hint">Capacidade máxima: {{ quartoSelecionado.capacidade }}</span>
      </div>

      <div v-if="!isEditing" class="field">
        <label :for="`${uid}-pgto`">Pagamento</label>
        <select :id="`${uid}-pgto`" v-model="form.metodo_pagamento" class="select-app">
          <option value="">Pagar depois (fica pendente)</option>
          <option v-for="m in metodos" :key="m" :value="m">Pagar agora · {{ rotuloMetodo(m) }}</option>
        </select>
        <span v-if="provedor === 'simulated'" class="field-hint">Ambiente de demonstração: nenhuma cobrança real.</span>
      </div>
    </div>

    <!-- Resumo do valor -->
    <div v-if="resumo" class="resumo">
      <div>
        <span class="resumo-label">{{ resumo.dias }} {{ resumo.dias > 1 ? 'diárias' : 'diária' }} × {{ formatCurrency(resumo.preco) }}</span>
        <span class="resumo-sub">Quarto {{ quartoSelecionado.numero_quarto }} · {{ quartoSelecionado.tipo }}</span>
      </div>
      <strong class="price resumo-total">{{ formatCurrency(resumo.total) }}</strong>
    </div>

    <p v-if="erro" class="alert-app error" role="alert">{{ erro }}</p>

    <div class="form-actions">
      <button
        v-if="isEditing && allowDelete" type="button" class="btn-app danger-outline push-left"
        :disabled="saving" @click="handleDelete"
      >
        <i class="bi bi-trash3"></i> Excluir
      </button>
      <button v-if="showCancel" type="button" class="btn-app secondary" :disabled="saving" @click="$emit('cancel')">
        Cancelar
      </button>
      <button type="submit" class="btn-app" :class="{ gold: !isEditing }" :disabled="saving || loadingQuartos">
        <span v-if="saving" class="spinner-sm"></span>
        <i v-else :class="isEditing ? 'bi bi-check2-circle' : 'bi bi-calendar-plus'"></i>
        {{ saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Confirmar reserva' }}
      </button>
    </div>
  </form>
</template>

<script>
import { reservationApi, roomsApi, userApi } from '../utils/axios';
import { session } from '../utils/auth';
import { toast } from '../utils/toast';
import { confirmDialog } from '../utils/confirm';
import { getErrorMessage } from '../utils/errors';
import { formatCurrency } from '../utils/currency';
import { diffDays, toInputDate, todayInput } from '../utils/date';
import { carregarMetodosPagamento, rotuloMetodo } from '../utils/pagamento';

let contador = 0;

// Formulário único de reserva, usado por:
//  - ModalReserva (admin cria/edita/exclui; usuário comum reserva um quarto)
//  - NovaReservaFuncionario (funcionário cadastra reservas)
export default {
  name: 'ReservaForm',
  props: {
    reservaToEdit: { type: Object, default: null }, // só com id_reserva => modo edição
    modoUsuario: { type: Boolean, default: false }, // usuário comum: reserva para si
    presetQuarto: { type: Number, default: null }, // quarto já escolhido (card "Reservar")
    allowDelete: { type: Boolean, default: false },
    showCancel: { type: Boolean, default: true },
  },
  emits: ['saved', 'deleted', 'cancel'],
  data() {
    const editando = !!this.reservaToEdit?.id_reserva;
    const r = this.reservaToEdit;
    return {
      uid: `rf-${++contador}`,
      users: [],
      quartos: [],
      loadingUsers: false,
      loadingQuartos: false,
      metodos: [],
      provedor: '',
      saving: false,
      erro: '',
      hoje: todayInput(),
      form: {
        usuario_id: editando ? Number(r.usuario_id) : this.modoUsuario ? session.id : null,
        numero_quarto: editando ? Number(r.numero_quarto) : this.presetQuarto,
        check_in: editando ? toInputDate(r.check_in) : '',
        check_out: editando ? toInputDate(r.check_out) : '',
        numero_pessoas: editando ? Number(r.numero_pessoas) : 1,
        metodo_pagamento: '',
      },
    };
  },
  computed: {
    isEditing() {
      return !!this.reservaToEdit?.id_reserva;
    },
    lockQuarto() {
      return this.modoUsuario && this.presetQuarto != null;
    },
    availableQuartos() {
      const atual = this.isEditing ? Number(this.reservaToEdit.numero_quarto) : this.lockQuarto ? this.presetQuarto : null;
      return this.quartos
        .filter((q) => q.disponivel || q.numero_quarto === atual)
        .sort((a, b) => a.numero_quarto - b.numero_quarto);
    },
    quartoSelecionado() {
      return this.quartos.find((q) => Number(q.numero_quarto) === Number(this.form.numero_quarto)) || null;
    },
    minCheckOut() {
      if (!this.form.check_in) return this.isEditing ? null : this.hoje;
      const d = new Date(`${this.form.check_in}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      return d.toISOString().slice(0, 10);
    },
    resumo() {
      const dias = diffDays(this.form.check_in, this.form.check_out);
      if (!this.quartoSelecionado || dias <= 0) return null;
      const preco = Number(this.quartoSelecionado.preco);
      return { dias, preco, total: dias * preco };
    },
  },
  watch: {
    // Ao escolher o check-in, já sugere check-out no dia seguinte
    'form.check_in'(novo) {
      if (novo && (!this.form.check_out || this.form.check_out <= novo)) {
        this.form.check_out = this.minCheckOut;
      }
    },
  },
  async mounted() {
    this.carregarQuartos();
    if (!this.modoUsuario) this.carregarUsuarios();
    if (!this.isEditing) {
      const { provedor, metodos } = await carregarMetodosPagamento();
      this.provedor = provedor;
      // Usuário comum paga online; dinheiro só no balcão (admin/funcionário)
      this.metodos = this.modoUsuario ? metodos.filter((m) => m !== 'dinheiro') : metodos;
    }
  },
  methods: {
    formatCurrency,
    rotuloMetodo,
    async carregarQuartos() {
      this.loadingQuartos = true;
      try {
        const { data } = await roomsApi.get('/listar');
        this.quartos = Array.isArray(data) ? data : [];
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar os quartos.');
      } finally {
        this.loadingQuartos = false;
      }
    },
    async carregarUsuarios() {
      this.loadingUsers = true;
      try {
        const { data } = await userApi.get('/listar');
        // Hóspedes são usuários comuns
        this.users = (Array.isArray(data) ? data : []).filter((u) => u.role === 'user');
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível carregar os hóspedes.');
      } finally {
        this.loadingUsers = false;
      }
    },
    validar() {
      const f = this.form;
      if (!this.modoUsuario && !f.usuario_id) return 'Selecione o hóspede.';
      if (!f.numero_quarto) return 'Selecione um quarto.';
      if (!f.check_in || !f.check_out) return 'Informe as datas de check-in e check-out.';
      if (!this.isEditing && f.check_in < this.hoje) return 'O check-in não pode ser no passado.';
      if (f.check_out <= f.check_in) return 'O check-out deve ser depois do check-in.';
      if (!f.numero_pessoas || f.numero_pessoas < 1) return 'Informe pelo menos 1 pessoa.';
      if (this.quartoSelecionado && f.numero_pessoas > this.quartoSelecionado.capacidade) {
        return `Este quarto comporta no máximo ${this.quartoSelecionado.capacidade} pessoa(s).`;
      }
      return '';
    },
    async handleSubmit() {
      this.erro = this.validar();
      if (this.erro) return;

      this.saving = true;
      const f = this.form;
      try {
        if (this.isEditing) {
          const { data } = await reservationApi.put(`/atualizar/${this.reservaToEdit.id_reserva}`, {
            numero_quarto: f.numero_quarto,
            check_in: f.check_in,
            check_out: f.check_out,
            numero_pessoas: f.numero_pessoas,
          });
          toast.success('Reserva atualizada com sucesso!');
          this.$emit('saved', data);
        } else {
          const payload = {
            usuario_id: this.modoUsuario ? session.id : f.usuario_id,
            numero_quarto: f.numero_quarto,
            check_in: f.check_in,
            check_out: f.check_out,
            numero_pessoas: f.numero_pessoas,
          };
          if (f.metodo_pagamento) payload.metodo_pagamento = f.metodo_pagamento;

          const { data } = await reservationApi.post('/cadastrar', payload);
          this.avisarCriacao(data);
          this.$emit('saved', data);
        }
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível salvar a reserva.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
    avisarCriacao(data) {
      const pg = data.pagamento;
      if (pg?.status === 'PAGO') {
        toast.success(`Reserva confirmada e paga (${rotuloMetodo(pg.metodo)})!`);
      } else if (pg) {
        toast.info(`Reserva criada, mas o pagamento não foi aprovado: ${pg.motivo || 'tente novamente'}.`);
      } else {
        toast.success('Reserva criada com sucesso! O pagamento ficou pendente.');
      }
    },
    async handleDelete() {
      const ok = await confirmDialog({
        title: 'Excluir reserva',
        message: `Deseja excluir a reserva #${this.reservaToEdit.id_reserva}? O quarto voltará a ficar disponível${
          this.reservaToEdit.status_pagamento === 'PAGO' ? ' e o pagamento será estornado' : ''
        }.`,
        confirmText: 'Excluir',
        danger: true,
      });
      if (!ok) return;

      this.saving = true;
      try {
        await reservationApi.delete(`/deletar/${this.reservaToEdit.id_reserva}`);
        toast.success('Reserva excluída com sucesso!');
        this.$emit('deleted', this.reservaToEdit.id_reserva);
      } catch (e) {
        this.erro = getErrorMessage(e, 'Não foi possível excluir a reserva.');
        toast.error(this.erro);
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>

<style scoped>
.resumo {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin-top: 18px; padding: 14px 18px; border-radius: 12px;
  background: var(--c-accent-50); border: 1px solid #f0dfb9;
}
.resumo > div { display: flex; flex-direction: column; }
.resumo-label { font-weight: 600; color: var(--c-primary); }
.resumo-sub { font-size: 0.82rem; color: var(--c-muted); }
.resumo-total { font-size: 1.6rem; }
.alert-app { margin: 16px 0 0; }
.form-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
.push-left { margin-right: auto; }
.spinner-sm {
  width: 15px; height: 15px; border-radius: 50%; border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff; animation: spin .7s linear infinite; display: inline-block;
}
</style>
