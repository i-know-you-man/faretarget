-- FareTarget Bilingual SEO Architecture (TH / EN)
-- Apply in Supabase SQL Editor after 002_blog_cms.sql and 003_blog_automation.sql.
-- Enables paired Thai <-> English articles with translation_group_id and per-language unique slugs.

alter table public.blog_posts
  add column if not exists translation_group_id uuid null;

-- Replace global slug uniqueness with per-language (lang, slug) uniqueness
alter table public.blog_posts
  drop constraint if exists blog_posts_slug_key;

create unique index if not exists idx_blog_posts_lang_slug
  on public.blog_posts (lang, slug);

create index if not exists idx_blog_posts_lang_status_pub
  on public.blog_posts (lang, status, published_at desc);

create index if not exists idx_blog_posts_translation_group
  on public.blog_posts (translation_group_id)
  where translation_group_id is not null;

-- Optional bilingual support for automation topic queue
alter table public.blog_topic_queue
  add column if not exists lang text not null default 'th' check (lang in ('th', 'en')),
  add column if not exists translation_group_id uuid null;
