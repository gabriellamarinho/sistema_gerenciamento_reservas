import { reservationApi } from './axios';

// Pagamento abstraído: o back-end informa qual provedor está ativo e quais métodos ele aceita
// (hoje: provedor "simulated", sem cobrança real).
export const ROTULOS_METODO = Object.freeze({
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
});

export const ICONES_METODO = Object.freeze({
  pix: 'bi-qr-code',
  cartao_credito: 'bi-credit-card-2-front',
  cartao_debito: 'bi-credit-card',
  dinheiro: 'bi-cash-coin',
});

export function rotuloMetodo(metodo) {
  return ROTULOS_METODO[metodo] || metodo || '—';
}

const PADRAO = { provedor: 'simulated', metodos: Object.keys(ROTULOS_METODO) };
let cache = null;

// Busca (uma vez) os métodos aceitos; se a API falhar usa a lista padrão.
export function carregarMetodosPagamento() {
  if (!cache) {
    cache = reservationApi
      .get('/pagamento/metodos')
      .then(({ data }) => ({ provedor: data.provedor, metodos: data.metodos?.length ? data.metodos : PADRAO.metodos }))
      .catch(() => {
        cache = null;
        return PADRAO;
      });
  }
  return cache;
}

export function statusPagamento(reserva) {
  return reserva?.status_pagamento === 'PAGO' ? 'PAGO' : 'PENDENTE';
}
