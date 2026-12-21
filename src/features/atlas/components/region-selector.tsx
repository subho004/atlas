import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { normalize } from "../search/normalize";
import { useAtlas } from "../store";
import { regions, type Anchor, type Region } from "./geography";
import { PlaceResult } from "./place-result";
import { PlaceResults } from "./place-results";

function viewpoint(
  region: Region,
  [label, id, x, y, landmark]: Anchor,
  overview = false,
) {
  return {
    id: "area:" + (overview ? region.id : id),
    x,
    y,
    name: overview ? region.name : label,
    category: overview ? "region" : "local_area",
    address: landmark,
    locality: overview ? "Bengaluru" : region.name,
    aliases: [],
    sources: ["Atlas place index/" + id],
    inScene: true,
    score: 0,
    distance: 0,
    reason: "Representative viewpoint",
  };
}

function compact(value: string) {
  return normalize(value).replaceAll(" ", "");
}

function Neighbourhood({ region, anchor }: { region: Region; anchor: Anchor }) {
  const [open, setOpen] = useState(false);
  const [label, , x, y] = anchor;
  return (
    <>
      <div className="flex items-center">
        <PlaceResult
          place={viewpoint(region, anchor)}
          area="neighbourhood"
          nameOnly={false}
        />
        <button
          className="tool px-2 text-mist"
          aria-label={"Places near " + label}
          title="Places within 500 m"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Search size={14} aria-hidden />
        </button>
      </div>
      {open && (
        <div className="ml-4 border-l border-white/10 pl-2">
          <p className="py-1 text-mist">Within 500 m of {anchor[4]}</p>
          <PlaceResults
            input={{ x, y, scope: "nearby", q: "" }}
            widen={() => setOpen(false)}
          />
        </div>
      )}
    </>
  );
}

function Group({
  region,
  areas,
  expanded,
  current,
}: {
  region: Region;
  areas: Anchor[];
  expanded: boolean;
  current?: string;
}) {
  const selected = current === "area:" + region.id;
  const [open, setOpen] = useState(expanded);
  const anchor = region.areas.find(([, id]) => id === region.overview);
  if (!areas.length || !anchor) return null;
  return (
    <div>
      <div className="flex items-center">
        <button
          className="tool grow scroll-mt-16 justify-start px-1 font-semibold aria-current:text-sun"
          aria-expanded={open}
          aria-current={selected ? "location" : undefined}
          onClick={() => setOpen(!open)}
        >
          <ChevronRight
            size={14}
            aria-hidden
            className={open ? "rotate-90 text-sun" : "text-mist"}
          />
          {region.name}
        </button>
        <PlaceResult
          place={viewpoint(region, anchor, true)}
          area="region"
          nameOnly={false}
        />
      </div>
      {open && (
        <div className="ml-2 border-l border-white/15 pl-2">
          {areas.map((a) => (
            <Neighbourhood key={a[1]} region={region} anchor={a} />
          ))}
        </div>
      )}
    </div>
  );
}

export function RegionSelector({ query }: { query: string }) {
  const current = useAtlas((s) => s.selectedPlace);
  const term = compact(query);
  const groups = regions
    .map((region) => {
      const name = compact(region.name);
      const matches =
        !term ||
        name.startsWith(term) ||
        normalize(region.name)
          .split(" ")
          .some((word) => word.startsWith(term));
      const areas = matches
        ? region.areas
        : region.areas.filter(
            ([label, , , , source]) =>
              compact(label).includes(term) || compact(source).includes(term),
          );
      const expanded = term
        ? !matches || name === term
        : areas.some(([, id]) => current?.id === "area:" + id);
      return { region, areas, expanded };
    })
    .filter((group) => group.areas.length);
  if (!groups.length) return null;
  return (
    <section data-regions aria-label="Bengaluru regions" className="text-xs">
      <h3 className="mb-1 font-semibold text-mist">
        Bengaluru
        {current?.id.startsWith("area:") && (
          <span className="text-sun"> · {current.name}</span>
        )}
      </h3>
      <div className="max-h-[min(48dvh,22rem)] overflow-y-auto">
        {groups.map(({ region, areas, expanded }) => (
          <Group
            key={region.id + term}
            region={region}
            current={current?.id}
            areas={areas}
            expanded={expanded}
          />
        ))}
      </div>
    </section>
  );
}
