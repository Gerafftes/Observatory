#!/bin/sh
# Shared native/container launch contract. The binary retains all admission checks.
set -eu
root=${BLL_PACKAGE_ROOT:-$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)}
if [ "$#" -eq 1 ] && { [ "$1" = --help ] || [ "$1" = -h ]; }; then
    exec "$root/sensing-server.bin" "$1"
fi
fail() { echo "bll-sensing-server: $*" >&2; exit 78; }
# Paths and startup posture have a single explicit source: these environment vars.
for arg do
    case "$arg" in
        --ui-path|--ui-path=*|--data-dir|--data-dir=*|--cad-profile-dir|--cad-profile-dir=*|--source|--source=*|--bind-addr|--bind-addr=*|--http-port|--http-port=*|--ws-port|--ws-port=*|--server-control-port|--server-control-port=*)
            fail "configure package paths/source/bind/ports with BLL_* environment variables" ;;
    esac
done
[ -n "${WDP_RUFIELD_SIGNING_SEED:-}" ] || fail 'WDP_RUFIELD_SIGNING_SEED is required'
case "$WDP_RUFIELD_SIGNING_SEED" in *[!0-9a-fA-F]*) fail 'signing seed must be 64 hex characters';; esac
[ "${#WDP_RUFIELD_SIGNING_SEED}" -eq 64 ] || fail 'signing seed must be 64 hex characters'
[ -n "${RUVIEW_API_TOKEN:-}" ] || fail 'RUVIEW_API_TOKEN is required'
case "${BLL_SOURCE:-}" in esp32|simulated) ;; *) fail 'set BLL_SOURCE explicitly to esp32 or simulated';; esac
for path in "${BLL_DATA_DIR:-}" "${BLL_CAD_PROFILE_DIR:-}" "${MODELS_DIR:-}"; do
    case "$path" in /*) ;; *) fail 'BLL_DATA_DIR, BLL_CAD_PROFILE_DIR and MODELS_DIR must be absolute';; esac
    [ -d "$path" ] || fail "missing runtime directory: $path"
done
[ "$(CDPATH= cd -- "$BLL_DATA_DIR" && pwd -P)" != "$(CDPATH= cd -- "$BLL_CAD_PROFILE_DIR" && pwd -P)" ] || fail 'runtime and CAD catalogue must be separate directories'
[ -f "$BLL_CAD_PROFILE_DIR/observatory-experiments.sqlite3" ] || fail 'CAD directory must contain an existing observatory-experiments.sqlite3'
[ -f "$root/ui/observatory.html" ] || fail 'packaged UI is missing'
cd "$BLL_DATA_DIR"
exec "$root/sensing-server.bin" \
    --ui-path "$root/ui" --data-dir "$BLL_DATA_DIR" \
    --cad-profile-dir "$BLL_CAD_PROFILE_DIR" --source "$BLL_SOURCE" \
    --bind-addr "${BLL_BIND_ADDR:-127.0.0.1}" \
    --http-port "${BLL_HTTP_PORT:-8080}" --ws-port "${BLL_WS_PORT:-8765}" \
    --server-control-port 0 "$@"
