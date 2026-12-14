#!/usr/bin/env bash
# Instala o k3s em modo HA (etcd embutido) num dos 3 servers.
#
# Uso (como root, em cada máquina):
#   1ª máquina:   MODO=primeiro TOKEN=<segredo> VIP_CP=<ip> IFACE=<iface> ./instalar-k3s.sh
#   2ª e 3ª:      MODO=juntar   TOKEN=<segredo> VIP_CP=<ip> IFACE=<iface> SERVER=<ip-da-1ª> ./instalar-k3s.sh
#
#   TOKEN   segredo compartilhado do cluster (o mesmo nas 3), ex.: openssl rand -hex 16
#   VIP_CP  endereço livre na rede, usado como vIP do control plane (kubectl)
#   IFACE   interface de rede DESTA máquina (ex.: enp0s3, wlp1s0); veja com: ip -br a
#           Cada máquina pode ter um nome diferente.
#   SERVER  IP da 1ª máquina ou o VIP_CP (só para o join inicial)
#   NODE_IP (opcional) IP desta máquina, se ela tiver mais de uma rede
#           (padrão: o IP da interface IFACE)
#   IMAGENS_URL (opcional) ex.: http://<ip-do-servidor>:8000 — baixa as imagens
#           pela rede local em vez da internet (veja k3s/servir-imagens.sh)
set -euo pipefail

: "${MODO:?defina MODO=primeiro ou MODO=juntar}"
: "${TOKEN:?defina TOKEN}"
: "${VIP_CP:?defina VIP_CP}"
: "${IFACE:?defina IFACE}"
K3S_VERSION="${K3S_VERSION:-v1.37.3+k3s1}"
NODE_IP="${NODE_IP:-$(ip -4 -o addr show dev "$IFACE" | awk '{print $4}' | cut -d/ -f1 | head -1)}"
[ -n "$NODE_IP" ] || { echo "não achei IP na interface $IFACE (confira com: ip -br a)"; exit 1; }
DIR="$(cd "$(dirname "$0")" && pwd)"

mkdir -p /etc/rancher/k3s /var/lib/rancher/k3s/server/manifests /var/lib/rancher/k3s/agent/images

# Imagens sem internet: se IMAGENS_URL apontar para a máquina que serve os
# pacotes (k3s/servir-imagens.sh), baixa tudo pela rede local. O k3s importa
# sozinho o que estiver em agent/images/ quando inicia.
if [ -n "${IMAGENS_URL:-}" ]; then
  for f in hotel-imagens.tar extras-imagens.tar k3s-airgap-images-amd64.tar.zst; do
    echo ">> baixando $f de $IMAGENS_URL"
    curl -fsS "$IMAGENS_URL/$f" -o "/var/lib/rancher/k3s/agent/images/$f" || echo "   (não encontrado, seguindo)"
  done
fi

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
# Fixa o IP e a interface do nó (evita pegar a rede errada com cabo + Wi-Fi, VPN etc.)
node-ip: "${NODE_IP}"
flannel-iface: "${IFACE}"
EOF

# Fedora/RHEL com SELinux ligado: o instalador do k3s instala o k3s-selinux.
if command -v selinuxenabled >/dev/null && selinuxenabled; then
  echo "selinux: true" >> /etc/rancher/k3s/config.yaml
fi

# firewalld (padrão no Fedora): libera as portas do k3s e do sistema, e a
# rede interna dos Pods/Services.
if systemctl is-active -q firewalld 2>/dev/null; then
  for p in 80/tcp 6443/tcp 2379-2380/tcp 10250/tcp 8472/udp; do
    firewall-cmd -q --permanent --add-port="$p"
  done
  firewall-cmd -q --permanent --zone=trusted --add-source=10.42.0.0/16
  firewall-cmd -q --permanent --zone=trusted --add-source=10.43.0.0/16
  firewall-cmd -q --reload
fi

if [ "$MODO" = "primeiro" ]; then
  echo "cluster-init: true" >> /etc/rancher/k3s/config.yaml
  # O kube-vip sobe junto com o primeiro server (k3s aplica tudo desta pasta).
  sed -e "s/__VIP_CP__/${VIP_CP}/" \
    "$DIR/kube-vip.yaml" > /var/lib/rancher/k3s/server/manifests/kube-vip.yaml
else
  : "${SERVER:?defina SERVER=<ip da 1ª máquina>}"
  echo "server: \"https://${SERVER}:6443\"" >> /etc/rancher/k3s/config.yaml
fi

# Se o k3s já foi pré-instalado em casa (INSTALL_K3S_SKIP_START), só liga o
# serviço: funciona mesmo sem internet. Senão, instala pela internet.
if [ -f /etc/systemd/system/k3s.service ] && k3s --version 2>/dev/null | grep -qF "$K3S_VERSION"; then
  echo ">> k3s $K3S_VERSION já instalado: iniciando o serviço"
  systemctl enable --now k3s
else
  curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION="$K3S_VERSION" sh -s - server
fi
echo ">> aguardando o nó ficar pronto"
until k3s kubectl get nodes >/dev/null 2>&1; do sleep 3; done

echo
echo "k3s instalado. Nós do cluster:"
k3s kubectl get nodes -o wide
