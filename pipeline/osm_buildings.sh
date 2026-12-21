set -eu
bbox=12.69287,77.33810,13.35926,77.94190
fetch(){
  curl --compressed --max-time 240 -fsSL --user-agent 'Atlas data research' --data-urlencode "data=$1" https://maps.mail.ru/osm/tools/overpass/api/interpreter -o "$2"
}
fetch "[out:json][timeout:40];(way[\"building\"][\"height\"]($bbox);way[\"building\"][\"building:levels\"]($bbox););out tags geom;" m-heights.json
fetch "[out:json][timeout:30];way[\"building\"]($bbox)(newer:\"2026-12-01T00:00:00Z\");out tags geom;" recent.json
