# Structured data choices

Official sources reviewed 2026-12-21. Prioritize a small linked graph with stable absolute IDs. This is a low-effort way to distinguish the site, application and guide when all share the Atlas name.

- Publish [WebSite](https://developers.google.com/search/docs/appearance/site-names) at the subdomain root with its canonical home URL and visible site name. Google considers subdomains for site names and can choose another name.
- Describe the browser experience with [WebApplication](https://schema.org/WebApplication). A [WebPage](https://schema.org/WebPage) can reference the app and site from a guide. Keep names and descriptions consistent with visible text. A visible two-level navigation trail can support a [BreadcrumbList](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) if useful.
- [Google software results](https://developers.google.com/search/docs/appearance/structured-data/software-app) require price and a qualifying review or aggregate rating in addition to the name. Atlas has no verified rating evidence. Use semantic markup only and leave those fields out. No local storefront, invented organization, reviewer, FAQ enhancement or product listing is justified by the supplied pages. Follow [Google content policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

Validate each emitted JSON-LD block as JSON, compare graph references against canonical URLs and compare claims to visible copy. [Schema Markup Validator](https://validator.schema.org/) checks vocabulary. [Rich Results Test](https://search.google.com/test/rich-results) evaluates Google's supported enhancements. Neither establishes indexing or display.
