#!/usr/bin/env bash
# Para la instalación existente de Raíces con Docker Compose en Ubuntu.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

comprobar() {
  docker compose exec -T raices node scripts/geonames.mjs --check
  local web js local_hash public_hash
  web=$(docker compose exec -T raices printenv APP_URL)
  [[ "$web" == https://* ]] || { echo "Revisa APP_URL." >&2; return 1; }
  js=$(docker compose exec -T raices cat dist/index.html | grep -oE '/assets/index-[a-zA-Z0-9_-]+\.js')
  echo "Comprobando $web/ y $js"
  if ! curl --max-time 30 -fsS "$web/" | grep -F "$js" >/dev/null; then
    echo "La portada pública no anuncia el paquete actual. Revisa el túnel y la caché." >&2
    return 1
  fi
  local_hash=$(docker compose exec -T raices sha256sum "dist$js" | cut -d' ' -f1)
  public_hash=$(curl --max-time 45 -fsS "$web$js" | sha256sum | cut -d' ' -f1)
  if [[ -z "$local_hash" || "$local_hash" != "$public_hash" ]]; then
    echo "El JavaScript público difiere del contenedor." >&2
    return 1
  fi
  echo "Versión pública comprobada en $web"
}

if [[ "$#" == 1 && "$1" == --check ]]; then
  comprobar
  exit
fi
if [[ "$#" != 0 ]]; then
  echo "Uso: bash scripts/actualizar.sh [--check]" >&2
  exit 2
fi

docker compose config --quiet
contenedor=$(docker compose ps -q raices)
[[ -n "$contenedor" ]] || { echo "Se necesita una instalación en marcha." >&2; exit 1; }
docker compose build raices
mkdir -p backups
copia=$(mktemp -d backups/antes-de-actualizar-XXXXXXXX)
echo "Deteniendo Raíces para guardar una copia en $copia"
docker compose stop raices
trap 'docker compose start raices' EXIT
docker cp "$contenedor:/app/pb_data/." "$copia/"
test -s "$copia/data.db"
trap - EXIT
echo "Copia guardada. Arrancando la nueva versión."
docker compose up -d --wait --wait-timeout 120 raices
docker compose ps
docker compose exec -T raices node scripts/geonames.mjs
comprobar
