#!/bin/sh
# Capture two HSR views and repeat the same descent twice.
set -eu
out=${1:?Fresh output directory}
mkdir "$out"
export AGENT_BROWSER_SESSION=shot-$$
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
choose(){ ab select '[aria-label="Flight level"]' "$1"; }
level(){ ab wait --fn "document.querySelector('[data-altitude]')?.dataset.altitude==='$1'"; ab wait 550; }
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
choose 245
level 245
choose mark
choose 60
level 60
choose mark
for trial in 1 2; do
 choose reverse
 level 245
 choose play
 level 60
 ab screenshot "$out/arrival-$trial.jpg"
done
choose reverse
ab keydown w
ab wait 300
ab keyup w
ab wait 1700
ab eval 'if(Number(document.querySelector("[data-altitude]").dataset.altitude)>=245)throw Error("Replay continued")'
choose clear
test -z "$(ab errors)"
