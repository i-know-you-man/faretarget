# Current Task Spec

- **Task ID / Name:** unify-language-switcher-across-all-pages
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Standardize the Desktop language switcher button across all pages of `faretarget.com` (Route Guide pages TH/EN and all other sub-pages such as Affiliate Disclosure, Privacy Policy, etc.) to match the exact visual style and UX of the Homepage language switcher, while preserving the current Mobile language switcher behavior and keeping the Currency switcher (`THB`) strictly on the Homepage.

## 2. Target Files
- Locate and verify the exact relative path(s) of:
  - Homepage Header / Language Switcher component (source of truth for styling & structure)
  - Route Guide page header / template component(s)
  - All other sub-pages containing a top navbar or language switcher (e.g., Affiliate Disclosure, Privacy Policy, About, etc.)

## 3. Exact Changes
- **Audit & Extract/Reuse Homepage Language Switcher:**
  - Inspect the exact implementation, styling (frosted-glass pill, icon/flag, label format, chevron, height, padding, hover state) of the language switcher on the Homepage.
  - Extract it into a reusable shared component (or apply the exact same styling/structure) so all pages stay visually consistent.
- **Apply to Route Guide Pages & All Sub-Pages (`>= sm` Desktop):**
  - Replace the plain `English (EN)` / `ภาษาไทย (TH)` text button on Route Guide pages and all other sub-pages with the unified Homepage language switcher style.
  - Ensure its height matches adjacent navbar buttons (e.g., `h-9` / `36px` next to the `สแกนราคาวันจริงทันที` CTA on Route Guide pages).
- **Preserve Mobile Behavior (`< sm`):**
  - Keep the existing Mobile layout on Route Guide pages untouched (compact icon-only SVG Globe button next to `Scan` / `สแกน` with zero overlap on the `FARETARGET` logo).
  - Verify that other sub-pages also have zero navbar overlap on Mobile (`360px–430px`).
- **Keep Currency Switcher Homepage-Only:**
  - Do **NOT** add the Currency switcher (`THB ⌄`) to Route Guide pages or any other sub-pages; keep it strictly on the Homepage.

## 4. Do Not Touch
- Do NOT modify the Homepage Currency switcher placement, `.ta-hero` 4-Corner Aura Mesh Gradient background, Mobile Route Guide icon-only globe behavior, search/routing logic, `TravelGearSection.tsx`, or Travelpayouts affiliate links/parameters.

## 5. Verification
- [ ] Desktop language switcher looks and behaves identically across Homepage, all Route Guide pages (TH & EN), and all other sub-pages.
- [ ] Mobile Route Guide language switcher remains unchanged (icon-only SVG Globe, no logo overlap).
- [ ] Other sub-pages render cleanly on Mobile with zero navbar overlap.
- [ ] Currency switcher (`THB`) appears ONLY on the Homepage.
- [ ] Language switching works correctly on every updated page without breaking routes.
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. Do not run `git commit`, `git push`, or `npm run deploy` until the user explicitly confirms "Deploy ได้เลย".
