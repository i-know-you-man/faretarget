# Current Task Spec

- **Task ID / Name:** add-ai-rewrite-preview-modal-toggle-original-and-fix-drawer-layout-mobile
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Enhance the `AI Research & Grounded Rewrite` Drawer in `/admin/blog` with:
1. A **`พรีวิว`** button in the proposed-result card that opens a rendered **Preview Modal** with a clean toggle between **`ฉบับใหม่ (AI แก้ไข)`** and **`ฉบับเดิม (ปัจจุบัน)`** so the admin can verify tables, headings, `[scan ...]` CTA banners, and references before applying.
2. A layout fix for the top of the AI Rewrite Drawer where the scope selector (`ทั้งบทความ (Full Article)` / `เฉพาะหัวข้อ H2`) is partially clipped/overlapped by the Drawer tab bar.
3. Full **Mobile-friendly** responsiveness for both the AI Rewrite Drawer and the new Preview Modal.

## 2. Target Files
- `src/components/AdminBlogStudio.tsx`
- `src/app/globals.css`
- `.agent-tasks/context/ux-ui.md`
- `.agent-tasks/HANDOFF.md`

## 3. Exact Changes
- **1. Add `พรีวิว` Button & Rendered Preview Modal (Original vs. New Toggle):**
  - Add secondary `พรีวิว` button (`AdminIcon name="eye"`) inside `.ta-ed-ai-proposal`.
  - Render spacious Preview Modal (`z-index: 80`, `width: min(900px, calc(100vw - 32px))`, `height: min(85vh, 840px)` on Desktop; `100vw × 100dvh` on Mobile `< 640px`) with Header segmented toggle (`ฉบับใหม่ (AI แก้ไข)` vs `ฉบับเดิม (ปัจจุบัน)`), scrollable `<BlogArticleRenderer />` body (supporting wide tables + grounding citations list when viewing New), and sticky Footer (`นำไปใช้ในบทความ (Apply)` in `--ot-emerald`/`--ot-navy` + `ปิด (กลับไปสั่งแก้ต่อ)`).
- **2. Fix Drawer Top Scope Selector Clipping:**
  - Fix `.ta-ed-ai-tabs` (`flex-shrink: 0; margin-top: 0; border-top: none; border-bottom: 1px solid #E5E7EB;`) and `.ta-ed-ai-drawer-body` (`min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;`), plus define `.ta-ed-seg` and `.ta-ed-seg-btn` styling.
- **3. Mobile-Friendly Drawer & Preview Modal:**
  - Make `.ta-ed-ai-drawer` full screen on `< 640px` (`width: 100vw; max-width: 100vw; height: 100dvh;`) with touch-friendly buttons (`min-height: 40px`) and zero horizontal overflow, plus zero raw emojis anywhere.

## 4. Do Not Touch
- Do NOT alter Gemini API grounding logic, Supabase queries/mutations, Top Bar Breadcrumb Switcher, Split-mode auto-hide sidebar behavior, or other admin tabs.

## 5. Verification
- [ ] `พรีวิว` button renders cleanly next to `นำไปใช้ในบทความ (Apply)` and `ทิ้งข้อเสนอ`.
- [ ] Preview Modal renders Markdown tables, headings, and `[scan ...]` CTA banners via `<BlogArticleRenderer />` with working `ฉบับใหม่ (AI แก้ไข)` vs `ฉบับเดิม (ปัจจุบัน)` toggle.
- [ ] Scope selector buttons at top of Drawer render cleanly with zero clipping/overlap.
- [ ] Both Drawer and Preview Modal work smoothly on Mobile (`375px–430px`) without horizontal overflow.
- [ ] Zero raw emojis appear in the Drawer or Preview Modal.
- [ ] `npm run typecheck` and `npm run build` pass cleanly.

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
