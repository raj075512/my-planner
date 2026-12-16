-- Security advisor fixes (2026-12-17).
--
-- 1. is_owner() lived in `public`, which the Data API exposes, so anyone could
--    call it as an RPC. Move it to a schema the API doesn't expose. Policies
--    reference functions by OID, so every existing policy keeps working.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_owner() set schema private;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- 2. Supabase's own event-trigger helper: nobody needs to call it over the API.
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname = 'rls_auto_enable') then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- 3. Indexes for foreign keys used in joins and deletes.
create index if not exists ig_comments_media_id_idx on public.ig_comments (media_id);
create index if not exists ig_media_content_id_idx on public.ig_media (content_id);
create index if not exists sync_runs_account_id_idx on public.sync_runs (account_id);
