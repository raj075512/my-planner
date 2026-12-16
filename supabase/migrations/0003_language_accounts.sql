-- Rename the existing account, then add the 5 language accounts with the default slots.
update public.accounts set username = 'pocketcalorie.uk', display_name = 'PocketCalorie UK', language = 'en', timezone = 'Europe/London'
where username = 'pocketcalorie';

with new_accounts as (
  insert into public.accounts (username, display_name, language, timezone)
  select * from (values
    ('pocketcalorie.es', 'PocketCalorie ES', 'es', 'Europe/Madrid'),
    ('pocketcalorie.fr', 'PocketCalorie FR', 'fr', 'Europe/Paris'),
    ('pocketcalorie.de', 'PocketCalorie DE', 'de', 'Europe/Berlin'),
    ('pocketcalorie.jp', 'PocketCalorie JP', 'ja', 'Asia/Tokyo'),
    ('pocketcalorie.br', 'PocketCalorie BR', 'pt', 'America/Sao_Paulo')
  ) v(username, display_name, language, timezone)
  where not exists (select 1 from public.accounts a where a.username = v.username)
  returning id
)
insert into public.schedule_slots (account_id, post_type, time_of_day)
select n.id, s.t::public.post_type, s.tm::time from new_accounts n
cross join (values ('reel','07:00'),('reel','15:00'),('reel','23:00'),('carousel','11:00'),('carousel','19:00'),('slideshow','13:00'),('slideshow','21:00')) s(t, tm);
