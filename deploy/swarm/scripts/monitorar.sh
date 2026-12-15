#!/usr/bin/env bash
# Monitor do teste de falha: um curl por segundo no vIP, com o código HTTP.
# 200 = respondeu; 000 = não respondeu. Rodem num computador FORA do cluster.
#   ./deploy/swarm/scripts/monitorar.sh <VIP>
VIP="${1:?uso: $0 <VIP>}"
while true; do
  printf '%s %s\n' "$(date +%T)" "$(curl -s -o /dev/null -m 2 -w '%{http_code}' "http://$VIP/")"
  sleep 1
done
