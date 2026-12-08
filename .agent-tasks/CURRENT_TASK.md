# Current Task Spec

- **Task ID / Name:** format-scan-progress-date-th-en
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Format the date displayed inside the active flight scanning progress card (`กำลังสแกนราคา...`) from raw `YYYY-MM-DD` (e.g., `2027-03-17`) into clean, human-readable **TH** (`17 มี.ค. 2027`) and **EN** (`17 Mar 2027`) dates, while leaving the existing Search Bar collapse/expand behavior completely untouched.

## 2. Target Files
- `src/lib/flight-provider.ts`
- `.agent-tasks/CURRENT_TASK.md`, `.agent-tasks/HANDOFF.md`

## 3. Verification
- Active scan progress card shows readable TH (`17 มี.ค. 2027`) and EN (`17 Mar 2027`) dates instead of raw `YYYY-MM-DD`.
- Search Bar collapse/expand behavior and all other search/calendar/affiliate features remain untouched.
- `npm run typecheck`, `npm run build`, GitHub backup, and Cloudflare deploy pass cleanly.
