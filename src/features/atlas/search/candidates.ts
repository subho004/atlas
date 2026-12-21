import "server-only";
import { regionalBox } from "./plan";
import { tile } from "./normalize";
import { DatabaseSync } from "node:sqlite";
import { placeSchema, type PlaceRecord, type SearchRequest } from "./contracts";

let database: DatabaseSync | undefined;
function index() {
  if (!database) {
    database = new DatabaseSync(".atlas/places.sqlite", { readOnly: true });
    database.exec("PRAGMA query_only=ON; PRAGMA cache_size=-16384");
  }
  return database;
}

function expression(text: string) {
  // Only normalized letters, marks and digits enter MATCH. Keep digits whole.
  const terms = [...new Set(text.split(" "))].slice(0, 20);
  const clause = (word: string) =>
    '"' + word + '"' + (/^\p{N}+$/u.test(word) ? "" : "*");
  const parts = terms.map(clause).join(" AND ");
  const joined = text.replaceAll(" ", "");
  if (terms.length <= 1) return parts;
  const variants = ["(" + parts + ")", "label:" + clause(joined)];
  const numbers = terms.filter((t) => /^\p{N}+$/u.test(t));
  if (numbers.length && numbers.length < terms.length - 1) {
    const name = terms.filter((t) => !numbers.includes(t)).join("");
    variants.push(
      "(label:" +
        clause(name) +
        " AND " +
        numbers.map(clause).join(" AND ") +
        ")",
    );
  }
  return variants.join(" OR ");
}

function trigrams(text: string) {
  const letters = Array.from(text.replace(/[\s\p{N}]/gu, ""));
  const grams = new Set<string>();
  for (let i = 0; i <= letters.length - 3 && grams.size < 14; i++)
    grams.add('"' + letters.slice(i, i + 3).join("") + '"');
  return [...grams];
}

function region(bounds: number[]) {
  const [w, s, e, n] = bounds.map((v) => Math.floor(v / 1000));
  if ((e - w + 1) * (n - s + 1) > 36) return "";
  const tiles: string[] = [];
  for (let i = w; i <= e; i++)
    for (let j = s; j <= n; j++) tiles.push(tile(i * 1000, j * 1000));
  return "region:(" + tiles.join(" OR ") + ")";
}

export function candidates(request: SearchRequest, trace: boolean) {
  const { x, y, scope = "auto", bounds } = request;
  const db = index(),
    plans: string[] = [];
  const records = new Map<string, PlaceRecord>();
  let queries = 0;
  type Arg = number | string;
  function collect(sql: string, params: Arg[], limit = 240) {
    queries++;
    const args = [...params, limit];
    const query = sql + " LIMIT ?";
    if (trace)
      for (const row of db.prepare("EXPLAIN QUERY PLAN " + query).all(...args))
        plans.push(String(row.detail));
    for (const { id, payload } of db.prepare(query).all(...args)) {
      if (
        typeof id === "string" &&
        typeof payload === "string" &&
        !records.has(id)
      )
        records.set(id, placeSchema.parse(JSON.parse(payload)));
    }
  }
  const near = scope === "nearby";
  const box =
    scope === "view"
      ? bounds
      : scope === "district"
        ? [-2048, -2048, 2048, 2048]
        : near
          ? [x - 500, y - 500, x + 500, y + 500]
          : undefined;
  const within = box ? " AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?" : "";
  const limits = box ? [box[0], box[2], box[1], box[3]] : [];
  const d2 = "((x-?)*(x-?)+(y-?)*(y-?))";
  const focus = [x, x, y, y];
  const filter = within + (near ? " AND " + d2 + "<=250000" : "");
  const params = near ? [...limits, ...focus] : limits;

  function map() {
    if (request.building) {
      collect(
        "SELECT id,payload FROM sites WHERE building=? ORDER BY " + d2 + ",id",
        [request.building, ...focus],
        526,
      );
    } else if (near) {
      collect(
        "SELECT id,payload FROM geo CROSS JOIN sites ON sites.n=geo.n WHERE minX<=? AND maxX>=? AND minY<=? AND maxY>=?" +
          filter +
          " ORDER BY " +
          d2 +
          ",id",
        [x + 500, x - 500, y + 500, y - 500, ...params, ...focus],
        526,
      );
    }
  }
  function exact(text: string, raw: string) {
    collect(
      "SELECT id,payload FROM names CROSS JOIN sites ON sites.n=names.n WHERE compact IN (?,?)" +
        filter +
        " ORDER BY " +
        d2 +
        ",id",
      [text.replaceAll(" ", ""), "#" + raw, ...params, ...focus],
      526,
    );
  }
  function identity(id: string) {
    collect(
      "SELECT id,payload FROM sites WHERE (id=? OR building=? OR n IN (SELECT n FROM names WHERE compact=?))" +
        filter,
      [id, id, "#place/" + id, ...params],
      526,
    );
  }
  function prefix(text: string, local: boolean) {
    const words = expression(text);
    const camera = local ? regionalBox(request) : undefined;
    const area = camera
      ? region(camera)
      : local
        ? "region:hsr"
        : box
          ? region(box)
          : "";
    const query = area ? area + " AND (" + words + ")" : words;
    collect(
      "SELECT id,payload FROM terms CROSS JOIN sites ON sites.n=terms.rowid WHERE terms MATCH ?" +
        (camera ? " AND x BETWEEN ? AND ? AND y BETWEEN ? AND ?" : filter) +
        (local ? " ORDER BY " + d2 + ",id" : ""),
      [
        query,
        ...(camera ? [camera[0], camera[2], camera[1], camera[3]] : params),
        ...(local ? focus : []),
      ],
      local ? 300 : 360,
    );
  }
  function fuzzy(text: string) {
    const grams = trigrams(text);
    if (grams.length < 1) return;
    collect(
      "SELECT id,payload FROM fuzzy CROSS JOIN sites ON sites.n=fuzzy.rowid WHERE fuzzy MATCH ?" +
        filter +
        " ORDER BY fuzzy.rank",
      [grams.join(" OR "), ...params],
      100,
    );
  }
  return {
    records,
    plans,
    map,
    exact,
    identity,
    prefix,
    fuzzy,
    count: () => queries,
  };
}
