import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { describe, it, expect } from "vitest";
import records from "./catalogue.json";
import {
  catalogue,
  channels,
  filterChannels,
  readCatalogue,
  streamUrl,
  credit,
} from "./catalogue";

const now = Date.UTC(2026, 11, 19);
const song = records.find((a) => a.id === "easy-lemon")!;
describe("radio rights manifest", () => {
  it("matches every bundled recording and separates the generated soundscape", () => {
    expect(readCatalogue(records, now)).toEqual(records);
    expect(catalogue).toEqual(records);
    for (const item of channels) {
      expect(item.kind).toBe("track");
      const audio = readFileSync("public" + item.asset);
      expect(createHash("sha256").update(audio).digest("hex")).toBe(
        item.sha256,
      );
    }
    expect(credit(channels.find((a) => a.id === song.id)!)).toContain(
      "Easy Lemon · Kevin MacLeod",
    );
  });
  it("lists every music asset and includes the exact credits", () => {
    const credits = readFileSync("public/radio/provenance.txt", "utf8");
    expect(
      readdirSync("public/radio")
        .filter((file) => file.endsWith(".mp3"))
        .sort(),
    ).toEqual(channels.map((t) => t.asset?.split("/").at(-1)).sort());
    for (const item of channels) {
      if (item.attributionRequired) expect(credits).toContain(item.attribution);
      if (item.provider === "catalogue")
        expect(credits).toContain(item.sourceUrl);
    }
  });
  it("rejects insufficient permissions even for working media", () => {
    for (const entry of [
      { commercial: false },
      { download: false },
      { modification: false },
      { attribution: "missing" },
      { applicationPlayback: false },
      { verification: "unverified" },
      { expiresAt: new Date(now).toISOString() },
      { distribution: false },
      { attributionRequired: false },
      { licence: "CC BY-NC 4.0" },
      { licenceUrl: "https://example.org/" },
      { asset: "/other.mp3" },
      { sha256: undefined },
      { artist: " " },
      { technical: "failed" },
    ]) {
      expect(
        readCatalogue([{ ...song, technical: "tested", ...entry }], now),
      ).toEqual([]);
    }
    expect(readCatalogue([song, song], now)).toHaveLength(1);
  });
  it("requires specific evidence and a playback test to allow a live source", () => {
    const station = {
      ...song,
      provider: "station",
      kind: "live",
      distribution: false,
      asset: "https://example.org/audio.mp3",
      technical: "tested",
      licenceUrl: "https://example.org/rights",
      sourceUrl: "https://example.org/",
    };
    expect(readCatalogue([station], now)).toHaveLength(0);
    const reviewed = { ...station, licence: "Direct station agreement" };
    expect(readCatalogue([reviewed], now)).toHaveLength(1);
    expect(
      readCatalogue([{ ...reviewed, technical: "pending" }], now),
    ).toHaveLength(0);
  });
  it("combines genre, country, language and category filters with favourites", () => {
    expect(
      filterChannels("original INDIA instrumental jazz", ["terrace"], true).map(
        (a) => a.id,
      ),
    ).toEqual(["terrace"]);
    expect(filterChannels("kevin", ["terrace"], true)).toEqual([]);
  });
  it("rejects local, credentialed, playlist and insecure URLs", () => {
    for (const url of [
      "https://127.1",
      "https://[::1]",
      "https://localhost",
      "https://router.local",
      "javascript:alert(1)",
      "http://example.org",
      "https://u:p@example.org/",
      "https://example.org/live.m3u8?v=1",
      "file:///a.ogg",
      "/radio/song.mp3",
    ]) {
      expect(streamUrl(url)).toBeUndefined();
    }
    expect(streamUrl(" https://stream.example.org/music ")).toBe(
      "https://stream.example.org/music",
    );
  });
});
