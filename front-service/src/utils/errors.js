// Extrai uma mensagem amigável de um erro do axios.
export function getErrorMessage(err, fallback = 'Ocorreu um erro inesperado. Tente novamente.') {
  if (err?.response) {
    const d = err.response.data;
    return d?.msg || d?.error || d?.message || `${fallback} (${err.response.status})`;
  }
  if (err?.request) return 'Não foi possível falar com o servidor. Verifique sua conexão.';
  return err?.message || fallback;
}
