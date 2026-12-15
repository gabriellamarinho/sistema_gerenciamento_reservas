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
  echo "=== Aguardando master ${MASTER} ==="
  sleep 15

  if gosu rabbitmq rabbitmqctl cluster_status 2>/dev/null | grep -q "rabbit@${MASTER}"; then
    echo "=== Já está no cluster ==="
  else
    echo "=== Entrando no cluster ==="
    gosu rabbitmq rabbitmqctl stop_app
    gosu rabbitmq rabbitmqctl join_cluster "rabbit@${MASTER}" || \
      echo "!!! join_cluster falhou; continuando..."
    gosu rabbitmq rabbitmqctl start_app
  fi
fi

wait "${SERVER_PID}"
