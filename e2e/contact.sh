#!/bin/sh
# ST2 and ST5. Requested presentation timestamps exercise the integrated player.
# Real throughput is measured separately with frame-sample.js.
set -eu
out=${1:?Supply a fresh directory}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-contact-$$"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=90
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
open(){
 ab open "${ATLAS_URL:-http://localhost:3130/}"
 ab set viewport 1360 850
 ab reload
 ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 button Bengaluru
 ab wait '[data-tour]'
 button "$1"
 ab wait 2200
}
clock(){
 button Environment
 ab fill 'input[type=date]' 2026-12-18
 ab fill 'input[type=time]' "$1"
 ab select 'dialog label.grid select:not([aria-label])' Clear
 ab select 'dialog label.flex select:not([aria-label])' High
 ab eval "$(sed "s/timestamp += 50/timestamp += 1000 \/ $hz/;s/tick \* 50/tick * 1000 \/ $hz/" e2e/replay-clock.js)"
}
snap(){
 ab eval "window.captureAtlasTick($((hz*$1/100)))" >"$out/$2.json"
 ab screenshot "$out/$2.jpg"
 ab eval 'document.body.innerText.slice(0,360)' >>"$out/positions.log"
}
check(){
 test -z "$(ab errors)"
 ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400))throw Error("Failed resource")'
}
for hz in 60 30;do
 open 'Service Road · crossing'
 button 'Third-person walking'
 clock 11:35
 snap 30 "$hz-start"
 ab keydown w
 snap 90 "$hz-walk"
 ab keydown Shift
 snap 130 "$hz-sprint"
 snap 160 "$hz-plant"
 ab keyup w
 ab keyup Shift
 snap 220 "$hz-stop"
 check
 ab close
done
for kind in direct sprint diagonal;do
 open '27th Main · shopfronts'
 clock 08:36
 snap 20 "$kind-open"
 ab keydown w
 case "$kind" in
   sprint) ab keydown Shift ;;
   diagonal) snap 410 angle; ab keydown a ;;
 esac
 snap 440 "$kind-contact"
 snap 510 "$kind-hold"
 if [ "$kind" = diagonal ];then ab keyup a;fi
 ab keyup w
 if [ "$kind" = sprint ];then ab keyup Shift;fi
 ab keydown s
 snap 610 "$kind-reverse"
 ab keyup s
 check
 ab close
done
trap - EXIT

# Check the browser-visible position and collision prompt as well as the canvas.
node - "$out/positions.log" <<'JS'
const assert = require('node:assert/strict');
const rows = require('node:fs').readFileSync(process.argv[2], 'utf8').trim().split('\n').map(line => {
  const text = JSON.parse(line);
  const [,lat,lon] = text.match(/([\d.]+)° N · ([\d.]+)° E/);
  return {lat:+lat,lon:+lon,blocked:text.includes("Path blocked")};
});
for (const rate of [60,30]) {
  const [start,walk,sprint,plant,stop] = rows.splice(0,5);
  assert(start.lon > sprint.lon && walk.lon >= sprint.lon && sprint.lon >= plant.lon && plant.lon >= stop.lon && stop.lon < sprint.lon && !stop.blocked, rate+" Hz crossing");
}
for (const mode of ["direct","sprint","diagonal"]) {
  const start = rows.shift();
  if (mode === "diagonal") rows.shift();
  const [contact,hold,reverse] = rows.splice(0,3);
  assert(start.lon > contact.lon && hold.blocked && !reverse.blocked && reverse.lon > hold.lon, mode+" approach and retreat");
}
assert.equal(rows.length,0);
JS
