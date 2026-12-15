-- My-Planner schema. This project is separate from the PocketCalorie app's
-- Supabase projects: nothing here reads or writes the app's data.
--
-- Access model: only emails in public.owners can read or change anything.
-- Instagram tokens live in account_secrets, which has RLS on and NO policies,
-- so only the server (service role) can read them; the browser never sees one.

create extension if not exists pgcrypto;

-- ── Owners ──────────────────────────────────────────────────────────────────
create table public.owners (
  email text primary key check (email = lower(email))
);
alter table public.owners enable row level security;

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.owners o
    where o.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create policy owners_read on public.owners for select to authenticated using (public.is_owner());

-- ── Accounts (one row per Instagram account; scale by adding rows) ──────────
create type public.post_type as enum ('reel', 'carousel', 'slideshow');

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  platform text not null default 'instagram',
  ig_user_id text unique,
  username text not null,
  display_name text,
  language text not null default 'en',          -- ISO code, used to group analytics
  timezone text not null default 'Asia/Kolkata',
  active boolean not null default true,
  last_synced_at timestamptz,
  last_sync_error text,
  created_at timestamptz not null default now()
);

create table public.account_secrets (
  account_id uuid primary key references public.accounts(id) on delete cascade,
  access_token text not null,
  updated_at timestamptz not null default now()
);
alter table public.account_secrets enable row level security;  -- no policies: service role only

-- Daily posting slots per account and type, in the account's timezone.
create table public.schedule_slots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  post_type public.post_type not null,
  time_of_day time not null,
  unique (account_id, post_type, time_of_day)
);

-- ── Content ─────────────────────────────────────────────────────────────────
-- stage: idea → script → production → ready → scheduled → live
create table public.content_items (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  post_type public.post_type not null,
  title text not null,
  stage text not null default 'idea'
    check (stage in ('idea', 'script', 'production', 'ready', 'scheduled', 'live')),
  queue_position integer not null default 0,
  media_paths text[] not null default '{}',     -- storage paths in bucket "content", in order
  cover_path text,
  selected_hook smallint check (selected_hook between 1 and 5),
  selected_caption smallint check (selected_caption between 1 and 5),
  song_added boolean not null default false,
  scheduled_for timestamptz,                    -- locked once you schedule it in Instagram
  posted_at timestamptz,
  ig_media_id text,
  permalink text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.content_items (account_id, post_type, stage, queue_position);

-- Up to 5 hook options and 5 caption options per item.
-- A hook may carry its own video variant (media_path); captions are text only.
create table public.content_options (
  id uuid primary key default gen_random_uuid(),
  content_id uuid not null references public.content_items(id) on delete cascade,
  kind text not null check (kind in ('hook', 'caption')),
  idx smallint not null check (idx between 1 and 5),
  body text not null,
  media_path text,
  unique (content_id, kind, idx)
);

-- ── Instagram data (filled by the nightly sync) ─────────────────────────────
create table public.ig_media (
  id text primary key,                           -- Instagram media id
  account_id uuid not null references public.accounts(id) on delete cascade,
  post_type public.post_type,
  media_type text,
  media_product_type text,
  caption text,
  permalink text,
  thumbnail_url text,
  posted_at timestamptz not null,
  content_id uuid references public.content_items(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index on public.ig_media (account_id, posted_at desc);

-- Lifetime totals as of each sync day (so daily change = today - yesterday).
create table public.media_insights (
  media_id text not null references public.ig_media(id) on delete cascade,
  day date not null,
  reach bigint, views bigint, likes bigint, comments bigint,
  shares bigint, saves bigint, total_interactions bigint,
  avg_watch_time_ms bigint, total_watch_time_ms bigint,
  primary key (media_id, day)
);

create table public.account_insights (
  account_id uuid not null references public.accounts(id) on delete cascade,
  day date not null,
  reach bigint, views bigint, accounts_engaged bigint,
  profile_views bigint, follower_count bigint,
  primary key (account_id, day)
);

create table public.ig_comments (
  id text primary key,
  media_id text not null references public.ig_media(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  username text,
  body text,
  commented_at timestamptz not null,
  like_count integer default 0,
  sentiment text check (sentiment in ('positive', 'neutral', 'negative')),
  needs_reply boolean not null default false,
  replied boolean not null default false
);
create index on public.ig_comments (account_id, commented_at desc);

create table public.sync_runs (
  id bigint generated always as identity primary key,
  account_id uuid references public.accounts(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  detail text
);

-- ── Row level security: owner-only on everything below ──────────────────────
do $$
declare t text;
begin
  foreach t in array array['accounts','schedule_slots','content_items','content_options',
                           'ig_media','media_insights','account_insights','ig_comments','sync_runs']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_all on public.%I for all to authenticated
                    using (public.is_owner()) with check (public.is_owner())', t);
  end loop;
end $$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger content_items_touch before update on public.content_items
  for each row execute function public.touch_updated_at();

-- ── Storage: private bucket for videos, slides and covers ───────────────────
insert into storage.buckets (id, name, public, file_size_limit)
values ('content', 'content', false, 104857600)
on conflict (id) do nothing;

create policy content_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'content' and public.is_owner());
create policy content_owner_write on storage.objects for insert to authenticated
  with check (bucket_id = 'content' and public.is_owner());
create policy content_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'content' and public.is_owner());
create policy content_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'content' and public.is_owner());
