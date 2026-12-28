#!/usr/bin/env python3
"""Sync status Netwatch MikroTik Pemalang ke Supabase Selinggonet.

Jalan di CasaOS Tegal (punya jalur ZeroTier ke MikroTik 10.50.27.101).
Baca Netwatch via SSH user read-only `netwatch-sync`, lalu POST ke
Edge Function netwatch-sync. Secret dibaca dari file env lokal
(/opt/netwatch-sync/env, chmod 600), tidak pernah ditulis di kode.

Env yang dibutuhkan:
  NETWATCH_SYNC_SECRET   sama dengan Edge Function secret di Supabase
  SUPABASE_ANON_KEY      anon key publik (untuk gateway Edge Function)
Opsional:
  MIKROTIK_HOST (default 10.50.27.101), MIKROTIK_USER (netwatch-sync),
  SSH_KEY (default /opt/netwatch-sync/id_ed25519),
  SUPABASE_URL (default https://ioirrikteqrpptolbjme.supabase.co)
"""
import json
import os
import subprocess
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))

MIKROTIK_CMD = (
    ':foreach i in=[/tool netwatch find] do={'
    ':put ([/tool netwatch get $i host] . "," . '
    '[/tool netwatch get $i status] . "," . '
    '[/tool netwatch get $i since])}'
)


def load_env(path="/opt/netwatch-sync/env"):
    if os.path.exists(path):
        with open(path) as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip())


def main():
    load_env()
    secret = os.environ.get("NETWATCH_SYNC_SECRET", "")
    anon = os.environ.get("SUPABASE_ANON_KEY", "")
    if not secret or secret == "GANTI_SECRET_INI" or not anon:
        print("env belum lengkap: isi NETWATCH_SYNC_SECRET dan SUPABASE_ANON_KEY "
              "di /opt/netwatch-sync/env", file=sys.stderr)
        return 2

    host = os.environ.get("MIKROTIK_HOST", "10.50.27.101")
    user = os.environ.get("MIKROTIK_USER", "netwatch-sync")
    key = os.environ.get("SSH_KEY", "/opt/netwatch-sync/id_ed25519")
    base = os.environ.get(
        "SUPABASE_URL", "https://ioirrikteqrpptolbjme.supabase.co").rstrip("/")

    out = subprocess.run(
        ["ssh", "-i", key, "-o", "IdentitiesOnly=yes",
         "-o", "StrictHostKeyChecking=accept-new",
         "-o", "ConnectTimeout=15", "-o", "BatchMode=yes",
         f"{user}@{host}", MIKROTIK_CMD],
        capture_output=True, text=True, timeout=60,
    )
    if out.returncode != 0:
        print(f"SSH MikroTik gagal: {out.stderr.strip()[:300]}", file=sys.stderr)
        return 1

    items = []
    for line in out.stdout.splitlines():
        parts = line.strip().split(",")
        if len(parts) != 3:
            continue
        ip, status, since_raw = parts
        if status not in ("up", "down"):
            continue
        # Lewati alamat network/broadcast, mis. 10.10.10.0 dari queue
        # WHATSAPP-CALL (target subnet) yang ikut dibuatkan Netwatch
        # oleh script SYNC PELANGGAN. Itu bukan modem pelanggan.
        if ip.rsplit(".", 1)[-1] in ("0", "255"):
            continue
        since = None
        try:
            since = datetime.strptime(
                since_raw, "%Y-%m-%d %H:%M:%S").replace(tzinfo=WIB).isoformat()
        except ValueError:
            pass
        items.append({"ip": ip, "status": status, "since": since})

    if not items:
        print("Netwatch kosong/tidak terbaca, tidak kirim apa-apa", file=sys.stderr)
        return 1

    req = urllib.request.Request(
        f"{base}/functions/v1/netwatch-sync",
        data=json.dumps({"items": items}).encode(),
        headers={
            "Content-Type": "application/json",
            "x-sync-secret": secret,
            "apikey": anon,
            "Authorization": f"Bearer {anon}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            result = json.loads(resp.read().decode())
    except Exception as e:
        print(f"POST Supabase gagal: {e}", file=sys.stderr)
        return 1

    up = sum(1 for i in items if i["status"] == "up")
    print(f"netwatch {len(items)} (up {up}, down {len(items) - up}) -> {result}")
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
