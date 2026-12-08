# Current Task Spec

- **Task ID / Name:** upgrade-ai-blog-deep-research-and-grounded-rewrite-drawer
- **Domain / Context:** coding-logic
- **Context File to Read:** `.agent-tasks/context/coding-logic.md`

## 1. Goal
Upgrade FareTarget's backend AI blog research and editing pipeline in `/admin/blog` with three capabilities:
1. Enforce strict **Price Context Precision** (explicitly stating one-way outbound, one-way return, or round-trip + tax/date scope) whenever fares appear.
2. Elevate AI-generated articles to **Professional Research** quality suitable for public citation.
3. Upgrade the `AI แก้ไข / Prompt รูป` button into an **Interactive Grounded AI Rewrite Drawer** powered by Gemini Google Search Grounding, allowing multi-turn section/full rewrites with verified real-world data (e.g., 2025–2027 fuel surcharge tables) and automatic citation insertion into `References`.

## 2. Target Files
- `src/lib/blog-markdown.ts`
- `src/lib/research-fetcher.ts`
- `src/lib/gemini-blog-ai.ts`
- `src/app/api/admin/posts/ai-assist/route.ts`
- `src/components/AdminBlogStudio.tsx`
- `src/app/globals.css`
- `.agent-tasks/context/coding-logic.md`
- `.agent-tasks/HANDOFF.md`

## 3. Exact Changes
- **1. Price Context Precision:** Pass explicit fare metadata (`tripType`, `directionLabel`, `surveyDateRange`, `taxAndBaggageNote`, outbound/return/round-trip breakdown) into AI generation and rewrite prompts; enforce labeling every fare as one-way outbound, one-way return, or round-trip with tax/survey-date context.
- **2. Professional Research Article Structure:** Upgrade draft synthesis and Gemini system prompt to Industry Research Briefs (Executive Summary & Key Takeaways, deep-dive cost breakdown H2s + tables, Methodology & Data Scope section, and authoritative E-E-A-T citations merged into `references_json`).
- **3. Interactive Grounded AI Rewrite Drawer:** Upgrade `AI แก้ไข / Prompt รูป` into a non-blocking Right Slide-Over Drawer (Notion/WordPress style, `AdminIcon` SVG only, zero raw emojis) supporting Full Article vs Selected H2 Scope Selector, multi-turn chat, 4 quick action chips, Gemini `google_search` grounding tool with anti-hallucination guard (`รอประกาศทางการ` / `Pending official announcement`), safe Markdown/sources preview, Apply button with automatic deduplicated URL insertion into `form.references_json`, and missing-`GEMINI_API_KEY` guard.

## 4. Do Not Touch
- Do NOT alter Supabase table schemas, Travelpayouts affiliate links/parameters, Top Bar Breadcrumb Switcher, Split-mode auto-hide behavior, or the Facebook / Travel Gear / Media tabs.

## 5. Verification
- [ ] Price Context Precision & Research structure enforced in AI drafts and local fallback.
- [ ] `AI แก้ไข / Prompt รูป` opens Right Slide-Over Grounded Rewrite Drawer with Scope Selector, Quick Actions, and Multi-Turn Chat.
- [ ] Google Search Grounding returns verified URLs, guards unannounced future numbers, previews Markdown + sources, and appends new citations to `References` on Apply.
- [ ] Zero raw emojis appear in the Drawer UI.
- [ ] `npm run typecheck` and `npm run build` pass with zero errors.

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
