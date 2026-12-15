#!/usr/bin/env bash
# Teste de ponta a ponta do sistema pelo vIP (ou IP de qualquer nó):
# login do admin, cadastro de quarto, reserva e confirmação de que o evento
# passou pelo RabbitMQ (o quarto fica indisponível).
#
# Uso: ./deploy/swarm/scripts/testar-sistema.sh <VIP>
set -uo pipefail
HOST="${1:?uso: $0 <VIP ou IP de um nó>}"
BASE="http://$HOST/api"
QUARTO="${QUARTO:-$((RANDOM % 9000 + 1000))}"
ok=0; falhas=0
passo() { if [ "$1" = 0 ]; then echo "  OK   $2"; ok=$((ok+1)); else echo "  FALHA $2"; falhas=$((falhas+1)); fi; }
json() { python3 -c "import sys,json; d=json.load(sys.stdin); print($1)" 2>/dev/null; }

echo "Testando http://$HOST/ (quarto $QUARTO)"
for s in usuarios quartos reservas; do
  [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$BASE/$s/health")" = 200 ]; passo $? "health $s"
done
[ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://$HOST/")" = 200 ]; passo $? "front (página inicial)"

TOKEN=$(curl -s -m 10 -H 'Content-Type: application/json' \
  -d '{"email":"admin@admin.com","senha":"admin123"}' "$BASE/usuarios/login" | json 'd.get("token","")')
[ -n "$TOKEN" ]; passo $? "login do admin"
AUTH="Authorization: Bearer $TOKEN"
ADMIN_ID=$(curl -s -m 10 -H "$AUTH" "$BASE/usuarios/listar" | json '[u["id"] for u in (d if isinstance(d,list) else d.get("usuarios",[])) if u.get("email")=="admin@admin.com"][0]')

code=$(curl -s -o /dev/null -m 10 -w '%{http_code}' -H "$AUTH" -H 'Content-Type: application/json' \
  -d "{\"numero_quarto\":$QUARTO,\"tipo\":\"standard\",\"capacidade\":2,\"preco\":150,\"disponivel\":true}" \
  "$BASE/quartos/cadastrar")
[ "$code" = 201 ] || [ "$code" = 200 ]; passo $? "cadastro do quarto $QUARTO (HTTP $code)"

code=$(curl -s -o /dev/null -m 30 -w '%{http_code}' -H "$AUTH" -H 'Content-Type: application/json' \
  -d "{\"usuario_id\":${ADMIN_ID:-1},\"numero_quarto\":$QUARTO,\"check_in\":\"2027-01-10\",\"check_out\":\"2027-01-12\",\"numero_pessoas\":2,\"metodo_pagamento\":\"pix\"}" \
  "$BASE/reservas/cadastrar")
[ "$code" = 201 ] || [ "$code" = 200 ]; passo $? "reserva do quarto $QUARTO (HTTP $code)"

disp=""
# Durante uma falha o evento pode levar até ~1 min (o consumidor que estava
# no nó morto precisa ser detectado para a mensagem voltar para a fila).
for _ in $(seq 1 ${ESPERA_EVENTO:-90}); do
  disp=$(curl -s -m 5 -H "$AUTH" "$BASE/quartos/buscar/$QUARTO" | json 'str((d.get("quarto",d)).get("disponivel"))')
  [ "$disp" = False ] || [ "$disp" = 0 ] && break; sleep 1
done
[ "$disp" = False ] || [ "$disp" = 0 ]; passo $? "evento do RabbitMQ: quarto ficou indisponível ($disp)"

echo "Resultado: $ok OK, $falhas falha(s)"
[ "$falhas" = 0 ]
