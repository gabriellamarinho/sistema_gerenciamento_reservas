#!/usr/bin/env bash
# Instala e configura o keepalived nesta máquina para anunciar o vIP do sistema.
#
# O vIP fica em UMA das 3 máquinas. Se ela cair (ou o sistema parar de
# responder nela), outra assume o endereço em ~3-5 s. Como o front é publicado
# no routing mesh do Swarm (porta 80 em todos os nós), qualquer nó que tenha o
# vIP atende o sistema.
#
# Uso (como root, em CADA uma das 3 máquinas Linux, mudando PRIORIDADE):
#   sudo VIP=192.168.0.240 IFACE=enp0s3 PRIORIDADE=150 \
#        PEERS="192.168.0.102 192.168.0.103" \
#        ./deploy/swarm/keepalived/configurar-keepalived.sh
#
#   VIP         IP livre na rede (fora do DHCP): o endereço único do sistema
#   IFACE       interface desta máquina (ip -br a)
#   PRIORIDADE  diferente em cada máquina: 150, 100, 50
#   PEERS       IPs das OUTRAS duas máquinas, separados por espaço
#   NODE_IP     (opcional) IP desta máquina; padrão: o IP da IFACE
#   SENHA       (opcional) senha do VRRP, a mesma nas 3 (até 8 caracteres)
set -euo pipefail

: "${VIP:?defina VIP}"; : "${IFACE:?defina IFACE}"; : "${PRIORIDADE:?defina PRIORIDADE}"; : "${PEERS:?defina PEERS}"
NODE_IP="${NODE_IP:-$(ip -4 -o addr show dev "$IFACE" | awk '{print $4}' | cut -d/ -f1 | head -1)}"
[ -n "$NODE_IP" ] || { echo "não achei IP na interface $IFACE"; exit 1; }
SENHA="${SENHA:-hotel123}"
PREFIXO="$(ip -4 -o addr show dev "$IFACE" | awk '{print $4}' | cut -d/ -f2 | head -1)"

if ! command -v keepalived >/dev/null; then
  if command -v apt-get >/dev/null; then apt-get update -qq && apt-get install -y -qq keepalived curl
  elif command -v dnf >/dev/null; then dnf install -y -q keepalived curl
  else echo "instale o keepalived manualmente"; exit 1; fi
fi

PEERS_CONF=""
for p in $PEERS; do PEERS_CONF+="        ${p}"$'\n'; done

mkdir -p /etc/keepalived
cat > /etc/keepalived/keepalived.conf <<EOF
global_defs {
    router_id hotel_${NODE_IP//./_}
    script_user root
    enable_script_security
}

# Esta máquina só pode ter o vIP se o sistema responde nela (porta 80 do
# routing mesh do Swarm).
vrrp_script chk_sistema {
    script "/usr/bin/curl -fs -o /dev/null -m 2 http://${NODE_IP}/"
    interval 2
    fall 2
    rise 2
}

vrrp_instance HOTEL_VIP {
    state BACKUP
    interface ${IFACE}
    virtual_router_id 51
    priority ${PRIORIDADE}
    advert_int 1
    # Quando a máquina que caiu volta, ela NÃO toma o vIP de volta
    # (evita uma segunda interrupção durante a demonstração).
    nopreempt

    # Unicast: funciona em hotspot/Wi-Fi que bloqueia multicast.
    unicast_src_ip ${NODE_IP}
    unicast_peer {
${PEERS_CONF}    }

    authentication {
        auth_type PASS
        auth_pass ${SENHA}
    }

    virtual_ipaddress {
        ${VIP}/${PREFIXO} dev ${IFACE}
    }

    track_script {
        chk_sistema
    }
}
EOF

systemctl enable --now keepalived
systemctl restart keepalived
sleep 4
echo "keepalived configurado. Estado:"
if ip -4 addr show dev "$IFACE" | grep -q " ${VIP}/"; then
  echo "  esta máquina ESTÁ com o vIP ${VIP}"
else
  echo "  esta máquina está em espera (o vIP ${VIP} está em outra máquina ou o sistema ainda não responde aqui)"
fi
echo "Log: journalctl -u keepalived -f"
