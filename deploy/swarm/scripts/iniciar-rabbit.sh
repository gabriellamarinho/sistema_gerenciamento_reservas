#!/bin/bash
set -euo pipefail

ROLE="${RABBITMQ_ROLE:-master}"
MASTER="${RABBITMQ_MASTER_HOST:-rabbit-1}"
NODE_NAME="${RABBITMQ_NODENAME:-rabbit@$(hostname)}"

echo "=== RabbitMQ: node=${NODE_NAME} role=${ROLE} master=${MASTER} ==="

# Lê a senha do secret e exporta como env var (o _FILE está deprecado e quebra 3.13+)
export RABBITMQ_DEFAULT_USER="${RABBITMQ_DEFAULT_USER:-admin}"
export RABBITMQ_DEFAULT_PASS="$(cat /run/secrets/rabbit_password)"
unset RABBITMQ_DEFAULT_PASS_FILE

mkdir -p /var/lib/rabbitmq
echo "${RABBITMQ_ERLANG_COOKIE}" > /var/lib/rabbitmq/.erlang.cookie
chmod 400 /var/lib/rabbitmq/.erlang.cookie
chown rabbitmq:rabbitmq /var/lib/rabbitmq/.erlang.cookie
chown -R rabbitmq:rabbitmq /var/lib/rabbitmq

# Fila quorum sempre com 3 réplicas: se a fila foi criada antes de algum nó
# entrar no cluster (ou um nó foi recriado), o RabbitMQ adiciona a réplica
# que falta sozinho, em vez de a fila ficar só num nó.
mkdir -p /etc/rabbitmq/conf.d
cat > /etc/rabbitmq/conf.d/90-quorum.conf <<'CONF'
quorum_queue.continuous_membership_reconciliation.enabled = true
quorum_queue.continuous_membership_reconciliation.target_group_size = 3
quorum_queue.continuous_membership_reconciliation.interval = 30000
quorum_queue.continuous_membership_reconciliation.trigger_interval = 5000
CONF

gosu rabbitmq rabbitmq-server &
SERVER_PID=$!

echo "=== Aguardando rabbitmq-server local ==="
for i in $(seq 1 60); do
  if gosu rabbitmq rabbitmqctl status >/dev/null 2>&1; then
    break
  fi
  sleep 3
done

if [ "${ROLE}" = "join" ]; then
  # Tenta entrar no cluster até conseguir (o master pode demorar a subir).
  # Antes, uma falha aqui deixava o nó sozinho para sempre.
  until gosu rabbitmq rabbitmqctl cluster_status 2>/dev/null | grep -q "rabbit@${MASTER}"; do
    echo "=== Entrando no cluster de ${MASTER} ==="
    gosu rabbitmq rabbitmqctl stop_app >/dev/null 2>&1 || true
    if gosu rabbitmq rabbitmqctl join_cluster "rabbit@${MASTER}"; then
      gosu rabbitmq rabbitmqctl start_app
      break
    fi
    echo "!!! ${MASTER} ainda não aceitou; tentando de novo em 10 s"
    gosu rabbitmq rabbitmqctl start_app >/dev/null 2>&1 || true
    sleep 10
  done
  echo "=== No cluster ==="
fi

wait "${SERVER_PID}"
