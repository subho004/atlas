#!/bin/sh
# Compare terrain, rooftop fixtures and settled frame cost at fixed Bengaluru viewpoints.
set -eu
out="${1:?Supply a fresh output directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-roofs-$$"
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab eval 'performance.setResourceTimingBufferSize(5000)'
ab eval "$(cat e2e/frame-sample.js)" > "$out/start.json"
ab screenshot "$out/start.png"
visit(){
  name=$1
  id=$2
  q=$3
  x=$4
  y=$5
  lon=$(awk -v x="$x" 'BEGIN{printf "%.5f",77.64+x/108540}')
  ab press m
  ab wait 'input[aria-label="Search Bengaluru places"]'
  ab fill 'input[aria-label="Search Bengaluru places"]' "$q"
  ab wait "[data-place-id=\"$id\"]"
  ab click "[data-place-id=\"$id\"]"
  ab wait --fn "!!document.querySelector('[aria-label=\"Place details\"]') && document.body.innerText.includes('${lon}° E') && !!document.querySelector('[data-altitude=\"270\"]')"
  if [ "$name" != hsr ]; then
    key=$(awk -v x="$x" -v y="$y" 'function f(x){return int(x)-(x<int(x))} BEGIN{print f(x/2048) "_" f(y/2048)}')
    ab wait --fn "performance.getEntriesByType('resource').some(r=>r.name.endsWith('/regions/$key-urban.glb') && r.responseStatus===200)"
  fi
  ab eval "$(cat e2e/frame-sample.js)" > "$out/$name.json"
  ab screenshot "$out/$name.png"
  ab find role button click --exact --name 'Dismiss place'
}
ab find role button click --exact --name Environment
ab fill 'input[type=date]' 2026-12-20
ab fill 'input[type=time]' 10:16
ab find role button click --exact --name Close
ab wait --fn '!document.querySelector("dialog")'
level(){
 ab select '[aria-label="Flight level"]' "$2"
 ab wait --fn "document.querySelector('[data-altitude]')?.dataset.altitude==='$2'"
 ab eval "$(cat e2e/frame-sample.js)" > "$out/$1-$2.json"
 ab screenshot "$out/$1-$2.png"
}
visit hsr cityinfo-8d4ig27 'Urban Vault 468' 1046.22 -402.62
level hsr 60
level hsr 15
visit btm 4dae8b87-9248-4103-afcc-d3941abe9003 'BTM Layout Metro Station' -3445.93 186.32
level btm 700
level btm 60
level btm 15
ab mouse move 720 400
ab mouse down
ab mouse move 542 357
ab mouse up
ab eval "$(cat e2e/frame-sample.js)" > "$out/close.json"
ab screenshot "$out/close.png"
visit whitefield f427713e-4008-40f3-8817-58530ef7146f 'Whitefield Railway Station' 13178.01 9036.34
level whitefield 60
ab find role button click --exact --name Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
ab eval "$(cat e2e/frame-sample.js)" > "$out/street.json"
ab screenshot "$out/street.png"
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Resource failure")'
