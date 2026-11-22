const crypto = require('crypto');
const PaymentGateway = require('./PaymentGateway');

const METODOS = ['pix', 'cartao_credito', 'cartao_debito', 'dinheiro'];

/**
 * Provedor simulado (padrão). Aprova qualquer cobrança válida sem chamar
 * serviço externo — é a "abstração" do sistema de pagamentos.
 */
class SimulatedGateway extends PaymentGateway {
  get nome() {
    return 'simulated';
  }

  metodosSuportados() {
    return METODOS;
  }

  async charge({ reservaId, valor, metodo }) {
    if (!METODOS.includes(metodo)) {
      return { status: 'RECUSADO', transactionId: null, metodo, valor: Number(valor), motivo: 'Método de pagamento não suportado' };
    }
    if (!(Number(valor) > 0)) {
      return { status: 'RECUSADO', transactionId: null, metodo, valor: Number(valor), motivo: 'Valor inválido' };
    }

    return {
      status: 'PAGO',
      transactionId: `SIM-${reservaId}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      metodo,
      valor: Number(valor),
    };
  }

  async refund({ transactionId, valor }) {
    return { status: 'REEMBOLSADO', transactionId, valor: Number(valor) };
  }
}

module.exports = SimulatedGateway;
