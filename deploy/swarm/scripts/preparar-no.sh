#!/usr/bin/env bash
# Prepara uma máquina Linux para ser nó do Swarm do hotel.
# Rodem EM CASA (com internet), uma vez, em cada máquina (nó 2 e nó 3; o nó 1
# já está pronto). Funciona em Debian/Ubuntu e Fedora, nativo ou VM em modo Bridge.
#
#   sudo ./deploy/swarm/scripts/preparar-no.sh
#
# Faz: instala Docker e keepalived, libera as portas no firewall, baixa as
# imagens do sistema e mostra o IP/interface para anotar.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "rode com sudo"; exit 1; }

IMAGENS="brurdgz/hotel-front-service:1.0 brurdgz/hotel-usuarios-service:1.0
brurdgz/hotel-quartos-service:1.0 brurdgz/hotel-reservas-service:1.0
brurdgz/hotel-mariadb-galera:11.8 haproxy:alpine nginx:alpine rabbitmq:3.13-management"

echo "== Docker e keepalived"
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
if command -v apt-get >/dev/null; then
  apt-get install -y -qq keepalived curl >/dev/null
elif command -v dnf >/dev/null; then
  dnf install -y -q keepalived curl >/dev/null
fi
systemctl enable --now docker >/dev/null 2>&1
[ -n "${SUDO_USER:-}" ] && usermod -aG docker "$SUDO_USER"

echo "== Firewall (2377/tcp, 7946/tcp+udp, 4789/udp, 80/tcp, VRRP)"
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  for p in 2377/tcp 7946/tcp 7946/udp 4789/udp 80/tcp; do ufw allow "$p" >/dev/null; done
  ufw allow proto vrrp from any to any >/dev/null 2>&1 || true
elif systemctl is-active -q firewalld; then
  for p in 2377/tcp 7946/tcp 7946/udp 4789/udp 80/tcp; do firewall-cmd -q --permanent --add-port="$p"; done
  firewall-cmd -q --permanent --add-rich-rule='rule protocol value="vrrp" accept' || true
  firewall-cmd -q --reload
else
  echo "   (nenhum firewall ativo)"
fi

echo "== Baixando as imagens (pode demorar)"
for i in $IMAGENS; do docker pull -q "$i"; done

echo
echo "Pronto. Anote o IP e a interface desta máquina (a linha com o IP da rede):"
ip -br -4 addr | grep -vE '^(lo|docker|br-|veth|virbr)'
echo "Hostname: $(hostname)   (os nomes das 3 máquinas precisam ser diferentes)"
