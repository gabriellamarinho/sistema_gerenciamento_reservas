export function formatCurrency(value) {
  const n = Number(value);
  return (isNaN(n) ? 0 : n).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
