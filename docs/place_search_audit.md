# Atlas place search audit

> These results describe the original Overture release. The current index also includes [supplemental pins](../data/README.md#supplemental-pins). Urban Vault 468 is now a positive test. Unsupported-number checks use 99999.

Baseline `af94eee` · 19 December 2026 · HSR Layout and the pinned Bengaluru crop

## Why the search failed

With the original server running, agent-browser opened HSR Layout and filled the search box with **Urban Vault 468**. The dialog reported no matching places. Removing the number yielded one Urban Vault label. Typing caused zero search requests. The old result is visible in the [baseline capture](visuals/places/baseline.jpg).

| Stage            | Evidence before this change                                                                                                                                                                                                                                                                | Consequence                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source selection | `pipeline/sources.py` downloaded a 77.62–77.66° E, 12.895–12.935° N subset from five themes. Local Parquet contained 30,139 buildings, 7,173 segments, 721 land-use features, 188 land features and 146 water features.                                                                    | Places and Addresses were absent. A business known only through a directory entry could never appear.                                                                   |
| Processing       | `pipeline/prepare.py` cropped to ±2,048 m and used a name-keyed dictionary, one representative point and primary labels shorter than 80 characters.                                                                                                                                        | Three different Urban Vault footprints survived the crop. Two disappeared from the label set. Multilingual forms, subtypes and identifiers were lost at the label step. |
| Published assets | `public/atlas/data.json` held 27,154 building rings, 6,370 road lines, 107 parks, 69 water polygons, 133 trees and 727 labels. Building IDs, heights and exterior rings were separate from names. `life.json` and `metro.json` drive simulation and contain no general business directory. | The only UI lookup keys were names. `src/features/atlas/data.ts` parsed each label as name, x and y.                                                                    |
| Database and API | This checkout had no running FastAPI project, SQL schema, search index, provider integration or lookup endpoint. The engineering guide describes a FastAPI convention.                                                                                                                     | There was no backend query plan to tune.                                                                                                                                |
| UI               | The former `components/places.tsx` concatenated six tours with the labels, used a lowercase substring test and sliced the first 15.                                                                                                                                                        | Literal spaces, joined names, punctuation, spelling, label order and truncation further constrained discovery.                                                          |

The source crop produced 3,012 named map features. The breakdown was 2,496 road segments, 301 buildings, 205 land-use polygons and 10 water features. These represent 728 distinct primary labels before the length cutoff. The long name of Shakuntala Devi International Institute of Management Sciences and PreUniversity was dropped entirely. The original render assets remain unchanged.

## What is known about the example

The old Overture building subset has three unnumbered **Urban Vault** footprints. Their representative east/north coordinates in metres are (−67.52, −651.05), (547.29, 100.51) and (558.67, 373.87). A separate **UrbanVault HSR Layout 1781** building is at (538.84, −0.37). None carries the number 468.

I checked the [pinned Places partition](https://stac.overturemaps.org/2026-12-16.0/places/place/00012/00012.json) across 77.44–77.77° E, 12.81–13.13° N. The subset has 224,478 point records, 9,846 within the scene. Each has one address object, sometimes incomplete. Checking names, aliases, brands, addresses including tenant references and websites produced no direct association between Urban Vault and 468. The separate Addresses theme had no overlapping HSR row groups in the checked partition. No raw OSM planet or local independent address register is configured.

| Source record                          | Evidence                                                                              | Disposition                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `91c605e4-af45-4b96-9370-15084d1ad804` | Urban Vault at 780 19th Main Road                                                     | Searchable by address                                                      |
| `4503b63c-2754-4f22-a966-e1bc4667061b` | Urban Vault at 1515, 1515, 19th Main Rd inside `d5083171-f79f-4086-9de3-4cb1816229b3` | One canonical point linked to the named building and OSM way w1089884352@2 |
| `20ed2736-7447-4371-b9b4-461e07a832bd` | Urban Vault 477 with a source address of 2381 25th Main Road                          | Preserve both fields without inferring their relationship                  |
| `7ea10673-d198-4255-8772-06ba91366706` | UrbanVault HSR Layout 1781                                                            | Number in a mapped building name                                           |
| `b8525b20-dfa9-408b-8666-08be9b870d86` | Axis Bank at No:468, 80ft Road, Koramangala                                           | Valid control for matching the same number against an unrelated business   |

A real-world location could exist without appearing in these records. Resolving it needs a source that links that branch name or verified address to coordinates. Neither an unnumbered footprint nor a nearby tenant is sufficient evidence. The new UI labels the related name matches explicitly and prevents Enter from automatically navigating to a substitute.

## Release reconciliation

Four contact-only labels were excluded. The remaining 224,474 business source IDs are preserved exactly once across 224,417 resolved businesses. Connected roads become 589 targets. Together with the polygons these form 1,105 mapped records. Fifty-five map records joined businesses. The result is **225,467 canonical places**, 10,894 in the scene, 7,855 aliases and 4,161 footprint links. The original data remains recoverable by source ID in the offline subsets. See the [release and contributor terms](../data/README.md).
