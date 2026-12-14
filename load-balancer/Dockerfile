# Serviço de balanceamento de carga (nginx)
FROM nginx:1.29-alpine

# Remove a configuração padrão e aplica a do balanceador
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -qO- http://127.0.0.1/health || exit 1
