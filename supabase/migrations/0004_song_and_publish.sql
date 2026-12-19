-- Song preview + direct publishing to Instagram from the content page.
alter table public.content_items
  add column if not exists song_path text,                 -- audio file in the "content" bucket
  add column if not exists song_title text,
  add column if not exists song_start real not null default 0,  -- seconds into the song where the post starts
  add column if not exists ai_label boolean not null default true, -- send is_ai_generated=true when posting
  add column if not exists ig_container_id text,
  add column if not exists publish_status text check (publish_status in ('processing', 'error', 'published')),
  add column if not exists publish_error text;
