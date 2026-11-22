
# 🏨 Sistema de Gerenciamento de Reservas de Hotel

Este projeto é um sistema de **gerenciamento de reservas de hotel** desenvolvido utilizando **Node.js** com arquitetura de **microsserviços**, onde cada serviço é responsável por uma parte específica da aplicação.

## 🎯 Objetivo

O sistema permite realizar:

- Cadastro de usuários
- Cadastro e gerenciamento de quartos
- Criação, listagem, atualização e exclusão de reservas
- Cálculo automático do valor da reserva com base nas datas e no preço do quarto
- Comunicação entre microsserviços de forma assíncrona via **RabbitMQ**
- **Autenticação via JWT**
- **Autorização por 3 perfis (roles): `admin`, `funcionario` e `user`**
- **Pagamento abstraído** (provedor simulado, plugável)
- **Balanceador de carga como serviço independente**

---

## 🏗️ Arquitetura do Projeto

```
Navegador ──► front-service (nginx :8080, SPA Vue + /api/*)
                    │
                    ▼
            load-balancer (nginx, least_conn)  ──►  2 réplicas de cada microsserviço
                                                      ├─ usuarios-service
                                                      ├─ quartos-service
                                                      └─ reservas-service (+ módulo de pagamentos)
```

1. **Front Service** – Vue 3 buildado e servido por nginx (fallback de rotas para `index.html`; `/api/usuarios|quartos|reservas` redirecionam para o balanceador).
2. **Load Balancer** – serviço nginx independente que distribui as chamadas entre as réplicas.
3. **Usuários Service** – Gerenciamento de usuários e perfis.
4. **Quartos Service** – Cadastro e gerenciamento de quartos.
5. **Reservas Service** – Reservas de hospedagem e pagamentos (abstraídos).

### 🔗 Comunicação entre serviços

- **AXIOS** para operações síncronas (ex.: verificar se um usuário existe, buscar informações de um quarto).
- **RabbitMQ** para eventos assíncronos (ex.: atualizar disponibilidade de quartos quando uma reserva é criada ou excluída).

---

## 🧠 Tecnologias Utilizadas

- Node.js / Express
- Sequelize ORM
- MySQL
- RabbitMQ
- Docker e Docker Compose
- Axios
- JWT (autenticação)
- Controle de acesso baseado em **roles** (admin / funcionario / user)
- Frontend: Vue 3 + Bootstrap Icons, servido por nginx
- nginx como balanceador de carga (serviço separado)

---

## 🚀 Como Executar o Projeto

### Pré-requisitos

- Docker
- Docker Compose

### Subindo tudo (front + balanceador + APIs + bancos + RabbitMQ)

```bash
docker compose up --build
```

- Aplicação: http://localhost:8080
- API via balanceador (testes/Postman): http://localhost:8000/usuarios-service/login (também `/quartos-service/`, `/reservas-service/`)
- Acesso inicial: `admin@admin.com` / `admin123` (troque a senha após o primeiro acesso)

### Desenvolvimento do front (sem Docker para o front)

Com o `docker compose` rodando, em `front-service/`:

```bash
npm install
npm run serve   # http://localhost:8080, com proxy /api/* -> http://localhost:8000
```

---

### 🐇 Acesso ao RabbitMQ

- URL: http://localhost:15672  
- Usuário: guest  
- Senha: guest

---

## 🔐 Autenticação e Autorização

- O sistema utiliza **JWT** (`Authorization: Bearer <token>`).
- O cadastro público (`/register`) **sempre cria um usuário comum**. Somente um admin cria funcionários ou outros admins (tela *Usuários*).

| Perfil (`role`) | O que pode fazer |
|---|---|
| `user` | Ver quartos, **fazer suas próprias reservas**, ver e **pagar** suas reservas |
| `funcionario` | **Somente cadastrar reservas** para hóspedes (tela *Nova reserva*) |
| `admin` | Tudo: quartos, reservas (editar/excluir/cobrar) e usuários (incluindo perfis) |

## 💳 Pagamentos (abstraídos)

O `reservas-service` não depende de gateway real: usa a interface `payments/PaymentGateway.js`. O provedor padrão (`PAYMENT_PROVIDER=simulated`) aprova cobranças válidas (Pix, cartão crédito/débito, dinheiro) sem cobrança real. Para integrar um provedor de verdade, crie uma classe que estenda `PaymentGateway` e registre-a em `payments/index.js`. Cada reserva guarda `status_pagamento` (`PENDENTE`/`PAGO`), método, código da transação e data.

## ⚖️ Balanceador de carga

Serviço próprio em `load-balancer/` (nginx, `least_conn`, healthchecks). Cada microsserviço sobe com 2 réplicas (`deploy.replicas` no compose); ajuste conforme necessário.

---

## 📦 Endpoints Principais

### 🔹 Usuários Service

| Método | Endpoint                          | Descrição                      |
|--------|-----------------------------------|--------------------------------|
| POST   | `/cadastrar`                      | Cadastrar usuário              |
| POST   | `/login`                          | Realizar login do usuário      |
| PUT    | `/atualizar/:usuario_id`          | Atualizar dados do usuário     |
| DELETE | `/deletar/:usuario_id`            | Deletar usuário (admin only)   |
| GET    | `/listar`                         | Listar usuários (admin/funcionário) |
| GET    | `/buscar/:usuario_id`             | Buscar usuário (o próprio, admin ou funcionário) |

---

### 🔹 Quartos Service

| Método | Endpoint             | Descrição                          |
|--------|----------------------|-------------------------------------|
| GET    | `/listar`            | Listar todos os quartos             |
| GET    | `/buscar/:id`        | Buscar quarto por ID                |
| POST   | `/cadastrar`         | Cadastrar quarto (admin only)       |
| PUT    | `/atualizar/:id`     | Atualizar dados do quarto (admin)   |
| DELETE | `/deletar/:id`       | Excluir quarto (admin only)         |

---

### 🔹 Reservas Service

| Método | Endpoint                           | Descrição                                  |
|--------|------------------------------------|--------------------------------------------|
| GET    | `/listar`                          | Listar todas as reservas (admin)           |
| GET    | `/buscarreserva/:id_reserva`       | Buscar reserva (admin ou dono)             |
| GET    | `/reservasusuario/:usuario_id`     | Reservas de um usuário (admin ou o próprio) |
| POST   | `/cadastrar`                       | Criar reserva (user: para si; funcionário/admin: para um hóspede) |
| PUT    | `/atualizar/:id_reserva`           | Atualizar reserva (admin)                  |
| DELETE | `/deletar/:id_reserva`             | Excluir reserva (admin)                    |
| GET    | `/pagamento/metodos`               | Provedor e métodos de pagamento aceitos    |
| POST   | `/pagar/:id_reserva`               | Pagar reserva pendente (admin ou dono)     |

---

## 👤 Autoras

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/gabriellamarinho">
        <img src="https://avatars.githubusercontent.com/u/186753301?v=4" width="100px;" alt="Marilia"/>
        <br>
        <b>Marilia Gabriella</b>
      </a>
    </td>
     <td align="center">
      <a href="https://github.com/Rebecavitoria45">
        <img src="https://avatars.githubusercontent.com/u/117654851?v=4" width="100px;" alt="Rebeca"/>
        <br>
        <b>Rebeca Vitória</b>
      </a>
    </td>
</table>


