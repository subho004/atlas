import { z } from "zod";
import records from "./catalogue.json";

const text = z.string().trim().min(1);
const local = z.string().regex(/^\/radio\/[a-z0-9-]+\.(mp3|m4a|ogg|wav|opus)$/);
const domain = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

// Direct browser playback only. No credentials, literal IPs or local hosts.
export function streamUrl(input: string) {
  if (!input.trim() || input.length > 2048) return;
  try {
    const url = new URL(input.trim());
    if (
      url.protocol !== "https:" ||
      url.username ||
      /\.(m3u8?|pls|mpd)$/i.test(url.pathname) ||
      url.password ||
      !domain.test(url.hostname) ||
      /\.(localhost|local|internal|lan|home|arpa)$/.test(url.hostname) ||
      url.origin === globalThis.location?.origin
    )
      return;
    return url.href;
  } catch {
    return;
  }
}
const external = z.string().refine((s) => Boolean(streamUrl(s)));
const notice = z.literal("/radio/provenance.txt");
const schema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,48}$/),
  provider: z.enum(["original", "catalogue", "station"]),
  kind: z.enum(["track", "ambience", "live"]),
  station: text,
  fm: z
    .object({ city: text, khz: z.int().min(87500).max(108000).multipleOf(100) })
    .optional(),
  title: text,
  artist: text,
  genre: text,
  country: text,
  language: text,
  asset: z.string().nullable(),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  sourceUrl: z.union([local, notice, external]),
  licence: text,
  licenceUrl: z.union([notice, external]),
  commercial: z.literal(true),
  applicationPlayback: z.literal(true),
  distribution: z.boolean(),
  attributionRequired: z.boolean(),
  attribution: text,
  download: z.boolean(),
  modification: z.boolean(),
  originalSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  changes: text,
  restrictions: text,
  verification: z.literal("verified"),
  verifiedOn: z.iso.date(),
  expiresAt: z.iso.datetime().nullable(),
  technical: z.enum(["pending", "tested", "failed"]),
});
export type Approved = z.infer<typeof schema>;
export type Personal =
  | { provider: "fm"; khz: number; title: string }
  | {
      provider: "file" | "custom";
      khz?: number;
      market?: string;
      url: string;
      title: string;
    };
export type Selection = Approved | Personal;
export function personal(item: Selection): item is Personal {
  return (
    item.provider === "file" ||
    item.provider === "custom" ||
    item.provider === "fm"
  );
}
export function authorised(item: Approved, now: number) {
  return !item.expiresAt || Date.parse(item.expiresAt) > now;
}

// This is a reviewed allowlist, never populated from discovery or user input.
// A successful playback probe alone cannot change a rights decision.
export function readCatalogue(input: unknown, now: number) {
  const approved: Approved[] = [];
  if (!Array.isArray(input)) return approved;
  const ids = new Set<string>();
  for (const value of input) {
    const result = schema.safeParse(value);
    if (!result.success) continue;
    const a = result.data;
    if (!authorised(a, now) || a.technical === "failed" || ids.has(a.id))
      continue;
    if (a.provider === "station") {
      if (
        a.kind !== "live" ||
        a.licence !== "Direct station agreement" ||
        a.distribution ||
        a.technical !== "tested" ||
        !a.asset ||
        !streamUrl(a.asset) ||
        !streamUrl(a.licenceUrl) ||
        !streamUrl(a.sourceUrl) ||
        !a.attributionRequired
      )
        continue;
    } else {
      if (
        a.fm ||
        !a.distribution ||
        !a.download ||
        !a.modification ||
        a.kind === "live"
      )
        continue;
      if (a.kind === "ambience") {
        if (
          a.provider !== "original" ||
          a.id !== "city" ||
          a.asset !== null ||
          a.expiresAt !== null
        )
          continue;
      } else if (!a.sha256 || !local.safeParse(a.asset).success) continue;
      if (a.provider === "original") {
        if (
          a.licence !== "Atlas original" ||
          a.licenceUrl !== notice.value ||
          a.sourceUrl !== (a.asset ?? notice.value)
        )
          continue;
      } else {
        if (!streamUrl(a.sourceUrl)) continue;
        if (a.licence === "CC BY 4.0") {
          if (
            a.licenceUrl !== "https://creativecommons.org/licenses/by/4.0/" ||
            !a.attributionRequired ||
            ![a.artist, a.title, a.sourceUrl, a.licenceUrl, a.changes].every(
              (value) => a.attribution.includes(value),
            )
          )
            continue;
        } else if (
          a.licence !== "CC0 1.0" ||
          a.licenceUrl !== "https://creativecommons.org/publicdomain/zero/1.0/"
        )
          continue;
      }
    }
    ids.add(a.id);
    approved.push(a);
  }
  return approved;
}
export const catalogue = readCatalogue(records, 0);
export const channels = catalogue.filter((a) => a.kind !== "ambience");
export const city = catalogue.find((a) => a.kind === "ambience");

export function credit(a: Approved) {
  return a.provider === "station" ? a.artist : a.title + " · " + a.artist;
}
export const categories = {
  original: "Atlas originals",
  catalogue: "Licensed music",
  station: "Live radio",
};
export function filterChannels(
  search: string,
  favourites: string[],
  only: boolean,
  stations: Approved[] = channels,
) {
  const terms = search.trim().toLowerCase().split(/\s+/);
  return stations.filter((a) => {
    const haystack = [
      a.station,
      a.artist,
      a.title,
      a.genre,
      a.country,
      a.language,
      categories[a.provider],
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!only || favourites.includes(a.id)) &&
      terms.every((t) => haystack.includes(t))
    );
  });
}

// A station keeps its first catalogue ID across track changes and filtered views.
export function stationId(track: Approved) {
  return (
    channels.find((item) => item.station === track.station)?.id ?? track.id
  );
}
export function stationHeads(items: Approved[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.station)) return false;
    seen.add(item.station);
    return true;
  });
}
