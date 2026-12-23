#!/bin/sh
# Verify pointer routing at the actual rendered centres, including SVG children.
set -eu
out="${1:?Supply a fresh capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-ride-hud-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
world(){
  ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
  button Walk
  ab wait --fn 'document.body.innerText.includes("1.7 m")'
  button Bengaluru
  button 'Outer Ring Road · buses'
  ab wait 1800
  button Environment
  ab fill 'input[type=date]' 2026-12-18
  ab fill 'input[type=time]' 08:35
  ab select 'dialog label.grid select:not([aria-label])' Clear
  button Replay
  button Close
  ab wait '[aria-label="City Intelligence"]'
  ab wait '[aria-label="Enter vehicle"]'
}
targets(){
  ab eval '(()=>{const labels=["Enter vehicle","Enter auto","Hail auto","Exit vehicle","Hold to brake","Choose destination","Cancel route"];
    const actions=[...document.querySelectorAll("button")].filter(b=>labels.includes(b.ariaLabel));
    if(!actions.length)throw Error("No ride offered");
    for(const b of actions){
      const r=b.getBoundingClientRect();
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      if(!b.contains(hit)) throw Error(innerWidth+" px "+b.ariaLabel+" hit "+hit?.closest("button")?.ariaLabel);
    }
    return [innerWidth,...actions.map(b=>b.ariaLabel)]})()'
}
sweep(){
  for width in 320 390 640 768 840 1280 1440;do
    ab set viewport "$width" 800
    ab wait 100
    targets
    if [ "$width" = 320 ] || [ "$width" = 1280 ]; then ab screenshot "$out/$1-$width.png"; fi
    if [ "$2" = ride ];then button 'Hold to brake'; fi
  done
}
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
world
targets
button 'Enter vehicle'
ab wait '[aria-label="Exit vehicle"]'
ab keydown s
sweep onboard ride
button 'City Intelligence'
ab wait '[aria-label="Map layer"]'
ab set viewport 320 800
targets
button Explore
button Radio
sweep listening ride
ab keyup s
button 'Exit vehicle'
ab wait --fn '!document.querySelector("[aria-label=\"Exit vehicle\"]")'
sweep outside walk
button 'Minimize radio'
sweep boarding walk
button 'Third-person walking'
ab keydown w
ab keydown Shift
ab wait 400
ab press Space
ab keyup Shift
ab keyup w
ab wait 180
ab screenshot "$out/jump.png"
ab eval 'const camera=document.querySelector("[aria-label=\"Third-person walking\"]");if(camera?.ariaPressed!=="true")throw Error("Space toggled camera")'
ab focus '[aria-label="Face north"]'
ab press Tab
ab press Space
ab eval 'if(document.activeElement?.ariaLabel!=="Third-person walking"||document.activeElement.ariaPressed!=="false")throw Error("Keyboard activation failed")'
ab errors
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
