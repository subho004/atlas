#!/bin/sh
# Probe the production player and ride. Use ATLAS_SOAK=1 for a full loop and collection samples.
set -eu
out="${1:?Supply an unused capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-radio-$$"
ab(){ agent-browser "$@"; }
btn(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
check(){ ab wait --fn "$1"; }
ready(){ check '!!document.querySelector("[data-altitude]")&&!document.querySelector("[role=status]")'; }
playing(){ check 'audioSample().status==="playing" && audioSample().time>.4 && audioSample().count===1 && audioSample().outputs[0]?.rms>0'; }
sample(){ ab eval 'gc();audioSample()' > "$out/$1.json"; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ready
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.name.includes("/radio/")))throw Error("Audio loaded without a gesture")'
ab eval "$(cat e2e/radio-probe.js)"
if [ "${ATLAS_SOAK:-0}" = 1 ]; then
  ab wait 4000
  ab eval "$(cat e2e/frame-sample.js)" > "$out/baseline-fps.json"
fi
btn Radio
btn 'Play radio'
playing
btn 'City ambience'
check 'audioSample().outputs[2]?.rms>0'
sample start
if [ "${ATLAS_SOAK:-0}" = 1 ]; then
  i=0
  while [ "$i" -lt 40 ]; do
    btn 'Next station' >/dev/null
    i=$((i+1))
    if [ "$i" -lt 4 ]; then playing; fi
  done
  playing
  ab wait 1400
  sample cycled
  ab eval "$(cat e2e/frame-sample.js)" > "$out/radio-fps.json"
  btn "Tune to Canopy FM"
  playing
  for phase in 35s 65s 95s; do ab wait 30000; sample "$phase"; done
  ab wait 6000
  playing
  sample loop
  ab eval 'if(audioSample().time>=20||audioSample().retained>4)throw Error("Loop or cleanup issue")'
  ab eval 'performance.getEntriesByType("resource").filter(r=>r.name.includes("/radio/")).map(r=>[r.name.split("/").at(-1),r.transferSize,r.responseStatus])' > "$out/loads.json"
fi
btn 'Mute radio'
check 'audioSample().outputs[0].rms===0 && audioSample().outputs[1].rms>0'
sample muted
btn 'Mute radio'
ab focus '[aria-label="Radio volume"]'
ab press ArrowRight
check 'Math.abs(audioSample().outputs[0].gain-.46)<.001'
btn 'Pause radio'
check 'audioSample().count===0'
btn 'Play radio'
playing
for station in Afterglow 'Terrace Jazz' 'Open Window'; do
  btn "Tune to $station"
  playing
done
btn 'Favourite Terrace Jazz'
ab screenshot "$out/credits.png"
btn 'Minimize radio'
ab press ']'
check 'audioSample().time>1.2 && audioSample().count===1 && audioSample().outputs[0]?.rms>0'
btn Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
btn 'Bengaluru'
btn 'Outer Ring Road · buses'
ab wait 1800
btn Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 08:35
ab select 'dialog label.grid select:not([aria-label])' Clear
btn Replay
btn Close
ab wait --fn '!!document.querySelector("[aria-label=\"Enter vehicle\"]")'
btn 'Enter vehicle'
ab wait --fn '!!document.querySelector("[aria-label=\"Exit vehicle\"]")'
btn Radio
playing
check 'document.body.innerText.includes("In vehicle")&&audioSample().outputs[1].gain<.1'
ab screenshot "$out/cabin.png"
sample cabin
ab keydown s
ab press ']'
ab keyup s
playing
ab set viewport 320 720
btn FM
check 'Array.from(document.querySelectorAll("[aria-label=\"Hold to brake\"],[aria-label=\"Exit vehicle\"]")).filter(b=>{const r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}).length===2'
ab screenshot "$out/ride-mobile.png"
btn Stations
ab set viewport 840 810
ab wait 650
btn 'Exit vehicle'
check 'document.body.innerText.includes("Take radio with me") && audioSample().outputs[0].gain<.38'
sample outside
ab screenshot "$out/outside.png"
btn 'Take radio with me'
check 'audioSample().outputs[0].gain>.45'
btn Personal
ab upload 'input[type=file]' "$PWD/public/radio/terrace.mp3"
playing
check 'document.body.innerText.includes("Local file")'
btn 'Turn off radio'
btn 'City ambience'
ab wait 900
sample off
ab eval 'if(audioSample().count)throw Error("Playing while off")'
ab reload
ready
btn Radio
check 'document.querySelector("[aria-label=\"Radio volume\"]").value==="46"&&document.querySelector("[aria-label=\"Favourite Terrace Jazz\"]").getAttribute("aria-pressed")==="true"'
ab eval "$(cat e2e/radio-probe.js)"
btn FM
ab set viewport 390 844
btn 'Playable broadcasts only'
check 'document.body.innerText.includes("No playable broadcasts") && !document.querySelector("[aria-label=\"Frequency presets\"]")'
ab press ']'
ab press k
ab eval 'if(audioSample().created!==0)throw Error("Filtered dial started a fallback")'
ab screenshot "$out/fm-filter.png"
btn 'Playable broadcasts only'
btn 'Play frequency'
playing
btn 'Next FM frequency'
playing
check 'document.querySelector("[aria-label=\"FM frequency\"]").value==="92700"'
btn 'Previous FM frequency'
playing
ab screenshot "$out/fm-mobile.png"
sample dial
btn 'Minimize radio'
check 'document.getElementById("radio-source")?.innerText==="Atlas original" && audioSample().count===1'
ab screenshot "$out/fm-original.png"
btn Radio
btn 'Pause radio'
check 'audioSample().count===0'
# Stub only browser permission boundaries. No host coordinates or USB devices.
ab eval 'navigator.geolocation.getCurrentPosition=ok=>{window.finishLocation=()=>ok({coords:{latitude:13.08,longitude:80.27}})};true'
btn 'Use my location'
btn 'Next FM frequency'
ab eval 'finishLocation();true'
check 'document.querySelector("[aria-label=\"FM city\"]").value==="Chennai"'
btn 'Use map'
check 'document.querySelector("[aria-label=\"FM city\"]").value==="Bengaluru"'
check 'document.querySelector("[aria-label=\"FM frequency\"]").value==="92700"'
ab focus '[aria-label="FM frequency"]'
ab press ArrowRight
check 'document.querySelector("[aria-label=\"FM frequency\"]").value==="92800"'
ab eval 'navigator.usb.requestDevice=async()=>{throw new DOMException("Cancelled","NotFoundError")};true'
ab find text 'Optional USB receiver' click
btn 'Connect USB'
check 'document.body.innerText.includes("No FM receiver selected")'
btn 'Minimize radio'
btn 'Next station'
btn Radio
btn Stations
playing
ab screenshot "$out/mobile.png"
ab eval 'if(Array.from(document.querySelectorAll("header,section")).some(e=>e.scrollWidth>e.clientWidth))throw Error("Narrow layout overflow")'
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
# The last test intentionally generates one invalid-domain connection.
btn FM
ab click 'section details summary'
ab fill '[aria-label="FM stream URL"]' 'https://atlas-radio.invalid/unavailable'
btn 'Map & play'
check 'audioSample().status==="error" && audioSample().count===0'
ab eval 'if((localStorage.getItem("atlas.radio.v1")??"").includes("atlas-radio.invalid"))throw Error("Private URL persisted")'
btn 'Minimize radio'
check 'document.getElementById("radio-source")?.innerText==="My stream" && document.body.innerText.includes("Unavailable") && audioSample().count===0'
ab screenshot "$out/fm-failed.png"
btn Radio
btn Remove
btn Stations
btn 'Play radio'
playing
btn 'Turn off radio'
btn 'Minimize radio'
