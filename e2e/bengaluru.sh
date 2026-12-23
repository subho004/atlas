#!/bin/sh
# Sample fixed search pins, camera endpoints and real streamed terrain.
set -eu
out="${1:?Supply a fresh output directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-bengaluru-$$"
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
if [ "${AUTO_SEAM:-0}" = 1 ]; then
  ab find role button click --exact --name Environment
  ab fill 'input[type=date]' 2026-12-20
  ab fill 'input[type=time]' "${RIDE_TIME:-10:16}"
  ab find role button click --exact --name Close
  ab wait --fn '!document.querySelector("dialog")'
  visit pulse 08c805a0-25c7-458f-adc3-b6457917c7d7 'Pulse Axis Healthcare' -10371 4087.04
  ab find role button click --exact --name Walk
  ab wait --fn 'document.body.innerText.includes("1.7 m")'
  ab find role button click --exact --name 'Face north'
  ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.endsWith("/obstacles/-6_2.bin") && r.responseStatus===200)'
  ab screenshot "$out/walk.png"
  ab wait '[aria-label="Hail auto"]'
  ab click '[aria-label="Hail auto"]'
  ab wait '[aria-label="Set destination on map"]'
  ab fill '[aria-label="Search Bengaluru places"]' 'Samyukta Padavi Poorva College'
  ab wait '[data-place-id="6532d6a0-6a08-4994-8322-d99a7d2e6273"]'
  ab click '[data-place-id="6532d6a0-6a08-4994-8322-d99a7d2e6273"]'
  ab wait '[aria-label="Cancel route"]'
  ab screenshot "$out/departure.png"
  ab keydown w
  for i in $(seq 1 45); do
    ab wait 3000
    ab eval 'document.body.innerText.slice(0,320)' >>"$out/ride.txt"
    if tail -1 "$out/ride.txt" | grep -q 'Arrived'; then break; fi
  done
  ab keyup w
  ab screenshot "$out/stop.png"
  ab wait --fn 'document.body.innerText.includes("Arrived") && Number(document.body.innerText.match(/([0-9.]+)° N/)?.[1])>12.953 && performance.getEntriesByType("resource").some(r=>r.name.endsWith("/region-life/-6_2.bin") && r.responseStatus===200)'
  ab set viewport 390 844
  ab click '[aria-label="Choose destination"]'
  ab find role button click --exact --name 'Show Bengaluru'
  pin=$(ab eval '(()=>{const r=document.querySelector("[aria-label=\"Set destination on map\"]").getBoundingClientRect();return [Math.round(r.x+r.width*.514),Math.round(r.y+r.height*.672)].join(" ")})()' | tr -d '"')
  # shellcheck disable=SC2086
  ab mouse move $pin
  ab mouse down
  ab mouse up
  ab wait --fn 'document.body.innerText.includes("Map pin") && document.body.innerText.includes("km left")'
  ab click '[aria-label="Choose destination"]'
  ab find role button click --exact --name 'Fit route'
  ab screenshot "$out/route.png"
  ab press Escape
  ab click '[aria-label="Cancel route"]'
  ab click '[aria-label="Exit vehicle"]'
  ab set viewport 1280 800
  ab wait --fn '!document.querySelector("[aria-label=\"Exit vehicle\"]") && Number(document.body.innerText.match(/([0-9.]+)° N/)?.[1])>12.9528'
  ab screenshot "$out/exit.png"
  ab find role button click --exact --name Fly
  ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
elif [ "${WALK_SEAM:-0}" = 1 ]; then
  visit pulse 08c805a0-25c7-458f-adc3-b6457917c7d7 'Pulse Axis Healthcare' -10371 4087.04
  ab find role button click --exact --name Walk
  ab wait --fn 'document.body.innerText.includes("1.7 m")'
  ab find role button click --exact --name 'Face north'
  ab screenshot "$out/before.png"
  ab keydown w
  ab wait 12800
  ab keyup w
  ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.endsWith("/obstacles/-6_2.bin") && r.responseStatus===200)'
  ab wait --fn 'document.body.innerText.includes("1.7 m") && Number(document.body.innerText.match(/([0-9.]+)° N/)?.[1])>12.95202 && performance.getEntriesByType("resource").some(r=>r.name.endsWith("/region-life/-6_2.bin") && r.responseStatus===200)'
  ab screenshot "$out/after.png"
  ab find role button click --exact --name Fly
  ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
elif [ "${OUTSKIRTS:-0}" = 1 ]; then
visit sarjapur geonames-1257161 'Sarjapur' 15908.71 -6101.8
visit nelamangala geonames-1261539 'Nelamangala' -26739.91 20444.06
visit nandigunda geonames-1261958 'Nandigunda' 678.37 46973.32
visit hoskote geonames-1269936 'Hoskote' 17164.52 17226.65
visit doddaballapura geonames-1272473 'Doddaballapura' -11096.04 41990.09
visit devanahalli geonames-1273123 'Devanahalli' 7796.43 36682.69
visit attibele geonames-1278181 'Attibele' 14391.32 -15147.72
visit anekal geonames-1278609 'Anekal' 6031.57 -22559.5
visit kempegowda geonames-7303386 'Kempegowda International Airport' 7466.47 31610.95
else
visit btm 4dae8b87-9248-4103-afcc-d3941abe9003 'BTM Layout Metro Station' -3445.93 186.32
visit koramangala 5a13dd5d-8910-42a8-95e5-d2e79f57b346 'Nexus Mall Koramangala' -3113.78 2168.85
visit indiranagar 5f961554-819f-4008-a799-0a1763fa45b8 'Indiranagar metro station' 1085.28 6088.67
visit mgroad a3069584-248f-4992-86f6-07d5a1ccedc1 'MG Road Metro Station' -3586.24 6679.83
visit cubbon 612fde1b-3fd5-43d5-a262-db67fafc7092 'Cubbon Park' -4854.25 6864.35
visit malleshwaram 326d93fd-4e9e-45da-b9d2-58f14fcfbbb3 'Malleshwaram' -8040.8 9600.7
visit hebbal 8547adc0-e4c5-4923-8e0a-da5bd7409973 'Hebbal Flyover' -5396.9 14140.26
visit yelahanka 6d94c859-6a53-4ecd-89c9-6ce0898a3bcd 'Yelahanka Lake' -4522.5 22005.07
visit whitefield f427713e-4008-40f3-8817-58530ef7146f 'Whitefield Railway Station' 13178.01 9036.34
visit electronics ec800a20-975f-4d78-ae5f-72240209eb23 'Electronic City Park' 3117.29 -8190.24
fi
visit hsr cityinfo-8d4ig27 'Urban Vault 468' 1046.22 -402.62
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Resource failure")'
