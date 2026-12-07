# Current Task Spec

- **Task ID / Name:** redesign-admin-all-tabs-clean-cohesive-no-emoji
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Complete a thorough overhaul of `/admin/blog` and `/admin` components to establish a WordPress + Notion-style Editorial Workspace across ALL administrative tabs ("บทความ", "AI วิจัย", "Facebook", "Travel Gear", "คลังรูปภาพ"), eliminating 100% of raw/random emojis in favor of crisp Lucide SVG icons, updating to the official Homepage FareTarget logo, supporting dual-pane full-width `Split` mode, folding "วิธีหาโพสต์" into a collapsed accordion, and updating the global workflows to support the "Approve & Deploy" instant pipeline safely.

## 2. Target Files
- Locate and verify the exact relative path(s) of:
  - `/admin/blog` page and all admin tabs and sub-tabs (Queue, AI วิจัย, Facebook [all 3 sub-tabs], Travel Gear, คลังรูปภาพ)
  - The Homepage `FareTarget` logo component or SVG asset (to reuse consistently)
- `.agent/workflows/run-task.md` (Integrate "Approve & Deploy" automated workflow)
- `.agent-tasks/context/ux-ui.md` (Add global zero-emoji and admin template guidelines)

## 3. Exact Changes
- **Global Zero-Emoji Rule & Consistent Typography (All elements, any admin view):**
  - Search and destroy 100% of raw or random emojis across headers, sidebar buttons, alerts, status pills, upload boxes, list items, and modal elements. Replace them with consistent Lucide/standard SVG line icons (16px-18px).
  - Use official 'FareTarget' logo on a white/gray navbar, matching Homepage style but adapted for a light backend screen (dark navy text "FARE" + emerald green "TARGET").
  - Maintain a clean typography grid on a `#f4f6f8` backdrop with `#ffffff` cards and thin `#e5e7eb` borders.

- **Desktop Layout (`>= lg`) — Collapsible Left Rail, Dual Split-Mode Auto-Hide:**
  - **Left Rail (`คิวบทความ`):** Add a toggle button (SVG `PanelLeftClose`/`PanelLeftOpen`) in the queue header allowing users to collapse the rail for full Focus Mode writing, and show a compact expand button when hidden.
  - **Splitting Auto-Hide Behavior:** When switching to `Split` mode on Desktop:
    - **Immediately and automatically hide BOTH the Left Rail (`คิวบทความ`) and the Right Inspector**.
    - This allows the Markdown editor and preview window to share 100% of the desktop horizontal screen (50/50 split).
    - Auto-reopen previous sidebar states when transitioning back to `แก้ไข` or `ตัวอย่าง`, or toggled manually via a subtle floating panel-reopen controller.
  - **WordPress-style Right Inspector:** Split meta inputs into 4 collapsible accordions:
    1. `เผยแพร่ & ตั้งเวลา` (Open by default)
    2. `SEO & ภาษา` (Open by default)
    3. `Conversion & E-E-A-T` (Collapsed by default)
    4. `บันทึกทีม` (Collapsed by default)

- **Facebook & Workspace Tabs Refinement (All 3 sub-tabs):**
  - **Sub-Header Strip:** Convert the heavy dark navy top container into a light sub-header on `#ffffff` with thin borders. Re-style the sub-tab selectors as elegant underline segmented tabs (1. สแกนตอบคำถาม, 2. ระบบโพสต์ตั๋วถูก, 3. ตั้งเวลาโพสต์).
  - **Left Inputs Console & "วิธีหาโพสต์" Collapsed default:** Under `สแกนตอบคำถาม` (Copilot), place inputs, textareas, and previews in streamlined stack cards. Make the "สรุปโจทย์ที่ระบบเข้าใจ" a modern mint/gray preview panel. **Strictly hide the "วิธีหาโพสต์" tips at the bottom inside a closed accordion by default** to minimize scroll length.
  - Apply identical 2-column card grouping, SVG alignment, and zero-emoji rules to "AI วิจัย", "Travel Gear", "คลังรูปภาพ" and sub-tabs.

- **Mobile Workspace Optimization (`< lg`):**
  - Single-column canvas (`H1`, upload boxes, horizontally scrolling block toolbar, and edit window) with Drawer trigger buttons on the top bar: `คิวบทความ (12)` (left drawer) and `ตั้งค่า & SEO` (right drawer).
  - Pin the fixed action footer `บันทึก Draft` and `Approve & Publish` permanently at the bottom.

- **Integrate Automated Shortcut Pipeline (`.agent/workflows/run-task.md`):**
  - Keep standard workflow pauses but add the explicit shortcut: **"Approve & Deploy" / "Approve, Backup & Deploy"**.
  - When matching the user confirmation phrase "Approve & Deploy", the agent must automatically:
    1. Run `npm run build` and `npm run lint` validation checks.
    2. (If backup included) Execute safe `git add .`, `git commit -m "[spec summary]"` and `git push` while double-checking zero `.env` leaks.
    3. Run deployment to Cloudflare (`npm run deploy` / OpenNext).
    4. Validate success and report to the user, immediately halting with an error if linting or builds fail.

- **Documentation Append (`.agent-tasks/context/ux-ui.md`):**
  - Append specific visual/branding rules under "Admin Workspace UI Guidelines": The zero-emoji requirement, the 3-Pane collapsible structure, focus/split auto-hide behavior, Mobile Drawer patterns, and unified brand palettes.

## 4. Do Not Touch
- Do not affect Supabase queries/mutations, routing scripts, auth gates, file/image upload handlers, search API fetching scripts, or the underlying logical functionalities of the tabs.

## 5. Verification
- [ ] Top-left brand logo matches the brand markup (circular plane + `FARETARGET`).
- [ ] No raw emojis appear on any tab/view, fully replaced by flat SVG icons.
- [ ] Left Rail can be collapsed on Desktop (expanding center panel) and is correctly toggled by the side panel close/open controls.
- [ ] Swapping to `Split` desktop mode automatically hides BOTH the sidebar queue and right setting inspector to allow 50/50 dual pane viewing, and restores on return.
- [ ] Mobile View shows responsive slide-over drawers for Left/Right panels and Sticky Footer action controls.
- [ ] Right Inspector is correctly organized into 4 accordions (two open, two collapsed by default).
- [ ] "วิธีหาโพสต์" is collapsed by default inside an accordion at the bottom left.
- [ ] `.agent/workflows/run-task.md` includes the automatic build-and-deploy workflow transition on user bypass keywords "Approve & Deploy" and "Approve, Backup & Deploy".
- [ ] No local `.env` leak is found in `git status` when pushing backups.
- [ ] Build & Lint passes without any issues.

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified, and wait for user approval. However, once approved, if I reply with "Approve & Deploy" (or "Approve, Backup & Deploy"), you can go ahead and resolve, validate, back up (if requested), and deploy directly to production in a single continuous turn.
