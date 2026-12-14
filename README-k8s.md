# Implantação em Kubernetes (k3s) com alta disponibilidade

Este guia mostra como subir o sistema de reservas num cluster **k3s com 3 servers**
que continua no ar quando uma das máquinas cai. Tudo o que é preciso está no repositório:

| Caminho | O que é |
|---|---|
| `k3s/instalar-k3s.sh` | Instala o k3s em modo HA (etcd embutido) em cada máquina |
| `k3s/kube-vip.yaml` | kube-vip: endereços virtuais (vIP) do control plane e do sistema |
| `k3s/servir-imagens.sh` | Prepara e serve na rede local os pacotes de imagens (sem internet no dia) |
| `k3s/distribuir-imagens.sh` | Alternativa: builda as imagens e importa nos 3 nós por SSH |
| `helm/hotel/` | Chart Helm com o sistema completo |

> Os manifestos antigos `01-…`, `02-…` e `03-….yaml` foram a primeira tentativa (1 réplica de
> banco, sem vIP) e **não atendem** aos requisitos. Use o chart `helm/hotel`.

---

## Arquitetura

```
                    http://<VIP_SISTEMA>/        (kube-vip: o endereço fica num nó;
                            │                     se ele cai, outro assume em ~5 s)
          ┌─────────────────┼─────────────────┐
          ▼                 ▼                 ▼
   ┌─── nó 1 ────┐   ┌─── nó 2 ────┐   ┌─── nó 3 ────┐
   │ front       │   │ front       │   │ front       │   nginx + Vue
   │ balanceador │   │ balanceador │   │ balanceador │   nginx
   │ usuarios    │   │ usuarios    │   │ usuarios    │   Node.js
   │ quartos     │   │ quartos     │   │ quartos     │   Node.js
   │ reservas    │   │ reservas    │   │ reservas    │   Node.js
   │ rabbitmq ◄──┼───┼─► rabbitmq ◄┼───┼─► rabbitmq  │   cluster, fila quorum
   │ mariadb  ◄──┼───┼─► mariadb  ◄┼───┼─► mariadb   │   Galera (síncrono)
   │ k3s server  │   │ k3s server  │   │ k3s server  │   control plane + etcd
   └─────────────┘   └─────────────┘   └─────────────┘
```

São 7 componentes, cada um com **3 réplicas, uma por nó**. Dentro de cada nó, os componentes
falam só com as réplicas do **mesmo nó** (`internalTrafficPolicy: Local`). Cada nó é uma
"pilha" completa: quando uma máquina cai, a pilha dela some inteira, e as outras duas seguem
atendendo sem esperar conexões presas num nó morto. Só o banco e o RabbitMQ conversam entre
os nós, para replicar os dados.

---

## Como cada requisito foi atendido

### Cluster: 3 servers k3s
- `k3s/instalar-k3s.sh` instala o **k3s server** nas 3 máquinas, com **etcd embutido**
  (`cluster-init` na primeira, `server:` nas outras). Todos os nós são control plane, etcd
  e worker ao mesmo tempo (os servers do k3s também rodam Pods).
- O etcd com 3 membros tolera a perda de 1 (quorum 2/3).
- `node-monitor-grace-period=20s`: o Kubernetes marca o nó que caiu como `NotReady` em ~20 s
  (o padrão é 40–50 s).

### Endereço único (vIP)
- **kube-vip** (DaemonSet nos 3 nós, modo ARP) anuncia dois endereços virtuais:
  - `VIP_CP` → API do Kubernetes (kubectl), definido no `instalar-k3s.sh`;
  - `vip.address` → **o sistema**, atribuído ao Service `front-service` (`type: LoadBalancer`).
- Os nós fazem eleição de líder (Lease de 5 s). Se o nó que tem o vIP cai, outro assume o
  endereço e manda um ARP gratuito. Nos testes, o vIP mudou de nó em **~5 s**.
- `externalTrafficPolicy: Local` + `svc_election`: só um nó com front pronto pode ter o vIP,
  e ele atende com o próprio front, sem repassar a requisição para outro nó.

### 3 réplicas de cada componente, uma por nó, garantida pela configuração
- Todo Deployment/StatefulSet usa `replicas: 3` e **anti-afinidade obrigatória** por
  hostname (`requiredDuringSchedulingIgnoredDuringExecution`, `topologyKey:
  kubernetes.io/hostname`). Veja `hotel.umPorNo` em `helm/hotel/templates/_helpers.tpl`.
- Com 3 nós, o scheduler **não tem como** colocar duas réplicas no mesmo nó: uma réplica a
  mais fica `Pending`. Isso não é só uma preferência.
- Rolling update com `maxSurge: 0` (senão o Pod novo nunca seria agendado).
- Também há PodDisruptionBudget (`maxUnavailable: 1`) para manutenções.

### Banco de dados replicado
- **MariaDB Galera** (`helm/hotel/templates/mariadb.yaml`): 3 nós, replicação **síncrona e
  multi-primário**. Uma gravação só é confirmada depois de certificada pelo grupo, então as 3
  réplicas têm os **mesmos dados**.
- Com 1 nó fora, os 2 restantes são maioria (quorum 2/3) e **continuam aceitando gravações**.
- Cada réplica tem o seu volume (`local-path`) no próprio nó. Os dados gravados antes da falha
  já estão nas outras 2 réplicas.
- Quando o nó volta, o MariaDB dele recebe o que perdeu (IST/SST via `mariabackup`) e entra
  de novo no grupo sozinho. O script `iniciar-galera.sh` (no ConfigMap) decide se o Pod
  entra num cluster existente ou cria o cluster:
  - algum nó no ar → entra nele;
  - volume vazio → o `mariadb-0` cria o cluster, os outros esperam;
  - todos caíram juntos (falta de luz) → `pc.recovery` remonta o grupo sozinho;
  - desligamento ordenado → sobe primeiro o nó que saiu por último (`safe_to_bootstrap: 1`).
- Os 3 bancos do sistema (`usuarios_db`, `quartos_db`, `reservas_db`) ficam no mesmo cluster.

### Mensageria
- **RabbitMQ** em cluster de 3 nós com fila **quorum** (replicada via Raft), declarada pelos
  serviços com `RABBITMQ_QUEUE_TYPE=quorum`. `pause_minority`: o lado com 2 nós segue
  funcionando.
- O `reservas-service` e o `quartos-service` foram ajustados para **reconectar sozinhos**
  quando a conexão com o RabbitMQ cai.

### Outros detalhes de HA
- **CoreDNS com 3 réplicas** (uma por nó). O k3s instala só 1, e se o nó dela caísse o DNS do
  cluster parava.
- Sem `traefik` nem `servicelb` do k3s: o tráfego externo entra pelo kube-vip.

---

## Passo a passo

### 0. Rede e máquinas
- 3 máquinas físicas (ou VMs em máquinas físicas diferentes) na **mesma rede local**.
  Se usar VM, deixe a interface em **modo Bridge**.
- Anote: IPs das 3 máquinas, nome da interface de rede (`ip -br a`) e **2 IPs livres** na
  mesma rede, um para o `VIP_CP` (API) e outro para o `VIP_SISTEMA`. Escolha IPs fora da
  faixa de DHCP do roteador. Num hotspot de celular, pegue números altos (ex.: `.240` e `.241`).
- Prefira um roteador próprio. O vIP funciona por ARP e alguns Wi-Fi com "isolamento de
  clientes" bloqueiam isso.

### 1. Antes (em casa, com internet)
Na máquina 1, que no nosso caso é o servidor Fedora, monte os pacotes de imagens: as 5 do
sistema, MariaDB, RabbitMQ, kube-vip e as imagens internas do k3s:

```bash
./k3s/servir-imagens.sh preparar      # grava em /srv/hotel-airgap
```

Em **cada máquina**, deixe o binário do k3s instalado sem iniciar:

```bash
curl -sfL https://get.k3s.io | INSTALL_K3S_SKIP_ENABLE=true INSTALL_K3S_SKIP_START=true \
  INSTALL_K3S_VERSION=v1.37.3+k3s1 sh -
```

### 2. Instalar o k3s (na hora, as 3 na mesma rede)
Na máquina 1, sirva os pacotes de imagens para as outras pela rede local (deixe rodando):

```bash
sudo ./k3s/servir-imagens.sh servir
```

Gere um token (o mesmo nas 3):

```bash
TOKEN=$(openssl rand -hex 16)
```

Na **máquina 1**, que já tem as imagens em `/srv/hotel-airgap`:

```bash
sudo mkdir -p /var/lib/rancher/k3s/agent/images && sudo cp /srv/hotel-airgap/* /var/lib/rancher/k3s/agent/images/
sudo MODO=primeiro TOKEN=$TOKEN VIP_CP=<VIP_CP> IFACE=<iface> ./k3s/instalar-k3s.sh
```

Espere o vIP do control plane responder (`ping <VIP_CP>`). Depois, nas **máquinas 2 e 3**
(cada uma com a **sua** interface: `ip -br a`):

```bash
sudo MODO=juntar TOKEN=$TOKEN VIP_CP=<VIP_CP> IFACE=<iface> SERVER=<VIP_CP> \
  IMAGENS_URL=http://<ip-da-maquina-1>:8000 ./k3s/instalar-k3s.sh
```

O `IMAGENS_URL` faz o nó baixar as imagens pela rede local, sem depender da internet.
Cada máquina pode ter um nome de interface diferente (ex.: `wlp1s0` no servidor,
`enp0s3` nas VMs). O kube-vip detecta a interface de cada nó sozinho.

Coloque o CoreDNS em 3 réplicas (uma vez, em qualquer nó):

```bash
sudo k3s kubectl -n kube-system scale deploy coredns --replicas=3
```

Para usar o kubectl de outra máquina, copie `/etc/rancher/k3s/k3s.yaml` e troque
`127.0.0.1` pelo `VIP_CP`.

```bash
kubectl get nodes        # 3 nós Ready, roles control-plane,etcd
```

### 3. Imagens (alternativas)
Com o `IMAGENS_URL` do passo 2, as imagens já estão nos nós. Outras opções:

**Opção A, por SSH:** builda e importa nos 3 nós.

```bash
./k3s/distribuir-imagens.sh usuario@<ip1> usuario@<ip2> usuario@<ip3>
```

**Opção B, com registry** (ex.: GitHub Container Registry, público):

```bash
for s in usuarios-service quartos-service reservas-service load-balancer front-service; do
  docker build -t ghcr.io/<usuario>/hotel/$s:1.0 $s && docker push ghcr.io/<usuario>/hotel/$s:1.0
done
```

e instale o chart com `--set imagens.registry=ghcr.io/<usuario>/hotel`.

### 4. Instalar o sistema
Crie um arquivo com as senhas (fora do Git) e instale:

```bash
cat > segredos.yaml <<EOF
segredos:
  jwt: $(openssl rand -hex 32)
  mariadbRootPassword: $(openssl rand -hex 16)
  mariadbPassword: $(openssl rand -hex 16)
  rabbitmqPassword: $(openssl rand -hex 16)
  rabbitmqErlangCookie: $(openssl rand -hex 24)
EOF

helm upgrade --install hotel ./helm/hotel -n hotel --create-namespace \
  -f segredos.yaml --set vip.address=<VIP_SISTEMA>
```

Use senhas só com letras e números, porque elas entram na URL do RabbitMQ.

Acompanhe até todos os Pods ficarem `1/1 Running` (numa máquina lenta, a primeira subida
leva alguns minutos):

```bash
kubectl -n hotel get pods -o wide
```

Acesse `http://<VIP_SISTEMA>/`. Login inicial: `admin@admin.com` / `admin123`.

### 5. Conferências rápidas

```bash
# Galera: 3 nós, Primary
kubectl -n hotel exec mariadb-0 -- sh -c 'mariadb -uroot -p"$MARIADB_ROOT_PASSWORD" -e "SHOW STATUS LIKE \"wsrep_cluster_s%\""'
# RabbitMQ: 3 nós
kubectl -n hotel exec rabbitmq-0 -- rabbitmqctl cluster_status
# Qual nó tem o vIP agora
kubectl get lease -A | grep -E 'plndr-cp-lock|kubevip-front-service'   # coluna HOLDER
```

---

## Teste de falha (roteiro da apresentação)

1. `kubectl get nodes` (3 nós `Ready`) e `kubectl -n hotel get pods -o wide` (1 Pod de cada componente por nó).
2. Gravar um dado pelo sistema (ex.: cadastrar um usuário ou um quarto).
3. Deixar o monitor rodando numa máquina **fora do cluster**:
   ```bash
   while true; do printf '%s ' "$(date +%T)"
     curl -s -o /dev/null -m 2 -w '%{http_code}\n' http://<VIP_SISTEMA>/;
   sleep 1; done
   ```
4. O professor desliga uma máquina ou tira o cabo dela.
5. O monitor volta a mostrar `200` (veja os resultados abaixo).
6. Fazer login com o usuário do passo 2 (o dado continua lá) e gravar um dado novo.
7. Bônus: religar a máquina. O nó volta a `Ready`, os Pods dele sobem sozinhos e o
   MariaDB dele recebe os dados gravados durante a falha.

### Resultado do ensaio (3 VMs, desligamento forçado do nó que tinha o vIP)

| Etapa | Resultado |
|---|---|
| Queda do nó com o vIP (`virsh destroy`, equivale a tirar da tomada) | vIP assumido por outro nó |
| Tempo sem resposta no monitor | **5 s** (5 × `000`, depois só `200`) |
| Dado gravado antes da falha | presente (login do usuário funcionou) |
| Gravação com o nó desligado | aceita (usuário e quarto novos cadastrados) |
| Religar o nó | `Ready` em ~85 s; os 7 Pods dele de volta em ~4 min, sem intervenção |
| Banco depois de religar | o MariaDB do nó voltou ao grupo (`wsrep_cluster_size` = 3) com o usuário gravado durante a falha |
| Monitor no teste todo (172 requisições) | 167 × `200`, 5 × `000`, nenhuma falha ao religar |

---

## Observações
- **Recuperação depois de desligar tudo**: o MariaDB Galera se remonta sozinho na maioria dos
  casos (veja "Banco de dados replicado"). Se o `mariadb-*` ficar preso em "aguardando outro
  nó", o Pod de menor número força o bootstrap depois de ~2 min. Antes da apresentação, ligue
  as 3 máquinas e confira se todos os Pods estão `1/1`.
- **Desempenho**: o primeiro start (download das imagens do MariaDB e do RabbitMQ) é pesado.
  Faça a instalação com antecedência, de preferência com internet boa.
- **Recursos**: cada máquina precisa de pelo menos ~2 GB de RAM livres para o k3s + sistema.
