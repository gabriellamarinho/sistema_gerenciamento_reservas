// Em desenvolvimento (npm run serve) reproduz o mesmo roteamento do nginx de produção:
// /api/<servico>/... -> balanceador de carga (porta 8000 do docker-compose).
const LOAD_BALANCER = process.env.LOAD_BALANCER_URL || 'http://localhost:8000';

module.exports = {
  devServer: {
    port: 8080,
    proxy: {
      '/api/usuarios': { target: LOAD_BALANCER, changeOrigin: true, pathRewrite: { '^/api/usuarios': '/usuarios-service' } },
      '/api/quartos': { target: LOAD_BALANCER, changeOrigin: true, pathRewrite: { '^/api/quartos': '/quartos-service' } },
      '/api/reservas': { target: LOAD_BALANCER, changeOrigin: true, pathRewrite: { '^/api/reservas': '/reservas-service' } },
    },
  },
};
