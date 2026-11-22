const SimulatedGateway = require('./SimulatedGateway');

// Registro de provedores disponíveis. Para plugar um gateway real, adicione-o aqui.
const PROVEDORES = {
  simulated: SimulatedGateway,
};

let instancia;

function getPaymentGateway() {
  if (!instancia) {
    const nome = (process.env.PAYMENT_PROVIDER || 'simulated').toLowerCase();
    const Provedor = PROVEDORES[nome];
    if (!Provedor) {
      throw new Error(`PAYMENT_PROVIDER "${nome}" não registrado. Disponíveis: ${Object.keys(PROVEDORES).join(', ')}`);
    }
    instancia = new Provedor();
    console.log(`[Pagamentos] Provedor ativo: ${instancia.nome}`);
  }
  return instancia;
}

module.exports = { getPaymentGateway };
