#!/bin/sh
# Share only deck/ for assessment. Keep the key, p95 samples and timings private.
set -eu
out=${1:?Supply a fresh output directory}
mkdir "$out"
mkdir "$out/deck"
export AGENT_BROWSER_SESSION="atlas-walker-$$"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=93
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
crossing(){
  button Bengaluru
  ab wait '[data-tour]'
  button 'Service Road · crossing'
  ab wait 2200
}
snap(){
  ab eval "window.captureAtlasTick($1)" >"$out/$label-$2.json"
  ab screenshot "$out/deck/$label-$2.jpg"
}
trial(){
  label=$1
  printf '%s\t%s\n' "$label" "$2" >>"$out/key.tsv"
  ab open "${ATLAS_URL:-http://localhost:3130/}?walker=$2"
  ab set viewport 1360 850
  ab reload
  ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
  ab eval 'performance.setResourceTimingBufferSize(5000)'
  button Walk
  ab wait --fn 'document.body.innerText.includes("1.7 m")'
  crossing
  button Environment
  ab fill 'input[type=date]' 2026-12-18
  ab fill 'input[type=time]' 11:35
  ab select 'dialog label.grid select:not([aria-label])' Clear
  ab select 'dialog label.flex select:not([aria-label])' High
  button Close
  button 'Third-person walking'
  ab wait --fn "performance.getEntriesByType('resource').some(r=>r.name.endsWith('/atlas/$3.glb') && r.responseStatus===200)"
  ab wait 2400
  # Sample native timings on the same crossing before installing the replay clock.
  ab keydown w
  ab eval "$(cat e2e/frame-sample.js)" > "$out/$label-native.json"
  ab keyup w
  crossing
  button Environment
  ab eval "$(cat e2e/replay-clock.js)"
  snap 6 idle
  ab keydown w
  snap 18 walk
  ab keydown Shift
  snap 26 stride
  snap 32 push
  ab keyup Shift
  ab keyup w
  snap 44 stop
  test -z "$(ab errors)"
  ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400))throw Error("Failed resource")'
  if [ "$2" = skinned ];then
    ab eval 'if(performance.getEntriesByType("resource").some(e=>e.name.endsWith("/atlas/walker.glb")))throw Error("Rigid fallback")'
  fi
  ab close
}
if [ "$(node -p 'require("node:crypto").randomInt(2)')" = 1 ];then
  trial A skinned people-casual
  trial B rigid walker
else
  trial A rigid walker
  trial B skinned people-casual
fi
trap - EXIT
touch -t 202612181135 "$out"/deck/*.jpg
