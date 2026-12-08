# Current Task Spec

- **Task ID / Name:** fix-gemini-404-fb-parser-and-ai-rewrite-silent-failure
- **Domain / Context:** coding-logic
- **Context File to Read:** `.agent-tasks/context/coding-logic.md`

## 1. Goal
Fix the `Gemini HTTP 404` error on the `ให้ AI แกะโจทย์` button in `/admin/blog` (`Facebook & ตารางโพสต์ → 1. สแกนตอบคำถาม`), add Thai holiday date rules (specifically `"หลังสงกรานต์"` → `16–20 เม.ย.`), and fix the silent failure in `AI Research & Grounded Rewrite` so both AI features use a valid, unified Gemini model/endpoint and surface clear error messages when an API call fails.

## 2. Target Files
- `src/lib/gemini-text.ts` *(new)*
- `src/lib/facebook-social.ts`
- `src/lib/group-question-parser.ts`
- `src/components/AdminFacebookPanel.tsx`
- `src/app/api/admin/posts/ai-assist/route.ts`
- `src/lib/gemini-blog-ai.ts`
- `src/lib/blog-fact-check.ts`
- `src/components/AdminBlogStudio.tsx`
- `src/app/globals.css`
- `.agent-tasks/CURRENT_TASK.md`, `.agent-tasks/context/coding-logic.md`, `.agent-tasks/HANDOFF.md`
