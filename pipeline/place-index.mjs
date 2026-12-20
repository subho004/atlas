/** Materialize or refresh Atlas's local search database before Next starts. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { createReadStream, mkdirSync, readFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import {
  normalize,
  locationTerms,
  tile,
} from "../src/features/atlas/search/normalize.ts";
import { placeSchema } from "../src/features/atlas/search/contracts.ts";

const input = "data/places.ndjson.gz";
const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
const supplement = readFileSync("data/place-supplement.json", "utf8");
const metro = readFileSync("data/metro-places.json", "utf8");
const regional = readFileSync("data/regional-places.json", "utf8");
const revision =
  hash(readFileSync(input)) + hash(supplement) + hash(metro) + hash(regional);
const schema =
  hash(readFileSync(import.meta.filename)) +
  hash(readFileSync("src/features/atlas/search/normalize.ts")) +
  hash(readFileSync("src/features/atlas/search/contracts.ts"));

function setup(db) {
  db.exec(`
 DROP TABLE IF EXISTS names;
 DROP TABLE IF EXISTS sites;
 DROP TABLE IF EXISTS geo;
 DROP TABLE IF EXISTS terms;
 DROP TABLE IF EXISTS fuzzy;
 DROP TABLE IF EXISTS keys;
 CREATE TABLE keys(source TEXT,schema TEXT);
 CREATE TABLE sites(n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, building TEXT, x REAL,y REAL, payload TEXT NOT NULL);
 CREATE INDEX buildings ON sites(building) WHERE building IS NOT NULL;
 CREATE TABLE names(compact TEXT,n INTEGER,PRIMARY KEY(compact,n)) WITHOUT ROWID;
 CREATE INDEX name_ids ON names(n);
 CREATE VIRTUAL TABLE geo USING rtree(n, minX,maxX,minY,maxY);
 CREATE VIRTUAL TABLE terms USING fts5(label,facts,region,content='',contentless_delete=1,detail=column,tokenize='ascii',prefix='2 3');
 CREATE VIRTUAL TABLE fuzzy USING fts5(label,content='',contentless_delete=1,tokenize='trigram',detail=full);
 `);
}

function writer(db) {
  const existing = db.prepare("SELECT n,payload FROM sites WHERE id=?");
  const remember = db.prepare("INSERT INTO incoming VALUES(?)");
  const add = db.prepare(
    "INSERT INTO sites(id,building,x,y,payload) VALUES(?,?,?,?,?)",
  );
  const point = db.prepare("INSERT INTO geo VALUES(?,?,?,?,?)");
  const label = db.prepare("INSERT OR IGNORE INTO names VALUES(?,?)");
  const words = db.prepare(
    "INSERT INTO terms(rowid,label,facts,region) VALUES(?,?,?,?)",
  );
  const grams = db.prepare("INSERT INTO fuzzy(rowid,label) VALUES(?,?)");
  const erase = [
    "DELETE FROM terms WHERE rowid=?",
    "DELETE FROM fuzzy WHERE rowid=?",
    "DELETE FROM geo WHERE n=?",
    "DELETE FROM names WHERE n=?",
    "DELETE FROM sites WHERE n=?",
  ].map((q) => db.prepare(q));
  // Contentless FTS deletes can leave a 64-bit internal rowid in SQLite.
  // Statement.run() also returns that value for non-insert operations.
  for (const stmt of [...erase, remember, add, point, label, words, grams])
    stmt.setReadBigInts(true);
  const remove = (n) => {
    for (const stmt of erase) stmt.run(n);
  };
  function insert(line) {
    const raw = JSON.parse(line);
    const found = existing.get(raw.id);
    if (found?.payload === line) {
      remember.run(found.n);
      return 0;
    }
    if (found) remove(found.n);
    const p = placeSchema.parse(raw);
    const { x, y } = p;
    const n = add.run(p.id, p.building ?? null, x, y, line).lastInsertRowid;
    remember.run(n);
    point.run(n, x, x, y, y);
    const names = [
      ...new Set([p.name, ...p.aliases].map(normalize).filter(Boolean)),
    ];
    const compact = names.map((s) => s.replaceAll(" ", ""));
    for (const k of compact) label.run(k, n);
    // Prefix impossible in normalized text reserves exact source keys.
    for (const ref of [p.id, ...p.sources]) label.run("#" + ref, n);
    const district = Math.max(Math.abs(x), Math.abs(y)) <= 2048;
    const facts =
      normalize([p.category, p.subcategory].join(" ")) + " " + locationTerms(p);
    words.run(
      n,
      [...names, ...compact].join(" "),
      facts,
      (district ? "hsr " : "") + tile(x, y),
    );
    grams.run(n, compact.join(" "));
    return 1;
  }
  return { insert, remove };
}

async function stage(db) {
  db.exec(
    "PRAGMA busy_timeout=30000;PRAGMA temp_store=memory;PRAGMA cache_size=-65536; BEGIN IMMEDIATE;",
  );
  const exists = db
    .prepare("SELECT 1 FROM sqlite_master WHERE name='keys'")
    .get();
  const prev = exists && db.prepare("SELECT * FROM keys").get();
  if (prev?.source === revision && prev.schema === schema) {
    db.exec("COMMIT");
    return;
  }
  if (prev?.schema !== schema) setup(db);
  db.exec("CREATE TEMP TABLE incoming(n INTEGER PRIMARY KEY)");
  const { insert, remove } = writer(db);
  let changed = 0;
  const stream = createReadStream(input).pipe(createGunzip());
  for await (const line of createInterface({
    input: stream,
    crlfDelay: Infinity,
  }))
    changed += insert(line);
  const count = db
    .prepare("SELECT count(*) AS total FROM incoming")
    .get().total;
  if (!count) throw Error("Empty search release");
  const additions = JSON.parse(supplement);
  const stations = JSON.parse(metro);
  const towns = JSON.parse(regional);
  if (!Array.isArray(towns)) throw Error("Invalid regional supplement");
  if (!Array.isArray(stations)) throw Error("Invalid metro supplement");
  if (!Array.isArray(additions)) throw Error("Invalid place supplement");
  const collision = db.prepare(
    "SELECT 1 FROM sites JOIN incoming USING(n) WHERE id=?",
  );
  for (const record of [...additions, ...stations, ...towns]) {
    if (collision.get(record.id))
      throw Error("Duplicate place ID: " + record.id);
    changed += insert(JSON.stringify(placeSchema.parse(record)));
  }
  const stale = db
    .prepare("SELECT n FROM sites WHERE n NOT IN (SELECT n FROM incoming)")
    .all();
  for (const { n } of stale) remove(n);
  db.exec("DELETE FROM keys");
  db.prepare("INSERT INTO keys VALUES(?,?)").run(revision, schema);
  db.exec("COMMIT;PRAGMA optimize;");
  console.info(
    `action=places.stage outcome=ok rows=${count + additions.length} changed=${changed} removed=${stale.length}`,
  );
}
mkdirSync(".atlas", { recursive: true });
const db = new DatabaseSync(".atlas/places.sqlite");
try {
  await stage(db);
} finally {
  db.close();
}
