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
ab press m
ab find role button click --exact --name 'Show Bengaluru'
ab wait '[aria-label="Metro station"]'
ab select '[aria-label="Metro station"]' BIET
ab screenshot "$out/lines.png"
ab click '[data-place-id="metro-BIET"]'
ab wait --fn 'document.body.innerText.includes("mapped entrances") && document.body.innerText.includes("77.47281")'
ab click '[aria-label="Place details"] summary'
ab screenshot "$out/doors.png"
ab click '[data-place-id="node/12319830846"]'
ab wait --fn 'document.body.innerText.includes("Madavara · Entrance A") && document.body.innerText.includes("77.47234")'
ab eval 'document.body.innerText.slice(0,450)'
ab screenshot "$out/door.png"
ab errors
