#!/bin/sh
# Exercise the running site using the installed agent-browser CLI.
set -eu
export AGENT_BROWSER_SESSION="atlas-e2e-$$"
trap 'agent-browser close >/dev/null' EXIT
check_repo() {
  agent-browser eval 'if (![...document.querySelectorAll("a")].some(a => a.href==="https://github.com/subho004/atlas" && a.target==="_blank" && a.rel.includes("noopener") && a.getBoundingClientRect().width>0 && a.getBoundingClientRect().top<60)) throw Error("Missing Atlas repository link")'
}
button() {
  agent-browser find role button click --name "$1" --exact
  [ "$1" != Close ] || agent-browser wait --fn '!document.querySelector("dialog")'
}
agent-browser open "${ATLAS_URL:-http://localhost:3000}"
agent-browser set viewport 1280 760
agent-browser wait --fn 'document.querySelector("canvas") && !document.querySelector("[role=status]")'
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="245" && !document.querySelector("img[title*=Cesium]")'
check_repo
agent-browser press p
check_repo
agent-browser focus '[aria-label="Walking speed"]'
agent-browser press ArrowRight
agent-browser wait --fn 'document.querySelector("[aria-label=\"Walking speed\"]").value==="2.3"'
button Close
agent-browser reload
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="245"'
button Settings
agent-browser wait --fn 'document.querySelector("[aria-label=\"Walking speed\"]").value==="2.3"'
button 'Restore defaults'
button Close
agent-browser wait --fn '!document.querySelector("dialog")'
agent-browser press h
agent-browser wait --fn 'document.querySelector("[aria-label=\"Show controls\"]")!==null'
check_repo
button 'Show controls'
button Environment
agent-browser fill 'input[type=date]' 1970-01-01
agent-browser fill 'input[type=time]' 05:30
agent-browser wait --fn 'document.querySelector("button[aria-label=Environment]").textContent.includes("05:30")'
agent-browser fill 'input[type=date]' 2026-03-20
agent-browser fill 'input[type=time]' 06:15
agent-browser wait --fn 'document.body.innerText.includes("Sun altitude -3°")'
button '600×'
agent-browser wait --fn 'Number(document.querySelector("[aria-label=\"Time of day\"]").value)>390 && document.querySelector("button[aria-label=Environment] .lucide-sun")!==null'
button Pause
agent-browser eval 'window.frozen=document.querySelector("input[type=time]").value'
button Close
button Environment
agent-browser eval 'if (document.querySelector("input[type=time]").value!==window.frozen) throw Error("Sky clock moved while paused")'
button 'Live time'
agent-browser fill 'input[type=date]' 2026-12-22
agent-browser fill 'input[type=time]' 12:18
agent-browser wait --fn 'document.body.innerText.includes("Sun altitude 54° · 180° S")'
agent-browser fill 'input[type=date]' 2026-06-21
agent-browser fill 'input[type=time]' 12:22
agent-browser wait --fn 'document.body.innerText.includes("Sun altitude 79° · 359° N")'
agent-browser wait 1000
agent-browser eval 'if(document.querySelector("[role=status]")) throw Error("Render failed during monsoon")'
agent-browser select '[aria-label="Season"]' Winter
button Close
agent-browser wait --fn '!document.querySelector("dialog")'
agent-browser press b
agent-browser wait --fn 'document.querySelector("[aria-label=\"Third-person flight\"]").getAttribute("aria-pressed")==="true" && performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas/pilot.glb"))'
agent-browser select '[aria-label="Flight level"]' 60
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="60"'
agent-browser press g
agent-browser wait --fn 'document.body.innerText.includes("Falling")'
agent-browser keydown e
agent-browser wait --fn 'document.body.innerText.includes("Hover")'
agent-browser keyup e
agent-browser press 3
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="245"'
button 'Third-person flight'
button Descend
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="193"'
button Walk
agent-browser wait --fn 'document.body.innerText.includes("1.7 m")'
agent-browser eval 'window.startPoint=document.querySelector(".font-mono").textContent'
agent-browser keydown w
agent-browser wait --fn 'document.body.innerText.includes("Path blocked") || document.querySelector(".font-mono").textContent!==window.startPoint'
agent-browser keyup w
agent-browser keydown c
agent-browser wait --fn 'document.body.innerText.includes("1.1 m")'
agent-browser keyup c
button 'Bengaluru'
button 'Agara Lake Trail'
agent-browser wait --fn 'document.body.innerText.includes("12.92015") && performance.getEntriesByType("resource").some(r=>r.name.endsWith("-near.glb"))'
button 'Bengaluru'
button 'Auto-rickshaw route'
agent-browser wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.includes("/atlas/fleet-") || r.name.endsWith("/atlas/rickshaw.glb"))'
button Environment
agent-browser select 'dialog label.grid select:not([aria-label])' Cloudy
button Close
agent-browser wait 1500
agent-browser wait --fn '!document.querySelector("dialog,[role=status]")'
button 'Bengaluru'
button 'Agara Lake · swim'
agent-browser wait --fn 'document.body.innerText.includes("Floating") && performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas/walker.glb"))'
agent-browser press b
agent-browser wait --fn 'document.querySelector("[aria-label=\"Third-person walking\"]").getAttribute("aria-pressed")==="false"'
agent-browser press v
agent-browser wait --fn '!document.querySelector("[role=status]") && document.querySelector("[data-altitude]")?.dataset.altitude==="270" && document.body.innerText.includes("12:22")'
agent-browser set viewport 667 320
agent-browser wait --fn 'Array.from(document.querySelectorAll("button")).every(b=>{const r=b.getBoundingClientRect();return !r.width || b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})'
agent-browser set viewport 390 844
button 'Bengaluru'
agent-browser fill 'input[type=search]' 'Agara Lake'
agent-browser wait 'button[data-hit="place"]'
button 'Agara Lake'
agent-browser wait --fn '!document.querySelector("dialog")'
agent-browser eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Resource failed")'
test -z "$(agent-browser errors)"
