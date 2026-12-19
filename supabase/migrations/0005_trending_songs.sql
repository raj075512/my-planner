-- Weekly top-5 Instagram songs per language, picked for posting in the Instagram app (the API can't attach library music).
create table if not exists public.trending_songs (
  id uuid primary key default gen_random_uuid(),
  language text not null,
  week_of date not null,
  rank smallint not null check (rank between 1 and 5),
  title text not null,
  artist text not null,
  basis text not null,          -- why it's on the list, with the source and date
  source_url text,
  preview_url text,             -- Apple's 30-second preview clip (streamed, never re-hosted)
  apple_url text,               -- link back to the song on Apple Music
  created_at timestamptz not null default now(),
  unique (language, week_of, rank)
);
alter table public.trending_songs enable row level security;
create policy owner_all on public.trending_songs for all to authenticated using (private.is_owner()) with check (private.is_owner());

alter table public.content_items
  add column if not exists ig_song_id uuid references public.trending_songs(id) on delete set null;
