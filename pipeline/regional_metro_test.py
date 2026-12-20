"""Validate station identity, access links, projected bounds and service geometry."""
import json
import sqlite3
import unittest

from regional_metro import BASE, CACHE, LINES, check, generate, match, project, snapshot


class MetroTests(unittest.TestCase):
    def test_station_identity(self):
        source = dict(name="Central Silk Board", code="SBJT")
        record = dict(id="a", name="Central Silk Board Metro Station", category="train_station")
        self.assertGreater(match(source, record, 20), 0)
        self.assertFalse(match(source, record, 220))
        for edits in [dict(category="hotel"), dict(id="metro-SBJT"),
                      dict(name="Central Silk Board Metro Station Entrance A"),
                      dict(name="Hongasandra Metro Station")]:
            self.assertFalse(match(source, {**record, **edits}, 5))

    def test_projection(self):
        self.assertEqual(project((77.64, 12.915)), (0, 0))
        with self.assertRaises(ValueError):
            project((12.915, 77.64))

    @unittest.skipUnless(CACHE.exists(), "No pinned metro snapshot in cache")
    def test_snapshot(self):
        db = sqlite3.connect((BASE/".atlas/places.sqlite").as_uri()+"?mode=ro", uri=True)
        try:
            network, additions = generate(snapshot(), db)
            check(network)
            for entry in additions:
                self.assertTrue(entry["sources"][0].startswith("OpenStreetMap/n"))
                self.assertTrue(entry["id"].startswith("metro-"))
            self.assertEqual(set(LINES), {r["source"] for r in network["routes"]})
            station = next(s for s in network["stations"] if s["code"] == "HSRL")
            self.assertEqual(station["lines"], ["Yellow"])
            self.assertLess(abs(station["x"] + 1474), 10)
            self.assertLess(abs(station["y"] + 472), 20)
            self.assertTrue(station["entrances"])
            place = db.execute("SELECT payload FROM sites WHERE id=?", (station["placeId"],)).fetchone()
            self.assertEqual(json.loads(place[0])["name"], "Bommanahalli Metro Station")
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()
