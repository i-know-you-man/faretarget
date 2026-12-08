# Current Task Spec

- **Task ID / Name:** upgrade-blog-seo-ruleset-editorial-template-and-og-metadata
- **Domain / Context:** marketing-aff
- **Context File to Read:** `.agent-tasks/context/marketing-aff.md`

## 1. Goal
Implement the **Blog Article SEO Ruleset (2026)** and the **REI / Runners Need Editorial Template** across the FareTarget blog system:
1. Document the universal standard in `.agent-tasks/context/marketing-aff.md`.
2. Add separate **OG Title** (60–90 chars) and **OG Description** (100–200 chars) inputs in `/admin/blog` with AI Auto-Draft & DB migration/safe fallback.
3. Freeze the **URL Slug** once an article is `published` (with lock SVG + warning + emergency override).
4. Upgrade the **Pre-Publish SEO Checklist** to 14 rules (Thai word count via `Intl.Segmenter`, H1/H2/H3 structure, alt texts, internal links >= 2, OG metadata, FAQs >= 2) + 1-click Google Rich Results & Facebook Debugger links.
5. Inject the **REI / Runners Need Editorial Template** & 3 infographic specifications into AI Draft & AI Rewrite prompts (zero raw emojis).
6. Ensure `/blog/[slug]` and `/en/blog/[slug]` emit Article & FAQ JSON-LD schema, canonical, `hreflang`, and separate OG/Twitter tags.
