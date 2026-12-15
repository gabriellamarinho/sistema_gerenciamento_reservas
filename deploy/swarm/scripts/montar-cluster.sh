#!/usr/bin/env bash
# Monta o cluster no dia, rodando no NÓ 1 (o servidor), em dois passos:
#
#   1) ./deploy/swarm/scripts/montar-cluster.sh iniciar
#        cria o Swarm com o IP atual do nó 1 e imprime o comando de entrada
#        para rodar no nó 2 e no nó 3.
#
#   2) ./deploy/swarm/scripts/montar-cluster.sh subir <HOSTNAME_NO2> <HOSTNAME_NO3>
#        depois que os dois entraram: põe os labels, cria os secrets, faz o
#        deploy, espera tudo subir e roda o teste de ponta a ponta.
#
# Variáveis opcionais: IFACE (padrão: interface da rota padrão),
# SEGREDOS (padrão: ~/hotel-swarm-segredos, criados se não existirem).
set -euo pipefail
cd "$(dirname "$0")/.."   # deploy/swarm
D="sudo docker"
IFACE="${IFACE:-$(ip route show default | awk '{print $5; exit}')}"
IP=$(ip -4 -o addr show dev "$IFACE" | awk '{print $4}' | cut -d/ -f1 | head -1)
SEGREDOS="${SEGREDOS:-$HOME/hotel-swarm-segredos}"

case "${1:-}" in
iniciar)
  [ -n "$IP" ] || { echo "sem IP na interface $IFACE"; exit 1; }
  echo "Nó 1: $(hostname)  IP $IP  ($IFACE)"
  if $D info --format '{{.Swarm.LocalNodeState}}' | grep -q active; then
    echo "Saindo do Swarm antigo (remove o stack anterior)..."
    $D swarm leave --force >/dev/null
  fi
  $D swarm init --advertise-addr "$IP" --data-path-addr "$IP" >/dev/null
  echo
  echo "Rode no nó 2 e no nó 3 (com sudo se precisar):"
  echo
  echo "  docker swarm join --token $($D swarm join-token -q manager) $IP:2377"
  echo
  echo "Depois: $0 subir <HOSTNAME_NO2> <HOSTNAME_NO3>"
  ;;
subir)
  N2="${2:?informe o hostname do nó 2}"; N3="${3:?informe o hostname do nó 3}"
  N1=$($D node inspect self --format '{{.Description.Hostname}}')
  $D node ls
  for n in "$N2" "$N3"; do
    $D node inspect "$n" >/dev/null 2>&1 || { echo "nó '$n' não está no Swarm (veja docker node ls)"; exit 1; }
  done
  i=1
  for n in "$N1" "$N2" "$N3"; do
    $D node update --label-add galera$i=true --label-add rabbit$i=true --label-add swarm-node=node$i "$n" >/dev/null
    i=$((i+1))
  done
  echo "Labels: $N1=node1  $N2=node2  $N3=node3"

  mkdir -p "$SEGREDOS"; chmod 700 "$SEGREDOS"
  for s in jwt db_password rabbit_password; do
    [ -f "$SEGREDOS/$s.txt" ] || (umask 077; openssl rand -hex 24 > "$SEGREDOS/$s.txt")
    $D secret inspect "$s" >/dev/null 2>&1 || $D secret create "$s" "$SEGREDOS/$s.txt" >/dev/null
  done
  echo "Secrets prontos (arquivos em $SEGREDOS)"

  # O deploy às vezes responde "context deadline exceeded" com o cluster
  # ocupado; repetir é seguro.
  for t in 1 2 3; do
    if $D stack deploy -c docker-stack.yml hotel 2>&1 | grep -i "error"; then sleep 10; else break; fi
  done

  echo "Aguardando os serviços (a 1ª vez leva uns 4-5 min)..."
  for _ in $(seq 1 80); do
    falta=$($D stack services hotel --format '{{.Name}} {{.Replicas}}' | awk '{split($2,a,"/"); if (a[1]!=a[2]) print}')
    [ -z "$falta" ] && break; sleep 10
  done
  $D stack services hotel
  [ -z "$falta" ] || { echo "Ainda faltam réplicas:"; echo "$falta"; exit 1; }
  echo "Dando 1 min para RabbitMQ e Galera se acertarem..."
  sleep 60
  ./scripts/testar-sistema.sh "$IP"
  ;;
*)
  sed -n 2,14p "$0"; exit 1 ;;
esac
