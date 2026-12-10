-- Phase 2 Update: Allow German ('de') locale in blog_posts and blog_topic_queue

do $$
declare
  rec record;
begin
  for rec in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'blog_posts'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~* '\mlang\M'
  loop
    execute format('alter table public.blog_posts drop constraint if exists %I', rec.conname);
  end loop;

  for rec in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'blog_topic_queue'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ~* '\mlang\M'
  loop
    execute format('alter table public.blog_topic_queue drop constraint if exists %I', rec.conname);
  end loop;
end $$;

alter table public.blog_posts
  add constraint blog_posts_lang_check
  check (lang in ('th', 'en', 'de'));

alter table public.blog_topic_queue
  add constraint blog_topic_queue_lang_check
  check (lang in ('th', 'en', 'de'));
