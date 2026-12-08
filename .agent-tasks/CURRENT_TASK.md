# Current Task Spec

- **Task ID / Name:** upgrade-flight-search-calendar-forward-flex-days-th-en-mobile
- **Domain / Context:** ux-ui
- **Context File to Read:** `.agent-tasks/context/ux-ui.md`

## 1. Goal
Upgrade the FareTarget flight search bar date picker to **Option A + Linked Forward-Only Flexible Days (Mode 1)**:
1. Remove the old `ตรงเป๊ะ | ±1 | ±2 | ±3` pill from the top filter bar and embed **`ตรงเป๊ะ | +1 วัน | +2 วัน | +3 วัน`** (EN: `Exact | +1 day | +2 days | +3 days`) cleanly inside the Calendar Popover footer.
2. Switch flexible-day scanning logic from symmetric `±N` to **forward-only `+N`** (`0`, `+1`, `+2`, `+3` days ahead), applied jointly to both Outbound and Return dates in Round-trip mode.
3. Format the date input display into human-readable estimated date ranges for both **TH** (`7 – 8 ม.ค. 2027`) and **EN** (`7 – 8 Jan 2027`), with calendar range highlighting and a **Mobile Bottom Sheet** experience.

## 2. Target Files
- `src/components/SmartDateRangePicker.tsx` *(new)*
- `src/lib/i18n.ts`
- `src/components/TargetAirApp.tsx`
- `src/lib/flight-provider.ts`
- `src/app/globals.css`
- `.agent-tasks/CURRENT_TASK.md`, `.agent-tasks/context/ux-ui.md`, `.agent-tasks/HANDOFF.md`

## 3. Verification
- Top filter bar contains no `ตรงเป๊ะ | ±1 | ±2 | ±3` selector.
- Date inputs show readable TH/EN estimated ranges with compact emerald `+N วัน` / `+N day` badge when `plusDays > 0`.
- Calendar highlights primary selected dates in `#0a192f` and forward `+1..+3` days in `#36ce66/20`, with linked Mode 1 footer toggle & summary.
- Mobile (`< md` / `< 768px`) opens a clean Bottom Sheet with `min-h-[40px]` cells/pills, `Done/ยืนยัน`, and zero raw emojis.
- Forward-only scan (`[selectedDate .. selectedDate + N]`), `npm run typecheck`, `npm run build`, GitHub backup, and Cloudflare deploy pass cleanly.
