# Current Task Spec

- **Task ID / Name:** upgrade-fb-scanner-hybrid-date-parser-and-auto-sync
- **Domain / Context:** coding-logic
- **Context File to Read:** `.agent-tasks/context/coding-logic.md`

## 1. Goal
Upgrade the Facebook Group question parser in `/admin/blog` (`Facebook & ตารางโพสต์ → 1. สแกนตอบคำถาม`) into a **Hybrid Parser** (Smart Multi-line Regex + Gemini AI Fallback + manual `ให้ AI แกะโจทย์` button) that reliably captures multi-line outbound/return dates with automatic year rollover, and auto-syncs parsed dates into the `วันไป` and `วันกลับ` inputs.

## 2. Target Files
- `src/app/api/admin/social/parse-question/route.ts` *(new)*
- `src/lib/group-question-parser.ts`
- `src/lib/facebook-social.ts`
- `src/components/AdminFacebookPanel.tsx`
- `.agent-tasks/CURRENT_TASK.md`, `.agent-tasks/context/coding-logic.md`, `.agent-tasks/HANDOFF.md`
