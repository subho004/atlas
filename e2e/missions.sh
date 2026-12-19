#!/bin/sh
# Drive public controls. Read the profile for assertions only.
set -eu
export AGENT_BROWSER_SESSION="atlas-missions-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; }
ready(){ ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'; }
doneWith(){ ab wait --fn "JSON.parse(sessionStorage.getItem('atlas.discovery')||'{}').completed?.includes('$1')"; }
open(){ ab open "${ATLAS_URL:-http://localhost:3130/}"; ready; }
trap 'ab close >/dev/null' EXIT
open
ab press n
button 'Start A change of perspective'
ab wait --fn '!document.querySelector("dialog[open]")'
ab press b
doneWith lens
ab press n
button 'Start A name on the map'
ab wait --fn '!document.querySelector("dialog[open]")'
ab press m
ab fill 'input[type=search]' urbanvault477
ab wait '[data-hit="place"]'
button 'Urban Vault 477'
doneWith find
ab press n
button 'Start First footsteps'
ab wait --fn '!document.querySelector("dialog[open]")'
ab reload
ready
ab press n
button 'Abandon mission'
ab eval 'const p=JSON.parse(sessionStorage.getItem("atlas.discovery")); if(p.active||p.completed.length!==2)throw Error("Session mismatch")'
ab errors
ab close
open
ab press n
ab eval 'if(JSON.parse(sessionStorage.getItem("atlas.discovery")||"{}").completed?.length)throw Error("Progress leaked across sessions")'
