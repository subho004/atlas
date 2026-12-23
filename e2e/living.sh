#!/bin/sh
# Stable preset, seed and camera for comparing the production app across builds.
set -eu
export AGENT_BROWSER_SESSION="atlas-living-$$"
out="${1:?supply a local capture folder}"
mkdir -p "$out"
ab(){ agent-browser "$@"; }
trap 'ab console > "$out/console.txt"; ab errors > "$out/errors.txt"; ab close >/dev/null' EXIT
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
visit(){ button 'Bengaluru'; button "$1"; ab wait 1150; }
capture(){
 ab wait --fn '!document.querySelector("dialog,[role=status]")'
 ab wait 2300
 ab screenshot "$out/$1.png"
 if [ -n "${2:-}" ]; then ab eval "$(cat e2e/frame-sample.js)" > "$out/$1.json"; fi
}
clock(){
 button Environment
 ab fill 'input[type=time]' "$1"
 button Replay
 ab wait --fn 'document.querySelector("[aria-label=\"Local activity\"]")?.textContent.includes("vehicles")'
 case "$1" in
   08:35) phase="Morning rush";;
   12:30) phase="Midday";;
   17:10) phase="Evening rush";;
   22:10) phase="Night";;
 esac
 ab wait --fn "document.querySelector('[aria-label=\"Local activity\"]').innerText.includes('$phase')"
 ab wait 600
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >> "$out/activity.txt"
 button Close
}
ab open "${ATLAS_URL:-http://localhost:3130}"
ab set viewport 1280 760
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select '[aria-label="Day profile"]' Weekday
ab fill 'input[type=time]' '08:35'
button Close
capture fly profile
button Environment
ab fill 'input[type=time]' 08:37
ab wait --fn 'document.querySelector("table[aria-label*=Yellow]")?.textContent.includes("08:37:30")'
button Close
visit 'Yellow Line · viaduct'
capture viaduct
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
for district in residential shops main crossing park dining; do
 case "$district" in
  residential) visit 'Auto-rickshaw route';;
  shops) visit '27th Main · shopfronts';;
  main) visit '19th Main Road';;
  crossing) visit 'Service Road · crossing';;
  park) visit 'Swabhiman Park';;
  dining) visit '19th Main · cafés';;
 esac
 for time in 08:35 12:30 17:10 22:10; do
  echo "$district $time" >> "$out/activity.txt"
  clock "$time"
  file="$district-$(echo "$time" | tr -d :)"
  case "$file" in
    main-0835|crossing-1230|shops-2210) capture "$file" profile;;
    *) capture "$file";;
  esac
 done
done
visit 'Outer Ring Road · buses'
clock 08:35
capture buses
ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.includes("/atlas/people-")) && performance.getEntriesByType("resource").some(r=>r.name.includes("/atlas/fleet-"))'
button Environment
ab select '[aria-label="Day profile"]' Holiday
ab focus '[aria-label="Population density"]'
ab press Home
ab wait --fn 'document.querySelector("[aria-label=\"Local activity\"]").innerText.includes("0 pedestrians · 0 vehicles")'
ab press End
ab wait --fn 'document.querySelector("[aria-label=\"Population density\"]").value==="180" && /[1-9]\d* pedestrians/.test(document.querySelector("[aria-label=\"Local activity\"]").innerText)'
ab select 'dialog label.grid select:not([aria-label])' Rain
button Close
visit '19th Main Road'
ab set viewport 820 1180
capture tablet profile
ab set viewport 390 844
capture mobile profile
button Environment
ab select '[aria-label="Day profile"]' Weekend
ab screenshot "$out/settings.png"
button Close
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Resource failed")'
test -z "$(ab errors)"
if ab console | grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost'; then exit 1; fi
