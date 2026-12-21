# H · Crawler access and training preferences

Reviewed 21 December 2026. The captured production robots response returned HTTP 200 with Cloudflare Content Signals explanatory comments only. The sitemap request returned 404. Neither observation proves how the edge treats real verified bots.

## Recommended origin policy

```text
User-agent: *
Allow: /

User-agent: GPTBot
User-agent: ClaudeBot
Disallow: /

Sitemap: https://atlas.subhajithait.com/sitemap.xml
```

Use one general group to keep pages, JavaScript, CSS and media accessible. Keep training exclusions separate. [Google's robots parsing guide](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) explains group selection and fully qualified sitemap locations. Specific groups can override generic rules. Recheck every group when changing restrictions.

| Purpose                   | Tokens and decision                                                                                                                                                                                                      | Provider evidence                                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Traditional and AI search | Permit Googlebot and Bingbot for public pages.                                                                                                                                                                           | [Google Search](https://developers.google.com/search/docs/appearance/ai-features), [Bing](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) |
| ChatGPT                   | Permit OAI-SearchBot. Decline GPTBot training crawls. ChatGPT-User performs user-directed retrieval where robots rules may not apply.                                                                                    | [OpenAI](https://developers.openai.com/api/docs/bots)                                                                                                                                                 |
| Claude                    | Permit Claude-SearchBot and Claude-User for discovery and user retrieval. Decline ClaudeBot model-development crawls.                                                                                                    | [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)                                                          |
| Perplexity                | Permit PerplexityBot for search. Perplexity-User serves user requests and generally ignores robots rules.                                                                                                                | [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)                                                                                                                           |
| Gemini outside Search     | Leaving Google-Extended unrestricted supports grounding and also permits covered model training. Owners preferring to decline both can group this product token with the exclusions. It has no separate HTTP user agent. | [Google-Extended](https://developers.google.com/crawling/docs/google-extended)                                                                                                                        |

This is a selective preference. It cannot prevent all model training or enforce access control.

## Edge verification

Small implementation effort, high priority. Compare the exported file with the final public response after deployment. [Cloudflare Bot Preference Sync](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/) can prepend policies to a successful origin response. Review effective groups and signals for conflicts. Inspect Cloudflare events for real crawler status, redirects and challenges. Match verified identities or current provider-published ranges where available before considering any narrow exceptions. A user-agent string alone is insufficient. No dashboard access or genuine crawler identity was available for this audit.
