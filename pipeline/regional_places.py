"""Select named settlements and airports from the GeoNames India release."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile
from regional_source import ROOT, STEP

DIGEST = "799543afb18b9ed21bf360e7a1c1c4257b4d6131017ec6114e8174641f3b6641"


def place(row):
    uid, label, name, aliases, lat, lon, _, kind, _, _, state = row[:11]
    x,y = round((float(lon)-77.64)*108540,2),round((float(lat)-12.915)*110640,2)
    if state!="19" or not (-16*STEP<=x<16*STEP and -12*STEP<=y<24*STEP):
        return
    if kind!="AIRP" and not (kind=="PPL" and (int(row[14])>=5000 or name=="Nandigunda")):
        return
    names = [label]+aliases.split(",")
    # The settlement near the approach does not identify the summit.
    names = [n for n in names if n and n not in (name,"Nandi Hills") and
             (n==label or n.isascii() or any('\u0c80'<=c<='\u0cff' for c in n))]
    return dict(id="geonames-"+uid,name=name,aliases=list(dict.fromkeys(names))[:20],
                category="airport" if kind=="AIRP" else "settlement",x=x,y=y,
                address="",locality="Karnataka",sources=["GeoNames/"+uid],updated=row[18])


if __name__=="__main__":
    source = ROOT/"IN.zip"
    if sha256(source.read_bytes()).hexdigest()!=DIGEST:
        raise ValueError("Review GeoNames source changes before updating the pinned release")
    with ZipFile(source) as archive, archive.open("IN.txt") as file:
        records = [p for line in file if (p:=place(line.decode().rstrip("\n").split("\t")))]
    Path("data/regional-places.json").write_text(json.dumps(records,indent=2,ensure_ascii=False)+"\n")
