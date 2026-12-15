#!/bin/bash
set -euo pipefail

DATADIR="/var/lib/mysql"
WSREP_PROVIDER="/usr/lib/galera/libgalera_smm.so"

NODE_NAME="${GALERA_NODE_NAME:?GALERA_NODE_NAME não definido}"
CLUSTER_ADDRESS="${GALERA_CLUSTER_ADDRESS:?GALERA_CLUSTER_ADDRESS não definido}"
BOOTSTRAP="${GALERA_BOOTSTRAP:-false}"

NODE_IP=$(hostname -i | awk '{print $1}')
echo "=== NODE_NAME=${NODE_NAME} NODE_IP=${NODE_IP} ==="

MODE="join"
if [ "${BOOTSTRAP}" = "true" ] && [ ! -d "${DATADIR}/mysql" ]; then
  MODE="bootstrap"
elif [ -f "${DATADIR}/grastate.dat" ]; then
  SAFE=$(grep -oP 'safe_to_bootstrap:\s*\K\d' "${DATADIR}/grastate.dat" 2>/dev/null || echo 0)
  if [ "${SAFE}" = "1" ]; then
    MODE="bootstrap"
  fi
fi

echo "=== Modo: ${MODE} ==="

mkdir -p /etc/mysql/conf.d
cat > /etc/mysql/conf.d/wsrep.cnf <<EOF
[mysqld]
plugin-wsrep-provider=ON
wsrep_on=ON
wsrep_provider=/usr/lib/galera/libgalera_smm.so
wsrep_cluster_name=hotel-galera
wsrep_node_name=${NODE_NAME}
wsrep_node_address=${NODE_IP}
wsrep_sst_method=mariabackup
wsrep_sst_auth=root:$(cat /run/secrets/db_password)
binlog_format=ROW
default_storage_engine=InnoDB
innodb_autoinc_lock_mode=2
EOF

if [ "${MODE}" = "bootstrap" ]; then
  echo "wsrep_cluster_address=gcomm://" >> /etc/mysql/conf.d/wsrep.cnf
  exec docker-entrypoint.sh mariadbd --wsrep-new-cluster
else
  echo "wsrep_cluster_address=${CLUSTER_ADDRESS}" >> /etc/mysql/conf.d/wsrep.cnf
  echo "=== Aguardando bootstrap ==="
  sleep 25
  exec docker-entrypoint.sh mariadbd
fi