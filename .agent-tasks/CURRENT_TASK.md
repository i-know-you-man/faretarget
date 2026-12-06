# Current Task Spec

- **Task ID / Name:** fix-android-toggle-desktop-search-svg-and-route-mobile-navbar
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Fix three UI polish issues across Homepage and Route Guide pages:
1. Prevent `ไป-กลับ` from overflowing its gray pill container on Android mobile by sizing the container to fit its content cleanly.
2. Unify Desktop City Search and Sub-Airport popup search inputs & icons with Mobile (pill-shaped search bar + SVG icons replacing all raw emojis), keeping instant-update on checkbox toggle.
3. Fix Mobile Route Guide top navbar overlap by showing an icon-only Globe button (no `TH`/`EN` text) next to a compact `Scan` / `สแกน` CTA, and localize English flight duration units.

## 2. Target Files
- Locate and verify the exact relative path(s) of:
  - Homepage Hero / Flight Search Bar component (containing the `เที่ยวเดียว / ไป-กลับ` toggle)
  - City Search dropdown & Sub-Airport selector popup component(s)
  - Route Guide page header / template component(s)
- `src/app/globals.css` (only if minimal scoped adjustments are needed; prefer existing `--ot-*` CSS variables).

## 3. Exact Changes
- **1. Fix `ไป-กลับ` Overflow on Android Mobile (`< md`):**
  - Remove any fixed `width` or `max-width` on the `เที่ยวเดียว / ไป-กลับ` segmented toggle container.
  - Set the gray container to `inline-flex w-fit shrink-0 items-center p-1 rounded-full` so it expands cleanly to wrap both buttons according to Android Thai font metrics.
  - Apply `whitespace-nowrap shrink-0 px-4 py-1.5` to both `เที่ยวเดียว` and `ไป-กลับ` buttons so text never clips or overflows outside the rounded border.

- **2. Unify Desktop City Search & Sub-Airport Popup UX with Mobile (SVG Icons Only):**
  - **Pill Search Input:** Update search inputs inside both Desktop City Search and Sub-Airport popups to match Mobile: `rounded-full h-11` with `var(--ot-hairline)` (`#dde1e4`) border, `var(--ot-emerald)` (`#36ce66`) focus border, left SVG magnifying-glass icon (`Search`), and a right circular SVG clear (`✕`) button when text is present.
  - **Replace All Emojis & Text Symbols with Consistent SVG Icons:**
    - Replace `🔍` in search inputs with SVG `Search` (`var(--ot-muted)`).
    - Replace `⭐` (`สนามบินหลักยอดนิยม`) with SVG `Star`.
    - Replace `🌐` (`สนามบินนานาชาติภูมิภาค`) with SVG `Globe`.
    - Replace `★`, `✓`, `✕` inside quick-action buttons (`เฉพาะฮับหลัก`, `เลือกทั้งหมด`, `ล้างทั้งหมด`) with consistent 14px SVG icons (`Star`, `Check`, `X`).
  - **Preserve Behavior:** Keep Desktop sub-airport selection as instant-update on checkbox toggle (do NOT add a confirm footer button on Desktop).

- **3. Fix Mobile Route Guide Top Navbar Overlap (`< sm`) & EN Flight Time:**
  - Use `flex items-center justify-between gap-2` for the Route Guide top navbar (remove any absolute positioning causing overlap) and add `shrink-0` to the `FARETARGET` logo so it is never covered.
  - **Language Switcher (Mobile `< sm`):** Render a compact circular/pill frosted-glass button (`h-9 w-9` or compact equal-height icon button) displaying **ONLY a crisp white SVG Globe icon** — do **NOT** display `TH` or `EN` text next to the icon on Mobile. Include `aria-label` (e.g., `"Switch language"` / `"เปลี่ยนภาษา"`). Keep the full language label on Desktop (`>= sm`).
  - **Top-Right CTA (Mobile `< sm`):** Render an equal-height (`h-9`) compact pill button (`bg-[var(--ot-emerald)] text-[var(--ot-navy)] font-semibold`) with a crisp `var(--ot-navy)` SVG magnifying-glass icon and shortened label: `Scan` (EN) / `สแกน` (TH) on Mobile, keeping full text on Desktop (`>= sm`).
  - **EN Flight Time Localization:** Ensure `Approx. Flight Time` on English Route Guide pages displays in English format (e.g., `12h 15m`) instead of Thai (`12 ชม. 15 นาที`), while keeping Thai format on TH pages.

## 4. Do Not Touch
- Do NOT modify `.ta-hero` 4-Corner Aura Mesh Gradient background, `TravelGearSection.tsx`, search API calls, sub-airport state logic, Travelpayouts affiliate links/parameters, SEO headings (`h1`, metadata), or Desktop Route Guide navbar labels.

## 5. Verification
- [ ] On Android Mobile (`360px–430px`), `เที่ยวเดียว` and `ไป-กลับ` both sit cleanly inside the gray pill border with zero overflow.
- [ ] Desktop City Search and Sub-Airport popups use `rounded-full` pill search bars with clear (`✕`) buttons and zero raw emojis (`🔍`, `⭐`, `🌐` all replaced by SVG icons).
- [ ] Desktop sub-airport checkboxes still update immediately on click.
- [ ] On Mobile Route Guide pages, the `FARETARGET` logo is completely unobstructed; the language button shows ONLY the SVG globe icon (no `TH`/`EN` text), next to the equal-height `Scan` / `สแกน` button.
- [ ] English Route Guide pages display `Approx. Flight Time` in English (`12h 15m`).
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. Do not run `git commit`, `git push`, or `npm run deploy` until the user explicitly confirms "Deploy ได้เลย".
