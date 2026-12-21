# Search evaluation

> These results describe the original Overture release. The current index also includes [supplemental pins](../data/README.md#supplemental-pins). Urban Vault 468 is now a positive test. Unsupported-number checks use 99999.

19 December 2026 · production Next server on localhost:3130 · Node 26.14.0 · Overture 2026-12-16.0

## Result

**20 of 21 positive targets were first. All 21 appeared in the top five.** Three negative variants of Urban Vault 468 returned labelled alternatives. The exact branch is missing from the checked sources and is excluded from positive recall. The sole second-place target was Art of Living International Centre. Another directory entry spelled “Center” normalizes identically and narrowly outranked it. I kept the fixed ground-truth ID.

The first dev benchmark put 18 positives first. Ranking full names ahead of longer branch descriptions when a house number matches, and preferring one edit over two, improved Axis Bank and Bannerghatta. Retaining full trigram positions also fixed an earlier all-zero SQLite rank that hid misspellings. The selection logic and index contain no business-specific exceptions.

## Reproduce

With the [production server running](place_search_implementation.md), use a fresh capture directory.

```sh
node e2e/place-benchmark.mjs
node e2e/place-coverage.mjs
sh e2e/place-search.sh /tmp/atlas-places-run
ATLAS_URL=http://localhost:3130 pnpm test:e2e
```

The [fixed-ID benchmark](../e2e/place-benchmark.mjs) uses real release records, one expected ID and canonical name per positive case, and a source-membership check for joined features. The origin is x=0, y=0 in automatic mode, with ten results. Each HTTP time includes the request through JSON parsing, without browser debounce. SQL counts include retrieval statements only. Recall@k counts positives whose target occurs within k. MRR@10 averages reciprocal rank with zero for a miss. Duplicate rate counts repeated canonical IDs, original place IDs or normalized names at identical coordinates within one results page. It does not flag two branches with similar names on different streets.

| Query                                  | Expected                           | Rank or check | HTTP ms | SQL queries | Duplicate rate |
| -------------------------------------- | ---------------------------------- | ------------: | ------: | ----------: | -------------: |
| Urban Vault 477                        | Urban Vault 477                    |             1 |    26.3 |           3 |           0.0% |
| urbanvault477                          | Urban Vault 477                    |             1 |     2.4 |           3 |           0.0% |
| 1781 vault urban                       | UrbanVault HSR Layout 1781         |             1 |    19.1 |           4 |           0.0% |
| Urban Vault 1515                       | Urban Vault                        |             1 |     3.2 |           3 |           0.0% |
| Urban Vault 780                        | Urban Vault                        |             1 |     4.0 |           3 |           0.0% |
| Axis Bank 468                          | Axis Bank                          |             1 |     6.4 |           3 |           0.0% |
| Cafe579                                | Cafe 579                           |             1 |     3.9 |           3 |           0.0% |
| MK Ahmed grocery                       | MK Ahmed                           |             1 |     5.3 |           3 |           0.0% |
| ನಾರಾಯಣ ಆಸ್ಪತ್ರೆ                           | Narayana Multispeciality Hospital  |             1 |     4.2 |           3 |           0.0% |
| ೧೭ನೇ ಅಡ್ಡ ರಸ್ತೆ                           | 17th Cross Road                    |             1 |     4.0 |           3 |           0.0% |
| HSR layout bda comp                    | HSR Layout BDA Complex             |             1 |     7.4 |           2 |           0.0% |
| Madiwala Kere                          | Madiwala Lake                      |             1 |     2.9 |           3 |           0.0% |
| Nandni Milk Shop                       | Nandini Milk Shop                  |             1 |    40.3 |           4 |           0.0% |
| Agrawla Sweets                         | Agrawal Sweets                     |             1 |    23.2 |           4 |           0.0% |
| Sri Primus Apt                         | Sree Primus Apartments             |             1 |     5.9 |           3 |           0.0% |
| Adamas Tech Consulting Private Limited | Adamas Tech Consulting Pvt. Ltd.   |             1 |     7.7 |           3 |           0.0% |
| Lalbagh Botanical Garden Gate 3        | Lalbagh Botanical Garden Gate 3    |             1 |     6.4 |           3 |           0.0% |
| Bengaluru Palace                       | Bangalore Palace                   |             1 |    29.4 |           2 |           0.0% |
| Whitefield Railway Station             | Whitefield Railway Station         |             1 |     3.0 |           3 |           0.0% |
| Art of Living Intl Ctr                 | Art of Living International Centre |             2 |    12.0 |           3 |           0.0% |
| Bannerghata Biological Park            | Bannerghatta Biological Park       |             1 |    38.8 |           4 |           0.0% |
| Urban Vault 468                        | Number fallback                    |          Pass |    13.8 |           7 |           0.0% |
| UrbanVault-468                         | Number fallback                    |          Pass |    13.3 |           7 |           0.0% |
| urbanvault468                          | Number fallback                    |          Pass |    13.2 |           7 |           0.0% |

21 positive cases · Recall@1 95.2% · Recall@5 100.0% · Recall@10 100.0% · MRR@10 0.976

Number fallback checks 3/3

24 serial requests · p50 6.4 ms · p95 38.8 ms · 86 SQL queries · duplicate rate 0.0% (0/82)

## Coverage and latency

The [coverage sweep](../e2e/place-coverage.mjs) queried all **727 original labels** through the final API. Each returned an in-scene exact name or alias at rank 1. Recall@1/5/10 was 100%, MRR@10 was 1.000. It took 7.066 seconds with 1,992 SQL statements, median 2.86 ms, p95 39.06 ms and maximum 66.75 ms. The independent reviewer also measured 727/727 after adjusting in-scene tie breaking, up from 718/727. This measures label preservation. It cannot prove which same-name branch a person intended.

These are serial measurements on a local development machine with an existing index. The first HTTP request can include connection setup. They do not establish concurrent production capacity, device-specific performance or complete city coverage. The server uses synchronous SQLite. Monitor event-loop delay and p95 under expected deployment traffic before scaling.

## Index and release checks

| SQLite plan inspected | Observed path                                                               |
| --------------------- | --------------------------------------------------------------------------- |
| Compact key           | `SEARCH names USING PRIMARY KEY (compact=?)` then sites integer primary key |
| Word postings         | `SCAN terms VIRTUAL TABLE INDEX 0:M3` then sites integer primary key        |
| Ranked trigrams       | `SCAN fuzzy VIRTUAL TABLE INDEX 32:M1` then sites integer primary key       |
| Map point             | `SCAN geo VIRTUAL TABLE INDEX 2:B0D1B2D3` then sites integer primary key    |
| Building              | `SEARCH sites USING INDEX buildings (building=?)`                           |
| UUID                  | Multi-index OR over ID, building and preserved place source key             |

SQLite labels virtual index access SCAN. The representative lookups above do not scan the base sites table. Broad prefix matching can still traverse many postings. A review query for “road” in a 200 m square took about 109–119 ms before filtering by indexed tiles. A follow-up measured 6.6 ms.

A fresh local stage took 8.53 seconds and an unchanged stage 0.12 seconds. A separate copy had one record changed and one removed, then both restored. The final sites, R*Tree, word and trigram counts were all 225,467 and `PRAGMA quick_check` returned ok. This caught a 64-bit FTS row-ID handling error during deletion. The writer now reads write-statement results as big integers.

Two passes of the offline generator produced identical compressed output. Python tests verify all released IDs are unique, coordinates are finite, legacy names survive and all building links land within 1 cm of their published footprint. A review identified duplicate supplier records with different subtypes. Eight additional merges passed strict identity, address and location checks. Conflicting addresses remain separate. Some same-name representations may still be duplicates, for example the Aston Service Apartments footprint and a directory point about 13 m away. A geometric or phone-only merge could erase legitimate tenants or branches.

## Browser evidence

| Check                                                                                                    | Observed                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Before](visuals/places/baseline.jpg) and [after](visuals/places/related.jpg)                            | Desktop shows six related Urban Vault results with an explicit unsupported-number warning. The hyphenated and fully joined variations follow the same path.                                                                                                  |
| [Fly](visuals/places/fly.jpg) and [roof pick](visuals/places/picked.jpg)                                 | Selecting 1515 moves the camera to the expected stand-off at 12.91280° N, 77.64497° E. Clicking the highlighted roof after dismissing the card recovers the same place and displays height provenance.                                                       |
| [Visible map](visuals/places/view.jpg)                                                                   | The projected bounds narrow the branch list to three results after the flight.                                                                                                                                                                               |
| [Walk](visuals/places/walk.jpg)                                                                          | A dropped letter in Nandini resolves to the shop. An initial landing faced a wall at close range. A short sightline check moved the final view to an open verge.                                                                                             |
| [Tablet](visuals/places/kannada.jpg)                                                                     | At 820 × 1024, a district-only Whitefield search yielded no results. Widening to Bengaluru found it. A Kannada alias selected Narayana Multispeciality Hospital and highlighted its footprint.                                                               |
| [Partial](visuals/places/partial.jpg), [city](visuals/places/city.jpg) and [map](visuals/places/map.jpg) | At 390 × 844, a prefix found HSR Layout BDA Complex. Whitefield Railway Station was outside this earlier build. It is now [inside the 3D map](bengaluru_quality_tracker.md). Selecting a map point returned ten nearby records, then twenty after Show more. |

The production agent-browser run reported no page errors or console messages. The mobile resource check found no HTTP errors. The existing exploration smoke test also passed after waiting for the debounced Agara Lake result. These are Chromium viewport tests. Physical mobile browsers and Safari were not tested.

## Other checks

The production build, lint, formatting, type checks, 308 Vitest tests, 109 Python tests and dependency audit passed. Independent review covered supplier duplicates, geographic filtering, mixed district/PIN searches, house numbers versus street widths, ID retrieval, full-label coverage and query plans. Further regression tests cover slash-separated names and lookup of a merged-away UUID.
