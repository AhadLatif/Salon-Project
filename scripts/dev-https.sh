#!/usr/bin/env bash
set -euo pipefail

# The first non-internal IPv4 address is a default. Pass the laptop's Wi-Fi IP
# explicitly if it has multiple network interfaces.
project_root="$(cd "$(dirname "$0")/.." && pwd)"
address="${1:-$(node -e 'const os=require("node:os");const all=Object.values(os.networkInterfaces()).flat().filter(Boolean);console.log(all.find(x=>x.family==="IPv4"&&!x.internal)?.address??"")')}"
if [[ ! "$address" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  printf 'Supply your laptop Wi-Fi IPv4 address: pnpm dev:https 192.168.1.10\n' >&2
  exit 1
fi

cert_dir="$project_root/.tmp/dev-https"
mkdir -p "$cert_dir"
chmod 700 "$cert_dir"
if [[ ! -f "$cert_dir/root.key" || ! -f "$cert_dir/root.crt" ]]; then
  openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 365 \
    -keyout "$cert_dir/root.key" -out "$cert_dir/root.crt" \
    -subj '/CN=Salon Local Development CA' \
    -addext 'basicConstraints=critical,CA:TRUE' \
    -addext 'keyUsage=critical,keyCertSign,cRLSign' >/dev/null 2>&1
  chmod 600 "$cert_dir/root.key"
fi

openssl req -new -newkey rsa:2048 -nodes -sha256 \
  -keyout "$cert_dir/server.key" -out "$cert_dir/server.csr" \
  -subj '/CN=Salon Local Development' >/dev/null 2>&1
printf 'subjectAltName=IP:%s,IP:127.0.0.1,DNS:localhost\nextendedKeyUsage=serverAuth\n' "$address" > "$cert_dir/server.ext"
openssl x509 -req -sha256 -days 30 -in "$cert_dir/server.csr" \
  -CA "$cert_dir/root.crt" -CAkey "$cert_dir/root.key" -CAcreateserial \
  -out "$cert_dir/server.crt" -extfile "$cert_dir/server.ext" >/dev/null 2>&1
chmod 600 "$cert_dir/server.key"

printf '\nPhone URL: https://%s:3001\n' "$address"
printf 'Phone trust certificate: %s/root.crt\n\n' "$cert_dir"
cd "$project_root/apps/web"
ALLOWED_DEV_ORIGINS="$address" exec pnpm exec next dev --port 3001 --hostname 0.0.0.0 \
  --experimental-https --experimental-https-key "$cert_dir/server.key" \
  --experimental-https-cert "$cert_dir/server.crt"
