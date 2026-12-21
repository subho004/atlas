# C · AI discovery and answer quality

Reviewed 21 December 2026. Publish a short, accessible explanation on the launch page and link to a static guide. A visitor or retrieval system should be able to establish what Atlas does before the WebGL scene is ready.

## What the providers document

- [Google Search Central](https://developers.google.com/search/docs/appearance/ai-features) describes retrieval from the Search index. Check indexing, snippet eligibility and inclusion in Search generative AI features in Search Console. Extra AI markup is unnecessary. [Google-Extended](https://developers.google.com/crawling/docs/google-extended) covers other Google AI uses including grounding and model development. Check that tradeoff separately from Google Search.
- [Microsoft's AI Performance report](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) covers citations in Copilot, Bing AI summaries and selected partner integrations. After verification, compare cited URLs and [grounding query themes](https://blogs.bing.com/webmaster/2026/10/introducing-topics-portfolio-beta-in-ai-performance/) with the guide topics. A citation count cannot measure click-through or placement on its own.
- [OpenAI](https://developers.openai.com/api/docs/bots), [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) and [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) document separate discovery and user-requested retrieval paths. Apply the [crawler policy](H-crawlers.md). Successful retrieval alone cannot predict citations.

## Editorial decisions for Atlas

| Priority and effort | Change                                                                                                                                                                                                         | Expected benefit and check                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| High, small         | Use Atlas consistently for the interactive 3D Bengaluru explorer. Mention Bangalore naturally. Put the geographic scope in visible HTML.                                                                       | Distinguish the app from a conventional atlas. Check the raw response with JavaScript off.                                                |
| High, moderate      | Use the guide to answer how to find a place, switch between walking and flying, and interpret the model. Explain coverage differences, source attribution and simulated activity beside the relevant features. | Users can verify what they see without mistaking the simulation for live navigation. Check the instructions against the running controls. |
| Medium, small       | Connect the site, page and application through stable canonical identifiers and ordinary links. Keep authorship and project references verifiable.                                                             | Consistent identity across search surfaces. Compare structured properties with visible text after each content change.                    |

## Proposals and uncertainty

The [llms.txt proposal](https://llmstxt.org/) offers a curated text index for clients that support it. [Hacker News participants](https://news.ycombinator.com/item?id=41439983) discuss its convenience when normal sites are hard to read. This is anecdotal. With two concise, directly linked HTML pages the additional index and a full-text mirror would largely duplicate them. Defer both until a specific client workflow justifies the maintenance. No provider evidence reviewed supports a ranking guarantee.

Track referral domains separately from bot logs. Missing referrers, apps and zero-click answers limit attribution. No authenticated ranking or citation measurements were available.
