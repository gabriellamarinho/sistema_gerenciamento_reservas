# VM pronta do cluster (hotel-swarm.ova)

Uma VM Debian 13 com tudo dentro: Docker, keepalived, as 8 imagens da
stack já baixadas (não precisa de internet no dia), `deploy/swarm` em
`/opt/hotel` e o comando `hotel`. A mesma `.ova` serve para os 3 nós.

Login: `hotel` / `hotel` (entra sozinho no console). Teclado ABNT2.

## No laboratório

1. VirtualBox → Arquivo → Importar Appliance → `hotel-swarm.ova`.
   Deixe "Gerar novos endereços MAC para todas as placas" marcado.
2. Configurações da VM → Rede → Placa 1: **Placa em modo Bridge**, nome:
   o adaptador **cabeado** do computador (não o Wi-Fi).
3. Ligue. A tela mostra a ajuda do comando `hotel`. Em resumo:

| Onde       | Comando                    | O que faz                                        |
|------------|----------------------------|--------------------------------------------------|
| todas      | `hotel diag`               | IP, DNS e internet                               |
| nó 1       | `hotel iniciar`            | cria o Swarm e mostra o comando dos outros       |
| nó 2 e 3   | `hotel entrar 2 IP_NO1`    | entra no Swarm (busca o token sozinho)           |
| nó 1       | `hotel subir`              | promove a managers, labels, segredos, deploy, teste |
| todas      | `hotel vip IP_LIVRE`       | keepalived com o vIP (o mesmo IP nas 3)          |
| fora/qualquer | `hotel monitor IP_LIVRE` | 1 curl por segundo                              |

Outros: `hotel status`, `hotel teste [IP]`, `hotel logs SERVICO`,
`hotel reset` (apaga o cluster e os dados nesta VM).

Para achar um IP livre para o vIP: `hotel diag ips-livres`. Para testar a
rede entre duas VMs antes de tudo: `hotel diag servir` numa e
`hotel diag testar IP_DA_OUTRA` na outra.

## Como a imagem foi feita

1. Imagem `debian-13-generic-amd64.qcow2` (cloud.debian.org), aumentada
   para 20 GB, com cloud-init criando o usuário `hotel`.
2. Dentro dela: Docker CE (repositório oficial), keepalived, ferramentas,
   `docker pull` das imagens do `docker-stack.yml`, cópia de `deploy/swarm`
   para `/opt/hotel` e `vm/hotel` para `/usr/local/bin/hotel`.
3. Ajustes: netplan com DHCP em qualquer `en*` (sem depender do MAC),
   cloud-init desligado, teclado ABNT2, fuso America/Recife, login
   automático no tty1, chaves SSH regeradas no 1º boot.
4. Selagem: `/etc/machine-id` zerado (senão as 3 VMs pegam o mesmo IP do
   DHCP), chaves SSH e `/var/lib/docker/engine-id` apagados.
5. `empacotar-ova.sh`: converte para VMDK streamOptimized e gera o OVF
   (2 CPUs, 4 GB, SATA, placa E1000 em Bridge).

Ensaio feito com 3 cópias em QEMU numa rede com DHCP: cluster montado só
com os comandos acima, teste de ponta a ponta 8/8, nó 1 (líder e dono do
vIP) desligado à força → 3 requisições falharam (~10 s) e o sistema seguiu
8/8; ao religar, o nó 1 voltou sozinho e as réplicas voltaram a 3/3.
