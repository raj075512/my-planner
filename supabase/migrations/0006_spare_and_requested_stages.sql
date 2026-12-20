-- Make one (planner): "spare" posts are made ahead by the daily run; "requested" is a Make one with no spare left.
-- Applied to the project on 2026-12-20 (migration "spare_and_requested_stages").
alter table public.content_items drop constraint content_items_stage_check;
alter table public.content_items add constraint content_items_stage_check
  check (stage = any (array['idea', 'script', 'production', 'ready', 'scheduled', 'live', 'spare', 'requested']));
