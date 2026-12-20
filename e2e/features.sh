#!/bin/sh
# Run against a fresh scene so the suggested mission is still visible.
set -eu
export AGENT_BROWSER_SESSION="atlas-features-$$"
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130}"
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
for width in 320 375 390 640 680 767 768 1024 1440; do
  ab set viewport "$width" 844
  ab wait --fn 'Array.from(document.querySelectorAll("header button")).every(b => {
    const r = b.getBoundingClientRect()
    return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  })'
  ab find role button click --name Features --exact
  ab wait 'dialog[aria-label="Features"][open]'
  ab wait --fn 'document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth'
  ab fill 'dialog input[type=search]' 'radio'
  ab press Escape
  ab wait --fn '!document.querySelector("dialog")'
done
ab find role button click --name Features --exact
ab select 'dialog select' 'Move around'
ab find role button click --name 'Walk Explore on foot'
ab wait --fn 'document.body.innerText.includes("1.7 m")'
