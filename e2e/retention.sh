#!/bin/sh
# AT12. Run on production Chromium from the repository root.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-retention-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab eval 'performance.setResourceTimingBufferSize(12000);if(typeof window.gc !== "function") throw Error("GC unavailable"); [navigator.userAgent,navigator.hardwareConcurrency]' >"$out/browser.json"
button Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 12:00
ab select 'dialog label.grid select:not([aria-label])' Clear
button Pause
button Close
button Bengaluru
button 'View North Bengaluru'
ab wait 4000
visit(){
  ab click 'header button'
  ab wait '[data-regions]'
  if ! ab snapshot -i | grep -F "button \"$2\"" >/dev/null; then button "$1"; fi
  button "$2"
  ab wait 4000
}
visit 'Southeast Bengaluru' Indiranagar
visit 'Central Bengaluru' 'MG Road'
visit 'East Bengaluru' Whitefield
ab press r
ab wait 4000
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
i=0
while [ "$i" -lt 20 ]; do
  i=$((i+1))
  echo "Lap $i"
  ab eval "$(cat e2e/retention.js)" > "$out/lap-$i.json"
  case "$i" in
    1|10|11|20) ab screenshot "$out/lap-$i.png";;
  esac
  if [ "$i" = 10 ]; then
    ab eval 'window.transitions=[]; document.addEventListener("visibilitychange",()=>window.transitions.push(document.visibilityState))'
    ab tab new about:blank
    ab wait 3000
    ab tab close
    ab wait --fn 'window.transitions.join(",")==="hidden,visible"'
    ab eval 'window.transitions' >"$out/resume.json"
  fi
done
ab errors >"$out/errors.log"
ab console >"$out/console.log"
test -z "$(cat "$out/errors.log")"
# A prior detached canvas and a second active scene are different issues.
# Take separate, forced-GC CDP readings across a production page reload.
node e2e/retained-scenes.mjs >"$out/attached.json"
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab wait 2200
node e2e/retained-scenes.mjs >"$out/reloaded.json"
ab screenshot "$out/reloaded.png"
test -z "$(ab errors)"
node -e '
const read = lap => require("node:fs").readFileSync(process.argv[1]+"/lap-"+lap+".json","utf8");
const delta = 100 * (JSON.parse(read(20)).heap / JSON.parse(read(5)).heap - 1);
process.stdout.write(delta.toFixed(2)+"% retained heap change from lap 5\n");
if(delta>10) process.exitCode=1;
' "$out"
