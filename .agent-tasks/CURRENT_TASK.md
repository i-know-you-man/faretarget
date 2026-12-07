# Current Task Spec

- **Task ID / Name:** redesign-admin-topbar-breadcrumb-switcher-mobile-friendly
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Replace the horizontal 5-tab strip in the `/admin/blog` Top Sticky Bar with a clean, Vercel/Notion-style **Breadcrumb Switcher Dropdown** (both Desktop and Mobile), remove the `Supabase` badge and `Blog Workspace` text, reorder the right-side actions so `ดู blog` sits directly after `บันทึก Draft`, and optimize Mobile top-bar buttons to icon-only controls for zero horizontal clipping.

## 2. Target Files
- Locate and verify the exact relative path(s) of:
  - The `/admin/blog` Top Sticky Bar / workspace navigation component.
- `.agent-tasks/context/ux-ui.md` (update the Admin Workspace Top Bar standard to reflect the Breadcrumb Switcher Dropdown).

## 3. Exact Changes
- **Left Side — Official Logo + Breadcrumb Switcher Dropdown (Desktop & Mobile):**
  - Permanently remove the `Supabase` badge and `Blog Workspace` text from the Admin Top Bar.
  - Keep the official `FARETARGET` logo (emerald-bordered circular airplane icon + `FARE` in `--ot-navy` + `TARGET` in `--ot-emerald`), followed by a subtle `/` separator and an interactive **Breadcrumb Switcher** pill button showing the currently active section icon + label/count + chevron down SVG (e.g., `บทความ (13) ⌄`).
  - Clicking the Breadcrumb Switcher opens a clean floating **Dropdown** menu (both Desktop and Mobile, bounded safely within viewport width, closing on outside click or `Escape`) grouped into 2 sections with monochrome SVG icons (ZERO raw emojis):
    - **`CONTENT`:** `บทความ` (with count), `AI วิจัย` (with count), `คลังรูปภาพ`
    - **`GROWTH & AFFILIATE`:** `Facebook & ตารางโพสต์`, `Travel Gear`
    - Highlight the active item with a subtle mint/gray tint and a checkmark SVG.

- **Right Side — Desktop Action Order (`>= lg`):**
  - Arrange buttons in this exact left-to-right order:
    1. `+ เขียนใหม่`
    2. `บันทึก Draft`
    3. `ดู blog` (moved directly after `บันทึก Draft`; label changed from `ดูหน้า /blog` to `ดู blog`, keeping external-link SVG icon)
    4. `Approve & Publish` (primary emerald `#36ce66` button with dark navy text)
    5. Logout icon button (SVG)

- **Right Side — Mobile-Friendly Icon-Only Controls (`< lg`):**
  - On mobile viewports (`< lg`), render `+ เขียนใหม่`, `ดู blog`, and Logout as **icon-only** SVG buttons (`min-w-[36px] min-h-[36px]` with proper `aria-label` and `title` tooltips) so the Top Bar stays strictly single-row with zero overflow.
  - Keep `บันทึก Draft` and `Approve & Publish` in the existing Sticky Bottom Action Bar on Mobile.

- **Update `.agent-tasks/context/ux-ui.md`:**
  - Document the Breadcrumb Switcher Dropdown Top Bar pattern (grouped into `CONTENT` and `GROWTH & AFFILIATE`, zero `Supabase` badge, exact desktop button order, and mobile icon-only right actions).

## 4. Do Not Touch
- Do NOT alter Supabase queries/mutations, authentication/logout logic, draft/publish handlers, Split-mode auto-hide sidebar behavior, or the internal content/logic of any admin tab.

## 5. Verification
- [ ] `Supabase` badge and `Blog Workspace` text are completely removed from the Top Bar.
- [ ] Breadcrumb Switcher displays the active tab and opens a clean floating Dropdown grouped into `CONTENT` and `GROWTH & AFFILIATE` on both Desktop and Mobile, closing on outside click or `Escape`.
- [ ] Desktop right-side button order is exactly: `+ เขียนใหม่` → `บันทึก Draft` → `ดู blog` → `Approve & Publish` → Logout.
- [ ] Mobile (`< lg`) Top Bar stays single-row with zero clipping, showing icon-only SVG buttons for `+ เขียนใหม่`, `ดู blog`, and Logout.
- [ ] Zero raw emojis appear in the Top Bar or Dropdown.
- [ ] `.agent-tasks/context/ux-ui.md` is updated with the new Top Bar standard.
- [ ] Build / Lint passes with zero errors (`npm run build` / `npm run lint`).

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
