/**
 * Contrato (interface) de um provedor de pagamento.
 *
 * O sistema NÃO depende de nenhum gateway real: o reservas-service conversa
 * apenas com esta abstração. Para integrar um provedor de verdade (Stripe,
 * Mercado Pago, Pagar.me...), basta criar uma classe que estenda
 * PaymentGateway, implementar os métodos abaixo e registrá-la em
 * payments/index.js (variável de ambiente PAYMENT_PROVIDER).
 *
 * Resultado de charge():
 *   { status: 'PAGO' | 'RECUSADO', transactionId: string, metodo: string, valor: number }
 */
class PaymentGateway {
  get nome() {
    throw new Error('PaymentGateway.nome não implementado');
  }

  /** Métodos de pagamento aceitos por este provedor. */
  metodosSuportados() {
    throw new Error('PaymentGateway.metodosSuportados() não implementado');
  }

  /** Cobra um valor. */
  // eslint-disable-next-line no-unused-vars
  async charge({ reservaId, valor, metodo, pagador }) {
    throw new Error('PaymentGateway.charge() não implementado');
  }

  /** Estorna uma cobrança já realizada. */
  // eslint-disable-next-line no-unused-vars
  async refund({ transactionId, valor }) {
    throw new Error('PaymentGateway.refund() não implementado');
  }
}

module.exports = PaymentGateway;
