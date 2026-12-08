-- Migration 012: Separate Open Graph (Social) Title & Description columns on blog_posts
alter table public.blog_posts
  add column if not exists og_title text not null default '',
  add column if not exists og_description text not null default '';

comment on column public.blog_posts.og_title is 'Dedicated Social/OG headline (60-90 chars) distinct from SEO meta_title';
comment on column public.blog_posts.og_description is 'Dedicated Social/OG feed hook description (100-200 chars) distinct from meta_description';
