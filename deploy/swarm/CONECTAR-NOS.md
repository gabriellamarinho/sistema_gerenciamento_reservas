# Montar o cluster no dia (roteiro curto)

Este é o passo a passo para ligar as 3 máquinas e subir o sistema. Os detalhes de
cada peça estão em [PREPARACAO-DO-SWARM.md](PREPARACAO-DO-SWARM.md).

| Nó | Máquina | O que precisa |
|---|---|---|
| nó 1 | servidor da Bruna (Fedora, Wi-Fi) | **já está pronto**: Docker, keepalived, firewall, imagens e secrets em `~/hotel-swarm-segredos` |
| nó 2 | notebook de uma colega | **VM Linux** (VirtualBox) com rede em **modo Bridge** |
| nó 3 | notebook da outra colega | **VM Linux** (VirtualBox) com rede em **modo Bridge** |

> **Docker Desktop / WSL não servem como nó.** O Swarm e o keepalived precisam de
> um IP da rede de verdade. Usem a VM do VirtualBox em Bridge (Debian ou Ubuntu).
> Os hostnames das 3 máquinas precisam ser diferentes (`hostnamectl set-hostname no2`).

## Em casa, antes da aula (com internet)

Em **cada VM** (nó 2 e nó 3), com o repositório clonado:

```bash
git clone https://github.com/gabriellamarinho/sistema_gerenciamento_reservas.git
cd sistema_gerenciamento_reservas
sudo ./deploy/swarm/scripts/preparar-no.sh
```

Instala Docker e keepalived, abre as portas no firewall e **baixa as imagens**. No fim
mostra o IP, a interface (ex.: `enp0s3`) e o hostname. Se a rede da aula bloquear o
Docker Hub, as imagens já estão na máquina.

## Na aula

**0. Todo mundo na mesma rede** (o Wi-Fi da sala ou o hotspot de um celular). Em cada
máquina, `ip -br -4 a` e anotem:

```text
nó 1 (servidor): IP ____________  interface wlp1s0
nó 2:            IP ____________  interface ______  hostname ______
nó 3:            IP ____________  interface ______  hostname ______
vIP (livre):     ____________     (ex.: mesmo começo da rede com final .240)
```

Testem: de cada máquina, `ping` nas outras duas. Confirmem que ninguém responde no vIP
(`ping -c2 <VIP>` deve falhar).

**1. Nó 1: criar o Swarm** (no servidor, na pasta do repositório):

```bash
./deploy/swarm/scripts/montar-cluster.sh iniciar
```

O script imprime um `docker swarm join --token ... <IP_NO1>:2377`.

**2. Nó 2 e nó 3: entrar** colando aquele comando com `sudo` na frente:

```bash
sudo docker swarm join --token <TOKEN> <IP_NO1>:2377
```

**3. Nó 1: subir o sistema**, com os hostnames do nó 2 e do nó 3:

```bash
./deploy/swarm/scripts/montar-cluster.sh subir <HOSTNAME_NO2> <HOSTNAME_NO3>
```

Põe os labels, cria os secrets, faz o deploy, espera as 12 linhas ficarem `1/1`/`3/3`
(uns 4–5 min) e roda o teste de ponta a ponta. Precisa terminar com `8 OK, 0 falha(s)`.

**4. vIP: keepalived nas 3 máquinas** (cada uma com sua prioridade e os IPs das outras duas):

```bash
# nó 1 (servidor)
sudo VIP=<VIP> IFACE=wlp1s0 PRIORIDADE=150 PEERS="<IP_NO2> <IP_NO3>" ./deploy/swarm/keepalived/configurar-keepalived.sh
# nó 2
sudo VIP=<VIP> IFACE=<iface> PRIORIDADE=100 PEERS="<IP_NO1> <IP_NO3>" ./deploy/swarm/keepalived/configurar-keepalived.sh
# nó 3
sudo VIP=<VIP> IFACE=<iface> PRIORIDADE=50  PEERS="<IP_NO1> <IP_NO2>" ./deploy/swarm/keepalived/configurar-keepalived.sh
```

Só uma máquina diz "ESTÁ com o vIP". Confiram pelo vIP:

```bash
./deploy/swarm/scripts/testar-sistema.sh <VIP>
```

**5. Demonstração de falha.** Num computador fora do cluster (ou num dos que não vão
ser desligados), deixem o monitor rodando:

```bash
./deploy/swarm/scripts/monitorar.sh <VIP>
```

Desliguem uma máquina (de preferência a que **está com o vIP**: `ip -br a | grep <VIP>`).
Enquanto ela estiver fora, rodem `testar-sistema.sh <VIP>` para mostrar que login,
cadastro e reserva continuam funcionando. Liguem de novo e mostrem `sudo docker node ls`
voltando a `Ready` e `sudo docker stack services hotel` voltando a `3/3`. Se algum serviço
ficar `Pending` depois de 2–3 min, usem o `service update --force` da tabela abaixo.

## O que o ensaio mostrou (15/12, servidor + 2 VMs)

| Teste | Monitor (1 curl/s no vIP) | Gravações |
|---|---|---|
| Desligar nó sem vIP | 1–2 s sem resposta | OK em 5 s |
| Desligar nó **com o vIP** e líder do Swarm | 1–2 s (vIP trocou de máquina em ~3 s) | OK em 5–10 s |
| Derrubar o nó 1 (Galera/RabbitMQ "principais") | 0 falhas | OK em 10 s |
| Religar o nó | — | de volta em 1–2 min, Galera com 3 nós e dados iguais nos 3 |

Durante a falha, o evento "quarto indisponível" (RabbitMQ) pode levar até ~1 min para
ser processado, mas não se perde.

## Se algo der errado

| Sintoma | O que fazer |
|---|---|
| `join` não conecta | firewall/rede: do nó 2, `nc -zv <IP_NO1> 2377`. A VM está em **Bridge**? |
| `docker stack deploy` diz `context deadline exceeded` | rodem o `subir` de novo (é seguro) |
| Serviço parado em `0/1` | `sudo docker service ps hotel_<serviço> --no-trunc` mostra o erro |
| Máquina religou, mas os serviços dela ficam `Pending` | force-os: `for s in mariadb-N rabbit-N data-router front-service load-balancer usuarios-service quartos-service reservas-service; do sudo docker service update --force --detach hotel_$s; done` (N = número da máquina; detalhes em PREPARACAO-DO-SWARM.md) |
| Nenhuma máquina pega o vIP | `journalctl -u keepalived -f`; o sistema responde em `curl http://<IP_DA_MAQUINA>/`? |
| As 3 caíram juntas e o Galera não volta | seção "Se o Galera não voltar" em PREPARACAO-DO-SWARM.md |
| Começar do zero | no nó 1, `montar-cluster.sh iniciar` de novo; nos outros, `sudo docker swarm leave --force`. Para apagar os dados também: `sudo docker volume rm $(sudo docker volume ls -q \| grep ^hotel_)` em cada máquina |
