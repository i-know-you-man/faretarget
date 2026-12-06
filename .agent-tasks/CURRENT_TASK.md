# Current Task Spec

- **Task ID / Name:** refine-popular-routes-section-expand-in-place-and-mobile-fix
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Streamline the Popular Routes section on `faretarget.com` by reducing visual clutter, replacing raw emojis with brand-consistent SVG icons, sorting routes automatically by cheapest deal / most recently updated data, supporting **expand-in-place (Option A)** with a clear collapse/show-less action to view all or fold back cleanly, styling the 8th Desktop card in soft mint-green (`#ecfdf5`), displaying 7 route cards + 1 "View All" card on Desktop (`4x2` grid), and displaying 6 compact horizontal route cards + a full-width "View All" button on Mobile (`< md`).

## 2. Target Files
- Locate and verify the exact relative path(s) of the Popular Routes section component and its route data/sorting helper before editing.
- `src/app/globals.css` (only if minimal scoped utility classes are needed; prefer existing `--ot-*` and Tailwind classes).

## 3. Exact Changes
- **Automatic Sorting & Data Limiting:**
  - Automatically sort routes using the latest real-time / radar fare data, prioritizing the **cheapest deals / most recently updated** routes first (with safe fallback if any route lacks fresh timestamps).
  - **Desktop (`>= md`):** Show the top **7** route cards + **1** action card (`ดูเส้นทางยอดนิยมทั้งหมด` / `View All Popular Routes`) in a balanced **4-column × 2-row** grid when collapsed.
  - **Mobile (`< md`):** Show the top **6** compact horizontal route cards + **1** full-width "View All" button below them when collapsed.
- **Expand-in-Place & Collapse Behavior (Option A):**
  - Clicking the 8th card on Desktop or the "View All" button on Mobile expands the remaining routes directly in-place on the current page (no page navigation required).
  - When expanded, provide a clear **collapse / show-less** control (`ย่อเส้นทาง` / `Show less`)—placed prominently (e.g., keeping the 8th action slot/card on Desktop as a soft mint-green collapse card/button and/or a clear collapse button at the bottom of the expanded list/mobile view) so the user can fold the section back to 7+1 on Desktop or 6 cards on Mobile at any time.
- **Brand Styling & Soft Mint-Green 8th Card (Desktop):**
  - Replace all raw emojis in the section header, badges, and route cards with crisp SVG icons matching `var(--ot-navy)` (`#0a192f`) and `var(--ot-emerald)` (`#36ce66`).
  - Style the **8th card** on Desktop in **soft mint-green** (`bg-emerald-50 border border-emerald-200 text-[var(--ot-navy)] rounded-xl`) with a crisp SVG icon, concise copy, and a clean action trigger (`ดูทั้งหมด` / `View All` when collapsed; `ย่อเส้นทาง` / `Show less` when expanded).
  - Keep uniform card heights and single-line non-wrapping price/label formatting across Desktop cards so labels never break awkwardly mid-phrase.
- **Mobile Compact 6-Card Layout (`< md`):**
  - Render the 6 routes as clean single-column compact horizontal rows: left side with route title + airport/lowest-fare subtext; right side with average fare + directional chevron SVG (`›`).
  - Place a full-width rounded button below the 6th card (`ดูเส้นทางยอดนิยมทั้งหมด` / `View All Popular Routes` when collapsed; switching to `ย่อเส้นทาง` / `Show less` when expanded).

## 4. Do Not Touch
- Do NOT modify `.ta-hero` 4-Corner Aura Mesh Gradient background, Hero flight search form, `TravelGearSection.tsx`, search/radar API fetching logic, or Travelpayouts affiliate links/parameters.

## 5. Verification
- [ ] Desktop displays 7 route cards + 1 soft mint-green (`#ecfdf5`) "View All" card in a 4×2 grid with equal card heights and zero raw emojis.
- [ ] Mobile (`< md`) displays 6 compact horizontal route cards + a full-width "View All" button with zero horizontal overflow.
- [ ] Clicking "View All" expands all remaining routes in-place and clicking the collapse/show-less control folds them back cleanly.
- [ ] Routes are ordered automatically based on latest cheapest deal / update data.
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. Do not run `git commit`, `git push`, or `npm run deploy` until the user explicitly confirms "Deploy ได้เลย".
