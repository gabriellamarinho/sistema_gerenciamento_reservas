#!/usr/bin/env bash
# Monta (uma vez, com internet) e serve na rede local os pacotes de imagens
# que os nós precisam, para o dia da apresentação não depender de internet.
#
#   ./k3s/servir-imagens.sh preparar   # com internet: builda/baixa tudo em $DIR
#   ./k3s/servir-imagens.sh servir     # na rede local: serve $DIR na porta 8000
#
# Nos nós: IMAGENS_URL=http://<ip-desta-maquina>:8000 ... ./k3s/instalar-k3s.sh
set -euo pipefail

DIR="${DIR:-/srv/hotel-airgap}"
TAG="${TAG:-1.0}"
K3S_VERSION="${K3S_VERSION:-v1.37.3+k3s1}"
EXTRAS=(docker.io/library/mariadb:11.8 docker.io/library/rabbitmq:4.1-management ghcr.io/kube-vip/kube-vip:v1.3.2)
SERVICOS=(usuarios-service quartos-service reservas-service load-balancer front-service)

case "${1:-}" in
  preparar)
    CLI="$(command -v podman || command -v docker)"
    cd "$(dirname "$0")/.."
    mkdir -p "$DIR"
    imgs=()
    for s in "${SERVICOS[@]}"; do
      "$CLI" build -q -t "localhost/hotel/$s:$TAG" "$s"; imgs+=("localhost/hotel/$s:$TAG")
    done
    for e in "${EXTRAS[@]}"; do "$CLI" pull -q "$e" >/dev/null; done
    if [[ "$CLI" == *podman ]]; then OPT=(-q -m --format docker-archive); else OPT=(); fi
    "$CLI" save "${OPT[@]}" -o "$DIR/hotel-imagens.tar" "${imgs[@]}"
    "$CLI" save "${OPT[@]}" -o "$DIR/extras-imagens.tar" "${EXTRAS[@]}"
    curl -fsSL -o "$DIR/k3s-airgap-images-amd64.tar.zst" \
      "https://github.com/k3s-io/k3s/releases/download/${K3S_VERSION/+/%2B}/k3s-airgap-images-amd64.tar.zst"
    ls -lh "$DIR"
    ;;
  servir)
    if systemctl is-active -q firewalld 2>/dev/null; then
      firewall-cmd -q --add-port=8000/tcp || echo "(rode com sudo para abrir a porta 8000 no firewalld)"
    fi
    echo "Servindo $DIR em http://$(hostname -I | awk '{print $1}'):8000 (Ctrl+C para parar)"
    cd "$DIR" && exec python3 -m http.server 8000
    ;;
  *) echo "uso: $0 preparar|servir"; exit 1 ;;
esac
