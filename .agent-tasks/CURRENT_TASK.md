# Current Task Spec

- **Task ID / Name:** build-blog-to-facebook-auto-queue-with-preview-and-first-comment-link
- **Domain / Context:** coding-logic
- **Context File to Read:** `.agent-tasks/context/coding-logic.md`

## 1. Goal
Build a **Blog-to-Facebook Auto-Queue** workflow connecting `/admin/blog` to `Facebook → 3. ตั้งเวลาโพสต์อัตโนมัติ (Schedule)`:
1. Show each article's Facebook status (`ยังไม่ส่ง FB`, `อยู่ในคิว FB`, `โพสต์ลง FB แล้ว`) and allow queueing newly published or previously published articles.
2. Provide a Mobile-friendly Facebook Preview & Edit Modal with AI-generated Caption (no raw URL in body), Cover Image (PNG-safe), First Comment link (`utm_source=facebook&utm_medium=social&utm_campaign=blog_auto`), and Schedule Mode (`จัดคิวอัตโนมัติ (ไม่ชนโพสต์อื่น)` vs `เลือกวันและเวลาเอง`).
3. Post photo + caption via existing `FB_PAGE_ID` & `FB_PAGE_ACCESS_TOKEN` and attach the blog URL as the First Comment (`/{post_id}/comments`), integrated into Cron (`*/15 * * * *`) and Schedule UI.

## 2. Target Files
- `supabase/migrations/011_social_queue_blog_scheduling.sql`
- `src/lib/facebook-social.ts`
- `src/lib/social-scheduler.ts`
- `src/app/api/admin/social/blog-queue/route.ts`
- `src/components/AdminBlogStudio.tsx`
- `src/components/AdminFacebookPanel.tsx`
- `src/app/globals.css`
- `.agent-tasks/context/coding-logic.md`
- `.agent-tasks/HANDOFF.md`

## 3. Exact Changes
- **Migration 011 & Queue Store:** Add `post_type` (`daily_deal | blog_article`) and `scheduled_for` (`timestamptz`) to `social_post_queue` with safe PostgREST schema fallback + delete helper + AI blog caption & First Comment UTM generator.
- **Conflict-Free Auto-Scheduler & Cron Execution:** Add `computeNextConflictFreeFacebookSlot` checking active `social_schedule_rules` and queued `social_post_queue` items (>= 3h spacing, preferring `11:30`, `18:30`, `20:00` ICT) and run due queued posts inside `runScheduleTick`.
- **Blog Editor & Facebook Schedule UI:** Add FB status badge, `ส่งเข้าคิว Facebook` button, and post-publish convenience toggle in `AdminBlogStudio` (`เผยแพร่ & ตั้งเวลา`), Preview & Edit Modal (auto-PNG cover guard, anti-duplicate warning, ZERO raw emojis), and queued-blog-post visibility + inline edit/post-now/delete inside `AdminFacebookPanel` Sub-Tab 3.

## 4. Do Not Touch
- Do NOT alter existing Facebook Page OAuth/Token setup, daily deal Content Pillars generation logic, Travelpayouts affiliate links, Top Bar Breadcrumb Switcher, or AI Research/Rewrite Drawer.

## 5. Verification
- [ ] Every article in `/admin/blog` displays its Facebook status and `ส่งเข้าคิว Facebook` button.
- [ ] Facebook Preview Modal generates/edits Caption, Cover Image, First Comment UTM link, and calculates conflict-free Auto-Schedule slot.
- [ ] Scheduled blog posts appear in `Facebook → 3. ตั้งเวลาโพสต์อัตโนมัติ (Schedule)` with `บทความ Blog` badge and editable/post-now actions.
- [ ] `npm run typecheck` and `npm run build` pass cleanly.

## 6. Execution Rule
**Mandatory:** Before editing any file, summarize your understanding, implementation plan, and the list of code and `.md` files to be modified (including any Supabase SQL migration if needed), and wait for user approval. If the user replies with "Approve & Deploy" (or "Approve, Backup & Deploy"), proceed to implement, validate (`npm run build` / `npm run lint`), back up to GitHub (if requested, verifying zero `.env` leaks), and deploy directly to Cloudflare.
