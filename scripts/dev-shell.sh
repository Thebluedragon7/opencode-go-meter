#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
uuid=opencode-go-meter@thebluedragon7.github.io
data=/tmp/opencode/ogm-dev-shell-data
fake_bin=/tmp/opencode/ogm-dev-shell-bin
log=/tmp/opencode/ogm-dev-shell.log
state=${OGM_FAKE_STATE:-healthy}
use_real=${OGM_USE_REAL:-0}
headless=${OGM_HEADLESS:-0}

cd "$root"

if [ ! -f dist/extension/extension.js ]; then
    pnpm build
fi

rm -rf "$data"
mkdir -p "$data/gnome-shell/extensions"
cp -r dist/extension "$data/gnome-shell/extensions/$uuid"
glib-compile-schemas --strict "$data/gnome-shell/extensions/$uuid/schemas"

rm -rf "$fake_bin"
mkdir -p "$fake_bin"
ln -s "$root/scripts/fake-opencode.mjs" "$fake_bin/opencode"

if [ "$use_real" = "1" ]; then
    shell_path=$PATH
    echo "Using the real OpenCode CLI from PATH."
else
    shell_path="$fake_bin:$PATH"
    echo "Using fixture state: $state. Set OGM_USE_REAL=1 for the real CLI."
fi

export XDG_DATA_HOME="$data"
export XDG_CONFIG_HOME="$data/config"
export PATH="$shell_path"
export OPENCODE_GO_METER_FAKE_STATE="$state"
mkdir -p "$XDG_CONFIG_HOME"

dbus-run-session -- bash -c '
set -u
args=(--devkit --wayland)
if [ "${OGM_HEADLESS:-0}" = "1" ]; then
    args+=(--headless --no-x11)
fi
gnome-shell "${args[@]}" >"${1}" 2>&1 &
pid=$!
cleanup() {
    gnome-extensions disable "${2}" >/dev/null 2>&1 || true
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
}
trap cleanup EXIT
for _ in $(seq 1 40); do
    gnome-extensions list >/dev/null 2>&1 && break
    sleep 0.25
done
gnome-extensions enable "${2}" >/dev/null 2>&1 || true
sleep 1
gnome-extensions info "${2}" 2>&1 | sed -n "1,12p"
echo "Nested shell is running. Close its window to stop."
wait "$pid"
' _ "$log" "$uuid"
