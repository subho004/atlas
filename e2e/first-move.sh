#!/bin/sh
# Verify first movement clears an optional mission hint on desktop and phone.
set -eu
out=${1:?Fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION=first-move-$$
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
for width in 390 1280;do
 ab open "${ATLAS_URL:-http://localhost:3130/}"
 ab set viewport "$width" 844
 ab reload
 ab wait '[aria-label="Dismiss suggestion"]'
 ab screenshot "$out/$width-before.jpg"
 ab keydown w
 ab wait --fn '!document.querySelector("[aria-label=\"Dismiss suggestion\"]")'
 ab keyup w
 ab screenshot "$out/$width-after.jpg"
 ab find role button click --exact --name Walk
 ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Walk" && b.ariaPressed==="true")'
 ab wait 1800
 ab press m
 ab wait '[aria-label="Search Bengaluru places"]'
 test -z "$(ab errors)"
 ab close
done
