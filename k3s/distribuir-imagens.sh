#!/usr/bin/env bash
# Builda as 5 imagens do sistema e importa no containerd de cada nó k3s,
# sem precisar de registry (útil no dia da apresentação, sem internet boa).
#
# Uso (na raiz do repositório, numa máquina com docker ou podman):
#   ./k3s/distribuir-imagens.sh usuario@ip-no1 usuario@ip-no2 usuario@ip-no3
#
# O usuário remoto precisa de sudo sem senha (ou rode como root).
# Alternativa com registry: veja "Imagens" no README-k8s.md.
set -euo pipefail

[ $# -ge 1 ] || { echo "uso: $0 usuario@no1 [usuario@no2 ...]"; exit 1; }
TAG="${TAG:-1.0}"
PREFIXO="${PREFIXO:-localhost/hotel}"
CLI="$(command -v podman || command -v docker)" || { echo "instale docker ou podman"; exit 1; }
SERVICOS=(usuarios-service quartos-service reservas-service load-balancer front-service)

cd "$(dirname "$0")/.."
IMAGENS=()
for s in "${SERVICOS[@]}"; do
  echo ">> build $s"
  "$CLI" build -q -t "$PREFIXO/$s:$TAG" "$s"
  IMAGENS+=("$PREFIXO/$s:$TAG")
done

TAR="$(mktemp -d)/hotel-imagens.tar"
if [[ "$CLI" == *podman ]]; then
  "$CLI" save -q -m --format docker-archive -o "$TAR" "${IMAGENS[@]}"
else
  "$CLI" save -o "$TAR" "${IMAGENS[@]}"
fi
echo ">> pacote: $(du -h "$TAR" | cut -f1)"

for no in "$@"; do
  echo ">> importando em $no"
  # /var/tmp e não /tmp: em várias distros /tmp fica na RAM.
  scp -q "$TAR" "$no:/var/tmp/hotel-imagens.tar"
  ssh "$no" "sudo k3s ctr -n k8s.io images import /var/tmp/hotel-imagens.tar >/dev/null && rm -f /var/tmp/hotel-imagens.tar"
done
rm -f "$TAR"
echo ">> pronto"
