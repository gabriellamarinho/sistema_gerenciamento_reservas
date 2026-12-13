#!/usr/bin/env bash
# Instala o k3s em modo HA (etcd embutido) num dos 3 servers.
#
# Uso (como root, em cada máquina):
#   1ª máquina:   MODO=primeiro TOKEN=<segredo> VIP_CP=<ip> IFACE=<iface> ./instalar-k3s.sh
#   2ª e 3ª:      MODO=juntar   TOKEN=<segredo> VIP_CP=<ip> IFACE=<iface> SERVER=<ip-da-1ª> ./instalar-k3s.sh
#
#   TOKEN   segredo compartilhado do cluster (o mesmo nas 3), ex.: openssl rand -hex 16
#   VIP_CP  endereço livre na rede, usado como vIP do control plane (kubectl)
#   IFACE   interface de rede das máquinas (ex.: enp1s0, eth0, wlp2s0)
#   SERVER  IP da 1ª máquina (só para o join inicial)
set -euo pipefail

: "${MODO:?defina MODO=primeiro ou MODO=juntar}"
: "${TOKEN:?defina TOKEN}"
: "${VIP_CP:?defina VIP_CP}"
: "${IFACE:?defina IFACE}"
K3S_VERSION="${K3S_VERSION:-v1.37.3+k3s1}"
DIR="$(cd "$(dirname "$0")" && pwd)"

mkdir -p /etc/rancher/k3s /var/lib/rancher/k3s/server/manifests

cat > /etc/rancher/k3s/config.yaml <<EOF
token: "${TOKEN}"
tls-san:
  - "${VIP_CP}"
write-kubeconfig-mode: "0644"
# O vIP e os LoadBalancers ficam com o kube-vip; traefik não é usado.
disable:
  - servicelb
  - traefik
# Detecta nó fora do ar mais rápido (padrão 40-50 s): os Pods do nó que caiu
# saem dos Endpoints em ~20 s.
kube-controller-manager-arg:
  - "node-monitor-grace-period=20s"
EOF

if [ "$MODO" = "primeiro" ]; then
  echo "cluster-init: true" >> /etc/rancher/k3s/config.yaml
  # O kube-vip sobe junto com o primeiro server (k3s aplica tudo desta pasta).
  sed -e "s/__VIP_CP__/${VIP_CP}/" -e "s/__IFACE__/${IFACE}/" \
    "$DIR/kube-vip.yaml" > /var/lib/rancher/k3s/server/manifests/kube-vip.yaml
else
  : "${SERVER:?defina SERVER=<ip da 1ª máquina>}"
  echo "server: \"https://${SERVER}:6443\"" >> /etc/rancher/k3s/config.yaml
fi

curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION="$K3S_VERSION" sh -s - server

echo
echo "k3s instalado. Nós do cluster:"
k3s kubectl get nodes -o wide
