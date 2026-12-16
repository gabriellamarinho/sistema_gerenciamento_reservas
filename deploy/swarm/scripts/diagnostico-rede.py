#!/usr/bin/env python3
"""Diagnostico de rede para o cluster Swarm do hotel.

Roda dentro de VMs Linux em modo bridge (so precisa de python3, sem
bibliotecas extras) e responde, antes do dia da apresentacao:
  - a VM pegou IP? tem internet / Docker Hub?
  - as VMs se enxergam sem pacotes duplicados?
  - as portas do Swarm passam (2377/tcp, 7946/tcp+udp, 4789/udp, 80/tcp)?
  - o VRRP do keepalived (protocolo IP 112) passa?
  - um IP extra (o vIP) funciona e consegue mudar de maquina?

Uso (como root):
  maquina A:  python3 diagnostico-rede.py servir [--vip IP]
  maquina B:  python3 diagnostico-rede.py testar IP_DA_A [IP_DA_C ...] [--vip IP]
  qualquer:   python3 diagnostico-rede.py info
              python3 diagnostico-rede.py ips-livres      (varre a sub-rede por ARP)
              python3 diagnostico-rede.py vigiar-vip IP   (mostra 1x/s quem responde no vIP)
"""
import argparse
import ipaddress
import os
import re
import socket
import struct
import subprocess
import sys
import threading
import time
import urllib.request
import urllib.error
import ssl

TCP_PORTAS = [2377, 7946, 80]
UDP_PORTAS = [7946, 4789]
PROTO_VRRP = 112

VERDE, VERMELHO, AMARELO, NEGRITO, FIM = "\033[32m", "\033[31m", "\033[33m", "\033[1m", "\033[0m"
if not sys.stdout.isatty():
    VERDE = VERMELHO = AMARELO = NEGRITO = FIM = ""

resultados = []  # (ok: bool|None, texto)


def ok(texto):
    resultados.append((True, texto))
    print(f"  {VERDE}[ OK ]{FIM} {texto}", flush=True)


def falha(texto):
    resultados.append((False, texto))
    print(f"  {VERMELHO}[FALHA]{FIM} {texto}", flush=True)


def aviso(texto):
    resultados.append((None, texto))
    print(f"  {AMARELO}[AVISO]{FIM} {texto}", flush=True)


def titulo(texto):
    print(f"\n{NEGRITO}== {texto} =={FIM}", flush=True)


def rodar(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=60).stdout
    except Exception:
        return ""


# ---------------------------------------------------------------- interface

def interface_padrao():
    try:
        with open("/proc/net/route") as f:
            for linha in f.readlines()[1:]:
                campos = linha.split()
                if campos[1] == "00000000":
                    return campos[0]
    except OSError:
        pass
    return None


def gateway_padrao():
    try:
        with open("/proc/net/route") as f:
            for linha in f.readlines()[1:]:
                campos = linha.split()
                if campos[1] == "00000000":
                    return socket.inet_ntoa(struct.pack("<L", int(campos[2], 16)))
    except OSError:
        pass
    return None


def rede_da_interface(iface):
    saida = rodar(["ip", "-o", "-4", "addr", "show", "dev", iface])
    m = re.search(r"inet (\d+\.\d+\.\d+\.\d+/\d+)", saida)
    return ipaddress.ip_interface(m.group(1)) if m else None


def mac_da_interface(iface):
    with open(f"/sys/class/net/{iface}/address") as f:
        return f.read().strip()


def mtu_da_interface(iface):
    try:
        with open(f"/sys/class/net/{iface}/mtu") as f:
            return int(f.read())
    except OSError:
        return None


def contexto():
    iface = interface_padrao()
    if not iface:
        print("Sem rota padrao: a VM nao pegou IP. Confira o modo Bridge e rode 'udhcpc -i eth0' ou 'dhclient'.")
        sys.exit(1)
    return iface, rede_da_interface(iface)


# ---------------------------------------------------------------- ARP cru

def mac_bytes(mac):
    return bytes(int(x, 16) for x in mac.split(":"))


def mac_texto(b):
    return ":".join(f"{x:02x}" for x in b)


def quadro_arp(mac_origem, ip_origem, ip_alvo, oper=1, mac_destino=b"\xff" * 6):
    eth = mac_destino + mac_origem + struct.pack("!H", 0x0806)
    arp = struct.pack("!HHBBH", 1, 0x0800, 6, 4, oper)
    alvo_mac = b"\x00" * 6 if oper == 1 else mac_destino
    arp += mac_origem + socket.inet_aton(ip_origem) + alvo_mac + socket.inet_aton(ip_alvo)
    return eth + arp


def socket_arp(iface):
    s = socket.socket(socket.AF_PACKET, socket.SOCK_RAW, socket.htons(0x0806))
    s.bind((iface, 0))
    return s


def ler_respostas_arp(s, duracao):
    """Devolve lista de (ip_remetente, mac_remetente, ip_alvo) de ARP replies."""
    vistos = []
    fim = time.time() + duracao
    while True:
        restante = fim - time.time()
        if restante <= 0:
            break
        s.settimeout(restante)
        try:
            pacote = s.recv(2048)
        except socket.timeout:
            break
        if len(pacote) < 42:
            continue
        oper = struct.unpack("!H", pacote[20:22])[0]
        if oper != 2:
            continue
        sha = mac_texto(pacote[22:28])
        spa = socket.inet_ntoa(pacote[28:32])
        tpa = socket.inet_ntoa(pacote[38:42])
        vistos.append((spa, sha, tpa))
    return vistos


def arp_gratuito(iface, ip, vezes=3):
    s = socket_arp(iface)
    mac = mac_bytes(mac_da_interface(iface))
    for _ in range(vezes):
        s.send(quadro_arp(mac, ip, ip, oper=1))
        s.send(quadro_arp(mac, ip, ip, oper=2, mac_destino=b"\xff" * 6))
        time.sleep(0.2)
    s.close()


def ip_em_uso(iface, ip, tentativas=3):
    """Sonda ARP de deteccao de duplicidade (remetente 0.0.0.0). Devolve MACs que responderam."""
    s = socket_arp(iface)
    mac = mac_bytes(mac_da_interface(iface))
    macs = set()
    for _ in range(tentativas):
        s.send(quadro_arp(mac, "0.0.0.0", ip))
        for spa, sha, _tpa in ler_respostas_arp(s, 0.4):
            if spa == ip:
                macs.add(sha)
    s.close()
    return macs


def varrer_subrede(iface, rede):
    hosts = list(rede.network.hosts())
    if len(hosts) > 1024:
        print(f"Sub-rede {rede.network} grande demais; varrendo so os 1024 enderecos em volta do seu IP.")
        meu = int(rede.ip)
        hosts = [ipaddress.ip_address(x) for x in range(meu - 512, meu + 512) if ipaddress.ip_address(x) in rede.network]
    s = socket_arp(iface)
    mac = mac_bytes(mac_da_interface(iface))
    meu_ip = str(rede.ip)
    respostas = {}
    for rodada in range(2):
        for h in hosts:
            s.send(quadro_arp(mac, meu_ip, str(h)))
            time.sleep(0.002)
        for spa, sha, tpa in ler_respostas_arp(s, 2.0):
            if tpa == meu_ip:
                respostas.setdefault(spa, set()).add(sha)
    s.close()
    return hosts, respostas


# ---------------------------------------------------------------- servidor

def servir_tcp(porta, nome):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        s.bind(("0.0.0.0", porta))
    except OSError as e:
        print(f"  nao consegui escutar tcp/{porta}: {e}")
        return
    s.listen(50)
    while True:
        c, _ = s.accept()
        try:
            c.settimeout(1)
            try:
                c.recv(1024)
            except socket.timeout:
                pass
            corpo = f"OK {nome} tcp/{porta}\n".encode()
            c.sendall(b"HTTP/1.0 200 OK\r\nContent-Length: " + str(len(corpo)).encode() + b"\r\n\r\n" + corpo)
        except OSError:
            pass
        finally:
            c.close()


def servir_udp(porta, nome):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.bind(("0.0.0.0", porta))
    except OSError as e:
        print(f"  nao consegui escutar udp/{porta}: {e}")
        return
    while True:
        dados, origem = s.recvfrom(65535)
        s.sendto(f"OK {nome} udp/{porta} {len(dados)}".encode(), origem)


def servir_vrrp(nome):
    s = socket.socket(socket.AF_INET, socket.SOCK_RAW, PROTO_VRRP)
    while True:
        dados, origem = s.recvfrom(65535)
        ihl = (dados[0] & 0x0F) * 4
        carga = dados[ihl:]
        if carga.startswith(b"PING112 "):
            s.sendto(b"PONG112 " + carga[8:] + b" " + nome.encode(), (origem[0], 0))


def cmd_servir(args):
    iface, rede = contexto()
    nome = socket.gethostname()
    print(f"Servindo em {iface} {rede} como '{nome}'. Deixe rodando e teste da outra maquina. Ctrl+C para sair.")
    for p in TCP_PORTAS:
        threading.Thread(target=servir_tcp, args=(p, nome), daemon=True).start()
    for p in UDP_PORTAS:
        threading.Thread(target=servir_udp, args=(p, nome), daemon=True).start()
    threading.Thread(target=servir_vrrp, args=(nome,), daemon=True).start()
    vip_adicionado = False
    if args.vip:
        macs = ip_em_uso(iface, args.vip)
        if macs:
            print(f"{VERMELHO}O vIP {args.vip} ja responde em {', '.join(macs)}: esta em uso, escolha outro.{FIM}")
        else:
            rodar(["ip", "addr", "add", f"{args.vip}/{rede.network.prefixlen}", "dev", iface])
            vip_adicionado = True
            arp_gratuito(iface, args.vip)
            print(f"vIP {args.vip} adicionado em {iface} (ARP gratuito enviado).")
    try:
        while True:
            time.sleep(5)
            if vip_adicionado:
                arp_gratuito(iface, args.vip, vezes=1)
    except KeyboardInterrupt:
        pass
    finally:
        if vip_adicionado:
            rodar(["ip", "addr", "del", f"{args.vip}/{rede.network.prefixlen}", "dev", iface])
            print(f"\nvIP {args.vip} removido.")


# ---------------------------------------------------------------- testes

def testar_info(iface, rede):
    titulo("Esta maquina")
    gw = gateway_padrao()
    mtu = mtu_da_interface(iface)
    print(f"  interface {iface}  ip {rede}  mac {mac_da_interface(iface)}  gateway {gw}  mtu {mtu}")
    if mtu and mtu < 1500:
        aviso(f"MTU {mtu} < 1500: o overlay do Swarm (VXLAN, +50 bytes) pode precisar de MTU menor")
    if rede and rede.ip.is_link_local:
        falha("IP 169.254.x.x: o DHCP nao respondeu (bridge bloqueado?)")

    try:
        socket.getaddrinfo("registry-1.docker.io", 443)
        ok("DNS resolve registry-1.docker.io")
    except OSError as e:
        falha(f"DNS nao resolve: {e}")
        return
    for url, esperado in [("https://registry-1.docker.io/v2/", 401), ("https://github.com", 200)]:
        try:
            urllib.request.urlopen(url, timeout=8, context=ssl.create_default_context())
            codigo = 200
        except urllib.error.HTTPError as e:
            codigo = e.code
        except Exception as e:
            falha(f"{url}: {e}")
            continue
        if codigo == esperado:
            ok(f"internet: {url} respondeu {codigo}")
        else:
            aviso(f"{url} respondeu {codigo} (esperado {esperado}; proxy do campus?)")


def testar_ping(ip):
    saida = rodar(["ping", "-c", "20", "-i", "0.2", "-W", "1", ip])
    dups = saida.count("DUP!")
    m = re.search(r"(\d+(?:\.\d+)?)% packet loss", saida)
    perda = float(m.group(1)) if m else 100.0
    m = re.search(r"= [\d.]+/([\d.]+)/([\d.]+)", saida)
    media, maximo = (float(m.group(1)), float(m.group(2))) if m else (None, None)
    rtt = f" rtt medio {media:.1f} ms, max {maximo:.1f} ms" if media is not None else ""
    if perda == 100.0:
        falha(f"ping {ip}: sem resposta")
        return
    texto = f"ping {ip}: perda {perda:.0f}%, duplicados {dups},{rtt}"
    if dups:
        falha(texto + "  <- DUPLICADOS: VM em bridge no adaptador errado ou host com 2 placas na mesma rede")
    elif perda > 0 or (maximo and maximo > 50):
        aviso(texto + "  <- rede instavel")
    else:
        ok(texto)


def testar_tcp(ip, porta):
    try:
        with socket.create_connection((ip, porta), timeout=3) as s:
            s.settimeout(3)
            s.sendall(b"GET / HTTP/1.0\r\n\r\n")
            dados = s.recv(1024).decode(errors="replace")
            dono = re.search(r"OK (\S+)", dados)
            ok(f"tcp/{porta} -> {ip}" + (f" ({dono.group(1)})" if dono else ""))
    except socket.timeout:
        falha(f"tcp/{porta} -> {ip}: tempo esgotado (firewall descartando?)")
    except ConnectionRefusedError:
        falha(f"tcp/{porta} -> {ip}: recusado (o 'servir' esta rodando la? algo usando a porta?)")
    except OSError as e:
        falha(f"tcp/{porta} -> {ip}: {e}")


def testar_udp(ip, porta, tamanho):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.settimeout(1.5)
    try:
        for _ in range(3):
            s.sendto(b"x" * tamanho, (ip, porta))
            try:
                dados, _ = s.recvfrom(2048)
                if dados.startswith(b"OK"):
                    ok(f"udp/{porta} -> {ip} com {tamanho} bytes")
                    return
            except socket.timeout:
                continue
        dica = " (pacote grande: problema de MTU/fragmentacao)" if tamanho > 1000 else ""
        falha(f"udp/{porta} -> {ip} com {tamanho} bytes: sem resposta{dica}")
    finally:
        s.close()


def testar_vrrp(ip):
    s = socket.socket(socket.AF_INET, socket.SOCK_RAW, PROTO_VRRP)
    s.settimeout(1.5)
    marca = str(os.getpid()).encode()
    try:
        for _ in range(3):
            s.sendto(b"PING112 " + marca, (ip, 0))
            fim = time.time() + 1.5
            while time.time() < fim:
                try:
                    dados, origem = s.recvfrom(65535)
                except socket.timeout:
                    break
                ihl = (dados[0] & 0x0F) * 4
                if origem[0] == ip and dados[ihl:].startswith(b"PONG112 " + marca):
                    ok(f"VRRP (protocolo IP 112) -> {ip}: keepalived unicast vai funcionar")
                    return
        falha(f"VRRP (protocolo IP 112) -> {ip}: bloqueado; keepalived nao vai trocar o vIP")
    finally:
        s.close()


def cmd_testar(args):
    iface, rede = contexto()
    testar_info(iface, rede)
    for ip in args.alvos:
        titulo(f"Ate {ip}")
        testar_ping(ip)
        for p in TCP_PORTAS:
            testar_tcp(ip, p)
        for p in UDP_PORTAS:
            testar_udp(ip, p, 64)
        testar_udp(ip, 4789, 1400)
        testar_vrrp(ip)
    if args.vip:
        titulo(f"vIP {args.vip}")
        if ipaddress.ip_address(args.vip) not in rede.network:
            falha(f"{args.vip} nao esta na sub-rede {rede.network}")
        else:
            macs = ip_em_uso(iface, args.vip)
            if not macs:
                falha(f"ninguem responde no vIP {args.vip} (rode 'servir --vip {args.vip}' em outra maquina)")
            elif len(macs) > 1:
                falha(f"vIP {args.vip} responde em {len(macs)} MACs ao mesmo tempo: {', '.join(sorted(macs))}")
            else:
                ok(f"vIP {args.vip} responde por ARP em {next(iter(macs))}")
                testar_tcp(args.vip, 80)
    resumo()


def resumo():
    falhas = [t for r, t in resultados if r is False]
    avisos = [t for r, t in resultados if r is None]
    titulo("Resumo")
    if not falhas:
        print(f"  {VERDE}Tudo passou{FIM}" + (f" ({len(avisos)} aviso(s))" if avisos else "") + ". A rede serve para o Swarm.")
    else:
        print(f"  {VERMELHO}{len(falhas)} falha(s):{FIM}")
        for t in falhas:
            print(f"   - {t}")
    print("  Tire uma foto desta tela e mande no grupo.")


def cmd_info(_args):
    iface, rede = contexto()
    testar_info(iface, rede)
    resumo()


def cmd_ips_livres(_args):
    iface, rede = contexto()
    print(f"Varrendo {rede.network} por ARP a partir de {iface}...")
    hosts, respostas = varrer_subrede(iface, rede)
    usados = set(respostas) | {str(rede.ip)}
    print(f"{len(usados)} de {len(hosts)} enderecos responderam.")
    for ip, macs in sorted(respostas.items(), key=lambda x: ipaddress.ip_address(x[0])):
        if len(macs) > 1:
            print(f"  {AMARELO}{ip} responde em {len(macs)} MACs: conflito de IP na rede{FIM}")
    livres = [str(h) for h in reversed(hosts) if str(h) not in usados]
    print("Candidatos a vIP (do fim da faixa, que costuma ficar fora do DHCP):")
    print("  " + "  ".join(livres[:10]))
    print("Confirme com 'servir --vip <ip>' numa maquina e 'testar ... --vip <ip>' na outra.")


def cmd_vigiar_vip(args):
    print(f"Consultando http://{args.vip}/ 1x por segundo (Ctrl+C para sair). Derrube o 'servir' da maquina dona e veja trocar.")
    anterior = None
    while True:
        try:
            with socket.create_connection((args.vip, 80), timeout=1) as s:
                s.sendall(b"GET / HTTP/1.0\r\n\r\n")
                dados = s.recv(1024).decode(errors="replace")
                m = re.search(r"OK (\S+)", dados)
                dono = m.group(1) if m else "?"
        except OSError as e:
            dono = f"ERRO ({e.__class__.__name__})"
        marca = "" if dono == anterior else "  <- mudou"
        print(f"{time.strftime('%H:%M:%S')}  {dono}{marca}", flush=True)
        anterior = dono
        time.sleep(1)


def main():
    p = argparse.ArgumentParser(description="Diagnostico de rede para o Swarm do hotel")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("servir", help="escuta as portas do Swarm (rode na outra maquina)")
    s.add_argument("--vip", help="tambem assume este IP extra, como o keepalived faria")
    t = sub.add_parser("testar", help="testa ate as maquinas que estao rodando 'servir'")
    t.add_argument("alvos", nargs="+", help="IPs das outras VMs")
    t.add_argument("--vip", help="confere o vIP assumido por um 'servir --vip'")
    sub.add_parser("info", help="so esta maquina: IP, DNS, internet")
    sub.add_parser("ips-livres", help="varre a sub-rede e sugere IPs livres para o vIP")
    v = sub.add_parser("vigiar-vip", help="mostra 1x/s qual maquina responde no vIP")
    v.add_argument("vip")
    args = p.parse_args()
    if os.geteuid() != 0 and args.cmd != "vigiar-vip":
        sys.exit("Rode como root (sudo python3 ...): os testes de ARP e VRRP precisam.")
    {"servir": cmd_servir, "testar": cmd_testar, "info": cmd_info,
     "ips-livres": cmd_ips_livres, "vigiar-vip": cmd_vigiar_vip}[args.cmd](args)


if __name__ == "__main__":
    main()
