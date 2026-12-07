# Current Task Spec

- **Task ID / Name:** fix-blog-cover-bg-overlap-scan-cta-banner-and-infographic-arrow-caption
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Fix three issues across `/admin/blog` and public `/blog/[slug]` rendering:
1. Stop the cover image inside `รูปปก & อัปโหลดสื่อ` from bleeding/acting as a background behind inputs and the Markdown editor in Edit mode.
2. Parse `[scan origin="..." dest="..." label="..."]` shortcodes (both standalone and inline) into a full-width FareTarget **Scan CTA Banner Box** in both Live Preview and published blog posts, and ensure AI article generation places `[scan ...]` on its own line.
3. Add a clean arrow (`→`) between origin and destination in Price Radar infographic rows (e.g., `ดอนเมือง → โอซาก้า`) and replace the generic `FareTarget Infographic Summary` caption with a descriptive SEO summary caption including origin, destination, starting price, and `faretarget.com`.

## 2. Target Files
- `src/app/globals.css`
- `src/components/AdminBlogStudio.tsx`
- `src/lib/blog-markdown.ts`
- `src/components/BlogArticleRenderer.tsx`
- `src/lib/gemini-blog-ai.ts`
- `src/lib/blog-visual-labels.ts`
- `src/lib/infographic-generator.ts`
- `src/lib/infographic-canvas.ts`
- `src/app/api/admin/automation/run/route.ts`
- `.agent-tasks/context/ux-ui.md`
- `.agent-tasks/HANDOFF.md`

## 3. Exact Changes
- **Fix Cover Image Overflow / Background Bleed (`รูปปก & อัปโหลดสื่อ`):**
  - Keep `.ta-ed-cover-thumb` strictly in normal document flow inside an `overflow: hidden` `16:9` container (`144x80px` desktop, bounded responsive mobile) with `.ta-ed-cover-thumb img` constrained to `width: 100%; height: 100%; object-fit: cover; display: block;`.
- **Parse `[scan ...]` Shortcodes (Standalone & Inline) into Full-Width CTA Banner:**
  - Extract inline `[scan ...]` shortcodes from inside paragraph blocks in `parseBlogMarkdown`, upgrade `BlogArticleRenderer` `scan` block to a full-width FareTarget Dark Navy (`--ot-navy`) + Emerald (`--ot-emerald`) Scan CTA Banner Box with crisp monochrome SVG icon (zero raw emojis), and enforce standalone-line `[scan ...]` placement in `gemini-blog-ai.ts`.
- **Price Radar Route Arrow (`→`) & Auto-Generated Summary Caption:**
  - Guarantee crisp visible `→` arrows between origin and destination on every Price Radar row (`blog-visual-labels.ts`, `infographic-generator.ts`, `infographic-canvas.ts`) and replace `"FareTarget Infographic Summary"` in `automation/run/route.ts` with `buildInfographicSummaryCaption(...)`.

## 4. Do Not Touch
- Do NOT touch Supabase schema/queries, Travelpayouts affiliate links/tracking parameters, Top Bar Breadcrumb Switcher, Split-mode auto-hide sidebars, or other admin tabs.

## 5. Verification
- [ ] Cover preview inside `รูปปก & อัปโหลดสื่อ` sits cleanly in normal flow without overlapping inputs or Markdown editor.
- [ ] Both standalone and inline `[scan ...]` shortcodes render as the full-width FareTarget Scan CTA Banner Box in Live Preview and `/blog/[slug]`.
- [ ] Price Radar infographic rows display clear `→` arrows (`ต้นทาง → ปลายทาง`) and infographic `<figcaption>` shows a localized summary caption with `faretarget.com` instead of `FareTarget Infographic Summary`.
- [ ] `npm run typecheck` and `npm run build` pass with zero errors.

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
