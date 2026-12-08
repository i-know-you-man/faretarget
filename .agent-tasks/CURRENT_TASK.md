# Current Task Spec

- **Task ID / Name:** fix-admin-tab-url-sync-fb-scanner-parse-and-card-layout
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Fix five targeted UX/logic issues in `/admin/blog` and the `Facebook & ตารางโพสต์ → 1. สแกนตอบคำถาม` scanner & answer card:
1. Persist active main admin tab (`?tab=articles|research|media|facebook|gear`) and Facebook sub-tab (`&sub=scanner|deals|schedule`) in the URL query string across page refreshes.
2. Automatically re-parse `สรุปโจทย์ที่ระบบเข้าใจก่อนสแกน` (~250ms debounce) and clear stale manual overrides whenever new text is typed or pasted (or sample clicked).
3. Deduplicate IATA codes in parsed place labels (e.g., `สุวรรณภูมิ (BKK)` never `สุวรรณภูมิ (BKK) (BKK)`).
4. Make left and right horizontal spacing around the green circular arrow icon between Origin and Destination strictly equal in the answer card (SVG & PNG).
5. Show only `ONE-WAY` / `ROUND-TRIP` (`RETURN` for return leg) in the left pill and render the travel date in the right pill replacing redundant `BKK → DAD` (both SVG & PNG).

## 2. Target Files
- `src/components/AdminBlogStudio.tsx`
- `src/components/AdminFacebookPanel.tsx`
- `src/lib/group-question-parser.ts`
- `src/app/api/og/[code]/route.ts`
- `src/lib/og-png-renderer.tsx`
- `.agent-tasks/CURRENT_TASK.md`, `.agent-tasks/context/ux-ui.md`, `.agent-tasks/HANDOFF.md`
