#!/bin/sh
# Check every local recording with the real Atlas receiver, including overlapping decks.
set -eu
export AGENT_BROWSER_SESSION="atlas-playlists-$$"
ab(){ agent-browser "$@"; }
btn(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
ab wait '[aria-label="Radio"]'
ab eval "$(cat e2e/radio-probe.js)"
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.name.includes("/radio/")))throw Error("Unexpected preload")'
btn Radio
btn 'Play radio'
ab wait --fn 'audioSample().time>.5 && audioSample().outputs[0].rms>0'
ab eval 'gc(); audioSample()'
btn 'Next track'
ab wait --fn 'audioSample().count===2 && audioSample().time>.08'
ab eval 'audioSample()'
ab wait --fn 'audioSample().count===1'
btn 'Previous track'
ab wait --fn 'audioSample().count===1 && audioSample().time>.4'
ab eval 'window.beforeEnd=audioSample().asset;seekNearEnd()'
ab wait --fn 'audioSample().asset!==beforeEnd && audioSample().time>.2 && audioSample().count===2'
ab wait --fn 'audioSample().count===1 && audioSample().outputs[0].rms>0'
btn 'Station playlist'
btn 'Play Canopy on Canopy FM by Atlas'
# Stop each batch within the browser command timeout.
stations=$(node -p 'new Set(require("./src/features/atlas/radio/catalogue.json").filter(t=>t.kind==="track").map(t=>t.station)).size')
for i in $(seq 0 $((stations-1))); do
  list=$(node -p "const rows=require('./src/features/atlas/radio/catalogue.json').filter(t=>t.kind==='track');JSON.stringify(rows.filter(t=>t.station===[...new Set(rows.map(a=>a.station))][$i]).map(({station,title,asset})=>({station,title,asset})))")
  ab eval "(async()=>{const tracks=$list;"'
    const choose=name=>{
      const el=Array.from(document.querySelectorAll("[data-radio-open] button")).find(b=>b.ariaLabel===name);
      if(!el) throw Error(name);
      el.click()
    };
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    choose("Tune to "+tracks[0].station);
    const results=[];
    for(const [index,t] of tracks.entries()){
      if(index) choose("Next track");
      let ok=false;
      for(let j=0;j<60;j++){
        await wait(60);
        const a=audioSample();
        if(a.count>2||a.status==="error") throw Error(t.title+" failed");
        if(a.status==="playing"&&a.time>.3&&a.outputs[0].rms>0&&document.querySelector("[data-radio-open]").innerText.includes(t.title)&&a.asset===t.asset){
          ok=true; results.push(t.title);break
        }
      }
      if(!ok) throw Error("Failed to confirm "+t.title+JSON.stringify(audioSample()));
    }
    return results
  })()'
done
ab wait 1500
ab eval 'gc();audioSample()'
ab eval 'if(audioSample().count!==1||audioSample().retained>4)throw Error("Retained decoders")'
btn 'Shuffle tracks'
btn 'Recently played'
ab eval 'if(document.querySelectorAll("button[aria-label^=\"Play \"][aria-label*=\" on \"]").length!==12)throw Error("History length")'
ab reload
ab wait '[aria-label="Radio"]'
btn Radio
ab wait --fn 'document.querySelector("[aria-label=\"Shuffle tracks\"]").getAttribute("aria-pressed")==="true" && !!document.querySelector("[data-playback=off]")'
ab errors
