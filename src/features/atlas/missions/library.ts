import { create } from "zustand";
import { z } from "zod";
import { compile, parseDraft, fingerprint, verify, type Draft } from "./custom";
import { registry, isCustom } from "./session";
const key = "atlas.missions.v1";
const max = 40;
const envelope = z.strictObject({
  version: z.literal(1),
  mission: z.unknown(),
});
const stored = z
  .array(
    z.strictObject({
      id: z.string().regex(/^local-[a-f0-9-]{36}$/),
      draft: z.unknown(),
    }),
  )
  .max(max);
type Entry = { id: string; draft: Draft };
type Library = { items: Entry[]; error?: string };
export const useLibrary = create<Library>(() => ({ items: [] }));
let snapshot: string | null = null;

function register(items: Entry[], error?: string) {
  for (const id of registry.keys()) if (isCustom(id)) registry.delete(id);
  for (const { id, draft } of items) registry.set(id, compile(draft, id));
  useLibrary.setState({ items, error });
}
function check(items: Entry[], draft: Draft) {
  if (items.some((e) => fingerprint(e.draft) === fingerprint(draft)))
    throw Error("This route and its objectives are already saved.");
  if (
    items.some((e) => e.draft.title.toLowerCase() === draft.title.toLowerCase())
  )
    throw Error("Choose a different mission title.");
  if (items.length >= max) throw Error("Library full. Remove a mission first.");
}
export function restoreLibrary() {
  try {
    snapshot = localStorage.getItem(key);
    const items: Entry[] = [];
    for (const { id, draft } of stored.parse(JSON.parse(snapshot ?? "[]"))) {
      const d = parseDraft(draft);
      check(items, d);
      if (items.some((e) => e.id === id)) throw Error();
      items.push({ id, draft: d });
    }
    register(items);
  } catch {
    register(
      [],
      "Cannot read your saved library. Check browser storage. Your existing data has been left untouched.",
    );
  }
}
function persist(items: Entry[]) {
  if (useLibrary.getState().error) throw Error("Library unavailable.");
  const next = JSON.stringify(items);
  try {
    if (localStorage.getItem(key) !== snapshot) throw Error();
    localStorage.setItem(key, next);
  } catch {
    throw Error(
      "Could not save. Reload if another tab changed your library, or check browser storage.",
    );
  }
  snapshot = next;
  register(items);
}
export async function addMission(input: Draft, signal: AbortSignal) {
  const parsed = parseDraft(input);
  check(useLibrary.getState().items, parsed);
  const draft = await verify(parsed, signal);
  signal.throwIfAborted();
  const { items } = useLibrary.getState();
  check(items, draft);
  const id =
    "local-" +
    Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  persist([{ id, draft }, ...items]);
  return id;
}
export function removeMission(id: string) {
  persist(useLibrary.getState().items.filter((e) => e.id !== id));
}
export function entry(id?: string) {
  return id && isCustom(id)
    ? useLibrary.getState().items.find((e) => e.id === id)
    : undefined;
}
export function share(draft: Draft) {
  return JSON.stringify({ version: 1, mission: draft }, null, 2);
}
export async function decode(file: File) {
  if (file.size > 65536)
    throw Error("Choose a mission file smaller than 64 KB.");
  try {
    const { mission } = envelope.parse(JSON.parse(await file.text()));
    return parseDraft(mission);
  } catch {
    throw Error(
      "Invalid Atlas mission. Check the version, locations and objectives.",
    );
  }
}
