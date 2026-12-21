# URL decisions

| Path                                                                           | Baseline and decision                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| /                                                                              | Sole public page. Retain immediate game and self-canonical.              |
| /guide                                                                         | New static instructions, canonical without trailing slash.               |
| /?utm_source=… and fragments                                                   | Same world. Canonical root, no separate sitemap entry.                   |
| /index.html, /guide.html                                                       | Export aliases. Prefer extensionless links.                              |
| /api/v1/places                                                                 | Next only, JSON query or error, private no-store, exclude from indexing. |
| /robots.txt, /sitemap.xml                                                      | Discovery resources, never sitemap entries.                              |
| /_next/, /cesium/, /atlas/, /search-index/, /radio/, favicon and preview media | Public runtime files, not landing pages. Keep fetchable.                 |
| /404, arbitrary misses                                                         | Recovery only. Verify status and noindex.                                |

No dynamic place pages, pagination, account pages, faceted navigation or public user-authored mission URLs. Panel state stays inside the game.
