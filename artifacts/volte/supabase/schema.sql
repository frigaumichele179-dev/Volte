-- =====================================================================
-- Volte – schema completo per Supabase
-- Eseguire nel "SQL editor" del progetto Supabase, una sola volta.
-- Idempotente: si può rilanciare senza errori.
-- =====================================================================

-- 1) live_sessions (già creata in precedenza, ricreata qui per sicurezza)
create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  is_active boolean not null default false,
  broadcaster_id text not null,
  broadcaster_name text not null,
  broadcaster_avatar text,
  title text not null,
  stream_kind text not null,
  stream_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) blocked_users
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id text not null,
  blocked_id text not null,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);
create index if not exists blocked_users_blocker_idx on public.blocked_users(blocker_id);

-- 3) live_comments (commenti + reazioni emoji)
create table if not exists public.live_comments (
  id uuid primary key default gen_random_uuid(),
  stream_id uuid not null,
  user_id text not null,
  user_name text not null,
  user_avatar text,
  content text,
  reaction_type text,
  created_at timestamptz not null default now()
);
create index if not exists live_comments_stream_idx on public.live_comments(stream_id, created_at);

-- 4) stories con scadenza a 24 ore
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  user_name text not null,
  user_avatar text,
  media_url text not null,
  media_kind text not null default 'image',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists stories_expires_idx on public.stories(expires_at);

-- =====================================================================
-- Row Level Security: app pubblica con anon key, policy aperte
-- =====================================================================
alter table public.live_sessions  enable row level security;
alter table public.blocked_users  enable row level security;
alter table public.live_comments  enable row level security;
alter table public.stories        enable row level security;

drop policy if exists "anon all live_sessions" on public.live_sessions;
drop policy if exists "anon all blocked_users" on public.blocked_users;
drop policy if exists "anon all live_comments" on public.live_comments;
drop policy if exists "anon all stories"       on public.stories;

create policy "anon all live_sessions" on public.live_sessions for all to anon, authenticated using (true) with check (true);
create policy "anon all blocked_users" on public.blocked_users for all to anon, authenticated using (true) with check (true);
create policy "anon all live_comments" on public.live_comments for all to anon, authenticated using (true) with check (true);
create policy "anon all stories"       on public.stories       for all to anon, authenticated using (true) with check (true);

-- =====================================================================
-- Realtime: pubblica le tabelle nella publication "supabase_realtime"
-- =====================================================================
do $$
begin
  begin
    alter publication supabase_realtime add table public.live_sessions;
  exception when duplicate_object then null; end;
  begin
    alter publication supabase_realtime add table public.blocked_users;
  exception when duplicate_object then null; end;
  begin
    alter publication supabase_realtime add table public.live_comments;
  exception when duplicate_object then null; end;
  begin
    alter publication supabase_realtime add table public.stories;
  exception when duplicate_object then null; end;
end $$;

-- =====================================================================
-- Storage: bucket pubblico per le storie (immagini/video)
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('stories', 'stories', true)
on conflict (id) do update set public = true;

drop policy if exists "anon read stories"   on storage.objects;
drop policy if exists "anon upload stories" on storage.objects;
create policy "anon read stories"   on storage.objects for select to anon, authenticated using (bucket_id = 'stories');
create policy "anon upload stories" on storage.objects for insert to anon, authenticated with check (bucket_id = 'stories');
