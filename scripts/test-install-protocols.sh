#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
source "${1:-$repo_root/install.sh}"

assert_eq() {
  local expected=$1 actual=$2 label=$3
  if [[ "$expected" != "$actual" ]]; then
    printf '%s: expected %s, got %s\n' "$label" "$expected" "$actual" >&2
    exit 1
  fi
}

# Call the same configuration path as the simple wizard. Do not put calls
# in a conditional: that would disable errexit inside the function.
for enabled in true false; do
  printf 'Simple wizard: MTProxy=%s\n' "$enabled"
  CFG_MTPROXY_ENABLED="$enabled"
  sync_simple_protocol_config
  assert_eq "$enabled" "$CFG_MTPROXY_ENABLED" "MTProxy"
  assert_eq true "$CFG_SING_BOX_ENABLED" "sing-box"
  assert_eq true "$CFG_XRAY_ENABLED" "Xray"
  assert_eq false "$CFG_AMNEZIAWG_ENABLED" "AmneziaWG"
  expected_cores="singbox,xray"
  if [[ "$enabled" == true ]]; then
    expected_cores+=",mtproxy"
  fi
  assert_eq "$expected_cores" "$CFG_ENABLED_CORES" "simple cores"
done

printf '%s\n' 'Detailed wizard: MTProxy only'
CFG_ENABLED_PROTOCOLS=MTPROXY
derive_enabled_cores
assert_eq mtproxy "$CFG_ENABLED_CORES" "detailed cores"
assert_eq true "$CFG_MTPROXY_ENABLED" "MTProxy"
assert_eq false "$CFG_SING_BOX_ENABLED" "sing-box"
assert_eq false "$CFG_XRAY_ENABLED" "Xray"
assert_eq false "$CFG_AMNEZIAWG_ENABLED" "AmneziaWG"

printf '%s\n' 'Detailed wizard: AmneziaWG only'
CFG_ENABLED_PROTOCOLS=AMNEZIAWG
derive_enabled_cores
assert_eq amneziawg "$CFG_ENABLED_CORES" "detailed cores"
assert_eq true "$CFG_AMNEZIAWG_ENABLED" "AmneziaWG"
assert_eq false "$CFG_MTPROXY_ENABLED" "MTProxy"
printf '%s\n' 'Installer regression tests passed.'
