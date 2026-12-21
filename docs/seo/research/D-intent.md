# Search intent and route ownership

21 December 2026 · Content research

The [Atlas feature overview](../../../README.md) supports a city exploration and game audience. A [local community discussion about another city simulator](https://www.reddit.com/r/bangalore/comments/1xhg7yq/we_built_a_free_3d_bengaluru_you_can_walk_around/) illustrates how players describe walking, finding familiar areas and checking map fidelity. This is anecdotal. These query examples are hypotheses without volume or ranking estimates.

| Route  | Search need              | Example queries                                                           | Useful answer                                                                                                                     |
| ------ | ------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| /      | Find and launch a map    | Bengaluru 3D map, explore Bangalore in a browser                          | Identify Atlas and the city in the title and main heading. Explain fly and walk, with an immediate launch and a guide link.       |
| /      | Explore a familiar place | virtual walk Cubbon Park, fly over Whitefield                             | Give a short example of each mode. Distinguish geographic inputs from simulated activity.                                         |
| /guide | Learn to play            | how do I find my location in Atlas, how do I ride an auto in Bengaluru 3D | Explain place search, location readout, camera controls, available rides and mission discovery with a link back to the game.      |
| /guide | Understand the data      | is Atlas traffic live, how accurate are buildings                         | Explain source dates where known, incomplete coverage, inferred details and why the simulation cannot provide live travel advice. |

Prioritize the concise overview first (small effort), then a crawlable guide (moderate effort). This gives visitors answers even when WebGL cannot start. [Google's people-first content guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content) supports helping an existing audience achieve a specific goal. Avoid targeting property sales, cab booking and official transport schedules. Keep local examples in context. Only consider separate district pages when original district-specific material exists.

After release compare query groups and landing URLs in Search Console. Check whether players can reach the guide and return to the map on mobile. Revise terms using observed queries.
