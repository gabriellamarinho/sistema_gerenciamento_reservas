# Preparação dos três computadores para o Docker Swarm

> **Roteiro curto para o dia:** [CONECTAR-NOS.md](CONECTAR-NOS.md) (scripts `preparar-no.sh`,
> `montar-cluster.sh`, `testar-sistema.sh` e `monitorar.sh` fazem quase tudo).

Este guia prepara três computadores para executar o stack do sistema de reservas e deixa os comandos do dia organizados. Ele cobre a entrada dos nós, a distribuição das imagens, a restauração dos secrets e a validação pela LAN ou por VPN.

## Situação atual

O Swarm que está rodando agora tem somente o nó `docker-desktop` e anuncia `127.0.0.1`. Esse endereço só é acessível localmente; os outros computadores não conseguirão entrar nesse Swarm como ele está. No dia, quando houver um IP fixo e alcançável, será necessário recriar o Swarm no manager com esse endereço. Isso interrompe os serviços e recria o estado de controle do cluster.

O banco usa volumes locais. Os dados do volume MariaDB atual ficam no computador onde ele está armazenado e não são transferidos quando uma tarefa muda de nó. Antes da mudança, façam backup do banco e decidam se vão preservar esses dados ou começar com bancos novos. Se forem preservar, mantenham `mariadb-1` no computador que guarda o volume atual.

## O que esta configuração entrega e limites

- Aplicação web, APIs, balanceador HTTP e `data-router` têm três réplicas, **no máximo uma por nó** (`max_replicas_per_node: 1`). Com um nó fora, a terceira réplica fica pendente e volta sozinha para o nó quando ele religar.
- Endereço único (vIP): o **keepalived** roda em cada máquina (fora do Swarm) e mantém um IP flutuante na máquina que está respondendo. Se ela cai, outra assume em ~3–5 s. Veja o passo 6.
- MariaDB Galera tem três membros com volumes locais separados e replicação síncrona do próprio Galera. O HAProxy distribui conexões SQL pelos membros disponíveis.
- RabbitMQ forma um cluster de três membros. As novas mensagens de atualização usam fila quorum, replicada pelo RabbitMQ.
- Com a queda de um nó, Swarm mantém quorum de managers (2/3), Galera mantém quorum (2/3) e a fila quorum do RabbitMQ continua operando com maioria.
- Com dois nós fora, o Swarm perde quorum de managers e não consegue reprogramar tarefas; Galera perde quorum e deve parar operações de escrita; RabbitMQ perde a maioria da fila quorum. Isso é comportamento esperado para evitar divergência de dados. Restabeleçam pelo menos dois nós antes de tentar recuperar o manager ou os serviços com estado.

As réplicas de contêiner não copiam volumes locais. A persistência do banco depende da replicação Galera e a disponibilidade RabbitMQ depende das filas quorum; os dados de cada membro continuam no volume do nó correspondente. Este stack é para testes distribuídos em LAN, não constitui backup. A configuração atual desta máquina anuncia `127.0.0.1`, portanto a validação multi-host só será possível depois da recriação do Swarm com IP LAN, indicada abaixo.

## Antes do dia

### Preparar cada computador

- Usem **Linux com Docker Engine** nos três nós: Linux nativo ou VM Linux (VirtualBox) com a rede em **modo Bridge**. Mantenham versões compatíveis entre os três nós.
- **Docker Desktop (Windows/macOS) não serve como nó.** O Engine dele roda numa VM interna, anuncia `127.0.0.1`, os outros computadores não alcançam as portas do Swarm e o keepalived não consegue anunciar o vIP. Num notebook Windows, criem uma VM Linux em Bridge e instalem o Docker Engine nela (`curl -fsSL https://get.docker.com | sudo sh`).
- Escolham hostnames fáceis de reconhecer, por exemplo `hotel-node1`, `hotel-node2`, `hotel-node3`.
- Reservem IPs fixos no DHCP da LAN para os três computadores. O manager precisa manter o mesmo IP. Docker recomenda endereço estável para o manager. [Docker: administrar um Swarm](https://docs.docker.com/engine/swarm/admin_guide/)
- Confirmem em cada computador:

  ```bash
  docker version
  docker info
  ```

- Deixem os computadores ligados à alimentação, sem suspensão automática, e confirmem espaço em disco suficiente para imagens e volumes MariaDB/RabbitMQ.

### Preparar conectividade

Permitam tráfego entre os três computadores na rede local:

| Porta | Protocolo | Uso |
|---|---|---|
| 2377 | TCP | Controle e gerenciamento do Swarm |
| 7946 | TCP e UDP | Descoberta e comunicação entre nós |
| 4789 | UDP | Tráfego da rede overlay |

Essas portas precisam estar liberadas entre os hosts do Swarm. A porta 80/TCP deve estar liberada do computador de teste até os nós para abrir a aplicação. O stack publica o frontend em modo ingress, então a porta pode ser acessada em qualquer nó ativo. Não publiquem MariaDB, RabbitMQ ou a API diretamente na LAN: os serviços comunicam entre si pela rede overlay. [Docker: requisitos de rede e routing mesh](https://docs.docker.com/engine/swarm/ingress)

Antes de usar uma VPN para conectar redes distintas, confirmem que ela permite entre os nós TCP 2377, TCP/UDP 7946 e UDP 4789. Não exponham as portas de controle do Swarm diretamente à Internet.

### Preparar imagens

As imagens do projeto estão **públicas no Docker Hub** (conta `brurdgz`); as outras são
oficiais. Com internet, cada máquina baixa sozinha no `docker stack deploy`. Para adiantar
(e não depender da rede do campus), rodem em **cada** máquina antes do dia:

```bash
docker pull brurdgz/hotel-front-service:1.0
docker pull brurdgz/hotel-usuarios-service:1.0
docker pull brurdgz/hotel-quartos-service:1.0
docker pull brurdgz/hotel-reservas-service:1.0
docker pull brurdgz/hotel-mariadb-galera:11.8
docker pull haproxy:alpine
docker pull nginx:alpine
docker pull rabbitmq:3.13-management
```

**Plano B sem internet:** levem um arquivo com todas as imagens e carreguem com `docker load`:

```bash
docker save -o hotel-images.tar \
  brurdgz/hotel-front-service:1.0 brurdgz/hotel-usuarios-service:1.0 \
  brurdgz/hotel-quartos-service:1.0 brurdgz/hotel-reservas-service:1.0 \
  brurdgz/hotel-mariadb-galera:11.8 haproxy:alpine nginx:alpine rabbitmq:3.13-management
docker load -i hotel-images.tar   # em cada máquina
```

Nesse caso façam o deploy com `--resolve-image never` (não consulta o Docker Hub).

**Mudou o código?** Gerem e publiquem de novo (precisa de `docker login` na conta `brurdgz`),
na raiz do repositório. Se trocarem a tag (ex.: `1.1`), troquem também no `docker-stack.yml`.

```bash
for s in front-service usuarios-service quartos-service reservas-service; do  # na raiz do repo
  docker build -t brurdgz/hotel-$s:1.0 $s && docker push brurdgz/hotel-$s:1.0
done
docker build -t brurdgz/hotel-mariadb-galera:11.8 -f deploy/swarm/Dockerfile.mariadb-galera deploy/swarm
docker push brurdgz/hotel-mariadb-galera:11.8
```

### Preparar secrets e dados

O stack espera estes Docker Secrets:

```text
jwt
db_password
rabbit_password
```

Guardem os valores originais em um gerenciador de segredos ou em arquivos protegidos. Ao recriar o Swarm, os secrets do Swarm atual não podem ser exportados pelo Docker e precisarão ser criados novamente. Se preservarem os dados existentes do MariaDB, `db_password` deve continuar igual à senha que inicializou esse banco.

Se começarem com bancos novos, o stack cria `usuarios_db`, `quartos_db` e `reservas_db` na primeira inicialização do volume. Não removam volumes para “limpar” o cluster sem confirmar que os dados podem ser descartados.

## No dia, quando os três estiverem na mesma LAN

### 1. Conferir IPs e conectividade

Anotem os IPs reservados:

```text
Manager / node1: <IP_NODE1>
node2:           <IP_NODE2>
node3:           <IP_NODE3>
```

De cada computador, confirmem que conseguem alcançar o IP do manager e que o firewall permite as portas da tabela acima. Se usarem Docker Desktop, verifiquem que o endereço anunciado é o IP alcançável da máquina, e não `127.0.0.1` ou um endereço interno de WSL2.

### 2. Recriar o Swarm no manager

Façam primeiro o backup MariaDB, caso queiram manter os dados atuais. No manager, executem:

```bash
docker swarm leave --force
docker swarm init --advertise-addr <IP_NODE1> --data-path-addr <IP_NODE1>
```

`--advertise-addr` informa aos demais nós como alcançar o manager. `--data-path-addr` escolhe o endereço usado para tráfego overlay; para esta LAN simples, pode ser o mesmo IP. [Docker: inicializar um Swarm](https://docs.docker.com/engine/swarm/swarm-tutorial/create-swarm)

### 3. Adicionar os outros computadores

Como são três computadores e o objetivo é testar tolerância à queda de um manager, usem três managers. Com três managers, o Swarm mantém quorum com dois disponíveis e tolera a perda de um. [Docker: quorum de managers](https://docs.docker.com/engine/swarm/admin_guide/)

No node1, obtenham o comando de entrada:

```bash
docker swarm join-token manager
```

Executem o comando impresso no terminal de node2 e node3. O token é uma credencial do cluster; não o publiquem em chats ou documentos compartilhados. Depois, no node1:

```bash
docker node ls
```

Os três nós devem aparecer `Ready`, e dois dos três managers devem estar `Reachable` enquanto o líder aparece como `Leader`.

### 4. Atribuir os labels usados pelo stack

O stack usa labels para fixar cada membro MariaDB/Galera e RabbitMQ a um nó. Substituam `<NODE1>`, `<NODE2>` e `<NODE3>` pelos nomes exibidos em `docker node ls`:

```bash
docker node update --label-add galera1=true --label-add rabbit1=true <NODE1>
docker node update --label-add galera2=true --label-add rabbit2=true <NODE2>
docker node update --label-add galera3=true --label-add rabbit3=true <NODE3>
docker node update --label-add swarm-node=node1 <NODE1>
docker node update --label-add swarm-node=node2 <NODE2>
docker node update --label-add swarm-node=node3 <NODE3>
```

Se forem preservar o banco atual, usem como `<NODE1>` o computador que contém o volume `mariadb1` atual. Não movam o serviço MariaDB-1 para outro nó sem preparar a migração/restauração dos dados.

### 5. Recriar secrets e fazer deploy

No manager, a partir do diretório `deploy/swarm`, criem os três secrets usando os arquivos protegidos que prepararam. Exemplo:

```bash
docker secret create jwt /caminho-protegido/jwt.txt
docker secret create db_password /caminho-protegido/db_password.txt
docker secret create rabbit_password /caminho-protegido/rabbit_password.txt
```

Confirmem que as imagens locais foram carregadas em todos os nós e façam o deploy:

```bash
docker stack deploy -c docker-stack.yml hotel
```

O serviço interno `data-router` tem três réplicas e encaminha conexões SQL aos nós Galera e AMQP aos nós RabbitMQ que respondem às verificações TCP. Os microsserviços usam esse endpoint comum. As filas novas de atualização de quartos usam o nome `atualizar_status_quarto_quorum` e tipo quorum; a fila antiga classic fica preservada durante a troca.

> **Editou algum arquivo de configuração** (`haproxy.cfg`, `load-balancer.conf`, scripts)?
> O Swarm não deixa mudar um `config` que já existe. Troque o nome dele no
> `docker-stack.yml` (ex.: `data_router_haproxy_v2` → `_v3`, nos dois lugares) antes do
> `docker stack deploy`, senão o deploy falha com "only updates to Labels are allowed".

> Não usem o `docker-stack.single.yml` na apresentação: ele é de depuração (os serviços
> ficam em `sleep infinity`).

### 6. vIP com keepalived (o endereço único do sistema)

Escolham um IP **livre** na rede, fora da faixa de DHCP (ex.: `.240`), e confirmem que
ninguém responde (`ping -c2 <VIP>` com 100% de perda). Depois que o stack estiver no ar,
rodem em **cada** máquina, a partir da raiz do repositório, mudando a `PRIORIDADE` e os
`PEERS` (IPs das outras duas):

```bash
# máquina 1
sudo VIP=<VIP> IFACE=<iface> PRIORIDADE=150 PEERS="<IP_NODE2> <IP_NODE3>" ./deploy/swarm/keepalived/configurar-keepalived.sh
# máquina 2
sudo VIP=<VIP> IFACE=<iface> PRIORIDADE=100 PEERS="<IP_NODE1> <IP_NODE3>" ./deploy/swarm/keepalived/configurar-keepalived.sh
# máquina 3
sudo VIP=<VIP> IFACE=<iface> PRIORIDADE=50  PEERS="<IP_NODE1> <IP_NODE2>" ./deploy/swarm/keepalived/configurar-keepalived.sh
```

O script instala o keepalived (precisa de internet na primeira vez; façam em casa se
puderem) e grava `/etc/keepalived/keepalived.conf`. Exemplo do arquivo gerado:
`deploy/swarm/keepalived/keepalived.conf`.

Como funciona:
- O vIP fica na máquina de maior prioridade **onde o sistema responde** (`curl` na porta 80).
- Se essa máquina cai ou o sistema para de responder nela, outra assume o vIP em ~3–5 s.
- `nopreempt`: quando a máquina volta, ela não toma o vIP de volta. Assim não há uma segunda
  interrupção.
- Unicast (`unicast_peer`): funciona em hotspot/Wi-Fi que bloqueia multicast.

Conferir quem está com o vIP: `ip -br a | grep <VIP>` em cada máquina, ou
`journalctl -u keepalived -f`.

Acessem o sistema e rodem o monitor do professor **sempre pelo vIP**: `http://<VIP>/`.

## Exercício de falha dos nós

Façam este exercício somente depois que os três nós estiverem `Ready`, os serviços estiverem convergidos e a fila quorum estiver criada. Registrem a saída dos health checks e `docker stack services hotel` antes e depois de cada falha.

1. Desliguem ou desconectem node3. Confirmem que os endpoints HTTP continuam respondendo, a fila quorum continua disponível e as APIs aceitam operações. Reativem node3 e esperem Galera, RabbitMQ e todos os serviços voltarem ao estado saudável antes de continuar.
2. Repitam com node2 desligado, deixando apenas node1 e node3. Esperem a recuperação completa.
3. Para demonstrar o limite de dois nós fora, desliguem dois nós em um exercício separado. Confirmem que o manager perde quorum e as escritas no banco e na fila quorum não seguem como se os dados estivessem íntegros. Liguem os nós novamente e aguardem a recuperação dos clusters; não inicializem Galera com bootstrap manual sem verificar qual nó tem o estado mais recente.

Usem testes de leitura/escrita representativos da aplicação, além dos endpoints de saúde: um health check HTTP pode responder mesmo quando a operação de negócio ou o broker está indisponível. Não testem a falha de dois nós com dados que não possam ser recuperados.

**Teste mais importante:** desliguem a máquina que **está com o vIP**. É o pior caso e
mostra o keepalived trocando o endereço de máquina.

**Monitor do professor** (num computador fora do cluster):

```bash
while true; do printf '%s ' "$(date +%T)"
  curl -s -o /dev/null -m 2 -w '%{http_code}\n' http://<VIP>/;
sleep 1; done
```

### Se os serviços ficarem Pending depois de religar uma máquina

Às vezes a máquina volta `Ready` (com os labels certos), mas as tarefas criadas enquanto
ela estava fora ficam presas em `Pending` ("no suitable node") e o Swarm não as reavalia
sozinho. Aconteceu no ensaio com `mariadb-3`, `rabbit-3` e a 3ª réplica de vários serviços.
Vejam quais não estão completos:

```bash
sudo docker service ls
```

e forcem os serviços daquela máquina (troquem `N` pelo número dela: `mariadb-3`/`rabbit-3`
para o nó 3, etc.):

```bash
for s in mariadb-N rabbit-N data-router front-service load-balancer usuarios-service quartos-service reservas-service; do
  sudo docker service update --force --detach hotel_$s
done
```

Em ~90 s tudo converge. Forçar um serviço que já está completo só reinicia as réplicas dele
uma de cada vez, sem derrubar o sistema.

### Se o Galera não voltar depois de desligar as 3 máquinas

Se as três caírem ao mesmo tempo (falta de energia), nenhuma fica marcada para recriar o
cluster e os `mariadb-*` ficam reiniciando. Na máquina com os dados mais recentes
(normalmente a última que estava no ar):

```bash
docker run --rm -v hotel_mariadb1:/var/lib/mysql alpine \
  sed -i 's/safe_to_bootstrap: 0/safe_to_bootstrap: 1/' /var/lib/mysql/grastate.dat
docker service update --force hotel_mariadb-1
```

(troquem `mariadb1`/`mariadb-1` pelo número daquela máquina). Os outros dois entram no
cluster sozinhos em seguida.

## Testar pela LAN ou remotamente

Na LAN, de um computador cliente, abram:

```text
http://<VIP>/
```

(o IP de um nó também funciona, mas para de responder se aquele nó cair; o vIP não.)

Também podem conferir os três health checks:

```bash
curl -i http://<VIP>/api/usuarios/health
curl -i http://<VIP>/api/quartos/health
curl -i http://<VIP>/api/reservas/health
```

Para testar de outra rede, conectem primeiro o cliente e os nós à mesma VPN privada e usem o IP VPN de um dos nós. Mantenham o firewall permitindo as portas de Swarm entre os nós pela VPN; para o usuário final, basta permitir TCP 80 até um nó. Não encaminhem 2377, 7946 ou 4789 diretamente pelo roteador para a Internet.

## Verificação final no manager

```bash
docker node ls
docker stack services hotel
docker stack ps hotel --no-trunc
```

Esperem as réplicas ficarem `Running`. Para investigar uma falha específica:

```bash
docker service ps hotel_usuarios-service --no-trunc
docker service logs hotel_usuarios-service --tail 100
```

## Referências

- [Docker: criar um Swarm](https://docs.docker.com/engine/swarm/swarm-tutorial/create-swarm)
- [Docker: adicionar nós](https://docs.docker.com/engine/swarm/join-nodes/)
- [Docker: portas e routing mesh](https://docs.docker.com/engine/swarm/ingress)
- [Docker Desktop: rede](https://docs.docker.com/desktop/features/networking/)
