-- IAMIAS owner tools: the owner dashboard, the visitor tracker, the security log and the daily email.
-- Run once in Supabase > SQL editor AFTER supabase/schema.sql. Safe to run again (it replaces, never drops data).
--
-- Who can see what
--   * Visitors and students can only ADD rows through two small functions (log_events, log_security).
--     They can never read anything back.
--   * Only the owner's PC (pc_key) can read the reports (owner_report, owner_security).
--   * Everything lives in the "private" schema, which the website's public key cannot reach at all.
--   * No service-role key is needed anywhere. The dashboard exists only in the PC site and its server
--     sends a long key read from a file on the PC; the database checks it.
--
-- Before running, replace the two placeholders near the bottom (search for CHANGE-ME):
--   OWNER-PC-KEY      the "key" in D:\UPSC\_owner_setup\owner-pc.json on the owner's PC
--   EVENTS-SECRET     the long random text that is also in the public site's server setting EVENTS_SECRET

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- who is the owner ----------
create table if not exists private.owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create table if not exists private.config (k text primary key, v text not null);

create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where user_id = auth.uid());
$$;

-- Caller's IP as the database gateway saw it (first hop). Used ONLY by the security log.
create or replace function private.caller_ip() returns text
language sql stable set search_path = '' as $$
  select nullif(left(trim(coalesce(
    (nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip'),
    split_part((nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for'), ',', 1),
    (nullif(current_setting('request.headers', true), '')::json ->> 'x-real-ip'), '')), 64), '');
$$;
create or replace function private.caller_ua() returns text
language sql stable set search_path = '' as $$
  select left(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', 300);
$$;

-- ---------- 1. visitor tracker (no IP, no cookies, no names) ----------
-- One row per page view ('view'), per time update on that view ('time') or per step ('lesson_start' ...).
-- visitor = random id kept in that browser; visit = random id for one sitting. Kept 90 days.
create table if not exists private.events (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  visitor   text not null,
  visit     text not null,
  seq       int  not null default 0,          -- page number within the visit (1 = landing page)
  name      text not null,
  path      text,
  ref       text,                             -- site they came from (host only), first page of a visit
  src       text,                             -- utm_source / campaign tag, if the link had one
  ms        int,                              -- seconds on page x1000 (only on 'time' rows)
  depth     smallint,                         -- how far down they scrolled, %
  props     jsonb,
  country   text, region text, city text,     -- from the host's location guess, never an IP
  device    text, os text, browser text,
  lang      text,
  signed_in boolean not null default false,
  age_group text,                             -- unused (no age question; user 2026-12-18)
  gender text                                 -- only if the visitor chose to answer the optional question
);
create index if not exists events_at on private.events (at);
create index if not exists events_visit on private.events (visit, seq);

create or replace function public.log_events(secret text, rows jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if secret is null or secret <> coalesce((select v from private.config where k = 'events_secret'), '#none#') then
    raise exception 'not allowed';
  end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 60 then raise exception 'bad batch'; end if;
  -- runaway guard for the free database: stop storing past 200,000 events in a day
  if (select count(*) from private.events where at > now() - interval '1 day') > 200000 then return 0; end if;
  insert into private.events (visitor, visit, seq, name, path, ref, src, ms, depth, props,
                              country, region, city, device, os, browser, lang, signed_in, age_group, gender)
  select left(r->>'visitor', 40), left(r->>'visit', 40), least(greatest(coalesce((r->>'seq')::int, 0), 0), 10000),
         left(r->>'name', 40), left(r->>'path', 200), left(r->>'ref', 120), left(r->>'src', 80),
         least(greatest((r->>'ms')::bigint, 0), 86400000)::int, least(greatest((r->>'depth')::int, 0), 100)::smallint,
         case when jsonb_typeof(r->'props') = 'object' and length((r->'props')::text) <= 500 then r->'props' end,
         left(r->>'country', 4), left(r->>'region', 60), left(r->>'city', 60),
         left(r->>'device', 12), left(r->>'os', 20), left(r->>'browser', 20), left(r->>'lang', 12),
         coalesce((r->>'signed_in')::boolean, false),
         null,
         case when r->>'gender' in ('woman','man','other','skip') then r->>'gender' end
  from jsonb_array_elements(rows) r
  where coalesce(r->>'visitor', '') <> '' and coalesce(r->>'visit', '') <> '' and coalesce(r->>'name', '') ~ '^[a-z_]{2,40}$';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.log_events(text, jsonb) from public;
grant execute on function public.log_events(text, jsonb) to anon, authenticated;

-- ---------- 2. security log (WITH IP, owner-only, kept 180 days) ----------
create table if not exists private.security_log (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  kind    text not null,      -- signin, signup, signout, signin_failed, code_sent, account_deleted, owner_view
  user_id uuid,               -- null for failed attempts
  email   text,               -- only for failed attempts and code requests (to spot abuse of one address)
  ip      text,
  ua      text,
  detail  text
);
create index if not exists security_log_at on private.security_log (at);

-- Extra lock: row-level security on every private table with no policies = no direct access for anyone.
-- The functions above run as the table owner, which RLS does not block.
alter table private.owners enable row level security;
alter table private.config enable row level security;
alter table private.events enable row level security;
alter table private.security_log enable row level security;

create or replace function public.log_security(kind text, email text default null, detail text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ip text := private.caller_ip();
begin
  if kind not in ('signin','signup','signout','signin_failed','code_sent','account_deleted') then raise exception 'bad kind'; end if;
  -- failed / code rows come from signed-out visitors: cap 30 per IP per hour so nobody can flood the log
  if auth.uid() is null and kind not in ('signin_failed','code_sent') then raise exception 'not signed in'; end if;
  if (select count(*) from private.security_log s where s.ip is not distinct from v_ip and s.at > now() - interval '1 hour') > 30 then return; end if;
  insert into private.security_log (kind, user_id, email, ip, ua, detail)
  values (kind, auth.uid(),
          case when kind in ('signin_failed','code_sent') then left(lower(email), 120) end,
          v_ip, private.caller_ua(), left(detail, 200));
end $$;
revoke all on function public.log_security(text, text, text) from public;
grant execute on function public.log_security(text, text, text) to anon, authenticated;

-- ---------- 3. the owner's report ----------
-- The dashboard runs ONLY on the owner's PC (user, 2026-12-18). The PC site's server sends pc_key, a long
-- random text kept in a file on that PC (D:\UPSC\_owner_setup\owner-pc.json) and here in private.config.
-- A signed-in account listed in private.owners is also accepted (spare door; not used by any page).
create or replace function private.owner_ok(pc_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner()
      or (pc_key is not null and length(pc_key) >= 32
          and pc_key = (select v from private.config where k = 'owner_pc_key'));
$$;

-- days: how far back the charts go (7..90). Everything is counted in India time.
drop function if exists public.owner_report(int);
drop function if exists public.owner_security(int);
create or replace function public.owner_report(days int default 30, pc_key text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d int := least(greatest(coalesce(days, 30), 1), 90);
  since timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' - make_interval(days => d - 1);
  out jsonb;
begin
  if not private.owner_ok(pc_key) then raise exception 'owner only'; end if;
  insert into private.security_log (kind, user_id, ip, ua, detail)
    values ('owner_view', auth.uid(), private.caller_ip(), private.caller_ua(), 'report ' || d || ' days');

  with
  u as (select id, created_at, last_sign_in_at, coalesce(raw_app_meta_data->>'provider', 'email') as provider from auth.users),
  kv as (select user_id, key, value, updated_at from public.user_kv),
  prog as (  -- one row per (user, chapter) from upsc.progress.v1
    select k.user_id, c.key as chapter, split_part(c.key, '/', 1) as subject, (c.value ? 'passed') as passed
    from kv k, lateral jsonb_each(case when k.value ~ '^\s*\{' then k.value::jsonb else '{}'::jsonb end) c
    where k.key = 'upsc.progress.v1'),
  weak as (  -- one row per open weak spot from upsc.weak.v1
    select k.user_id, w.value->>'chapter' as chapter, coalesce(w.value->>'chapterTitle', w.value->>'chapter') as title,
           left(coalesce(w.value->>'concept', w.value->>'label'), 140) as concept
    from kv k, lateral jsonb_each(case when k.value ~ '^\s*\{' then k.value::jsonb else '{}'::jsonb end) w
    where k.key = 'upsc.weak.v1'),
  prof as (
    select (k.value::jsonb)->>'gender' as gender
    from kv k where k.key = 'upsc.profile.v1' and k.value ~ '^\s*\{'),
  ev as (select * from private.events where at >= since),
  views as (select visit, seq, path, visitor, at, ref, src, country, region, city, device, os, browser from ev where name = 'view'),
  times as (select visit, seq, max(ms) ms, max(depth) depth from ev where name = 'time' group by 1, 2),
  pv as (select v.*, t.ms, t.depth, lead(v.path) over (partition by v.visit order by v.seq) as next_path,
                row_number() over (partition by v.visit order by v.seq desc) as from_end
         from views v left join times t using (visit, seq)),
  dayz as (select generate_series(since at time zone 'Asia/Kolkata', now() at time zone 'Asia/Kolkata', interval '1 day')::date as day)
  select jsonb_build_object(
    'generated_at', now(),
    'days', d,
    'users', jsonb_build_object(
      'total', (select count(*) from u),
      'today', (select count(*) from u where (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date),
      'by_provider', (select coalesce(jsonb_object_agg(provider, n), '{}') from (select provider, count(*) n from u group by 1) x),
      'active_1', (select count(distinct user_id) from kv where updated_at > now() - interval '1 day'),
      'active_7', (select count(distinct user_id) from kv where updated_at > now() - interval '7 days'),
      'active_30', (select count(distinct user_id) from kv where updated_at > now() - interval '30 days'),
      'signed_in_7', (select count(*) from u where last_sign_in_at > now() - interval '7 days'),
      'per_day', (select jsonb_agg(jsonb_build_object('day', day,
                    'new', (select count(*) from u where (created_at at time zone 'Asia/Kolkata')::date = day),
                    'active', (select count(distinct user_id) from kv where (updated_at at time zone 'Asia/Kolkata')::date = day)) order by day) from dayz)),
    'study', jsonb_build_object(
      'students_with_progress', (select count(distinct user_id) from prog),
      'chapters', (select coalesce(jsonb_agg(x order by x.started desc), '[]') from (
          select chapter, subject, count(*) started, count(*) filter (where passed) passed from prog group by 1, 2 order by 3 desc limit 25) x),
      'subjects', (select coalesce(jsonb_agg(x order by x.students desc), '[]') from (
          select subject, count(distinct user_id) students, count(*) chapters_started, count(*) filter (where passed) chapters_passed from prog group by 1) x),
      'weak_chapters', (select coalesce(jsonb_agg(x order by x.spots desc), '[]') from (
          select chapter, max(title) title, count(*) spots, count(distinct user_id) students from weak where chapter is not null group by 1 order by 3 desc limit 15) x),
      'weak_concepts', (select coalesce(jsonb_agg(x order by x.students desc), '[]') from (
          select concept, max(title) chapter, count(distinct user_id) students from weak where concept is not null group by 1 order by 3 desc limit 15) x),
      'placement_taken', (select count(*) from kv where key = 'upsc.placement.v1' and value is not null),
      'xp', (select jsonb_build_object('median', percentile_cont(0.5) within group (order by xp), 'max', max(xp), 'students', count(*))
             from (select ((value::jsonb)->>'xp')::numeric xp from kv where key = 'upsc.game.v1' and value ~ '"xp"\s*:\s*[0-9]') g)),
    'people', jsonb_build_object(  -- totals only, from the optional question
      'gender_accounts', (select coalesce(jsonb_object_agg(coalesce(gender, 'not answered'), n), '{}') from (select gender, count(*) n from prof group by 1) x),
      'gender_visitors', (select coalesce(jsonb_object_agg(gender, n), '{}') from (select gender, count(distinct visitor) n from ev where gender is not null group by 1) x)),
    'traffic', jsonb_build_object(
      'visitors', (select count(distinct visitor) from views),
      'visits', (select count(distinct visit) from views),
      'page_views', (select count(*) from views),
      'avg_visit_seconds', (select round(avg(s) / 1000) from (select visit, sum(ms) s from pv group by 1) x),
      'per_day', (select jsonb_agg(jsonb_build_object('day', day,
                    'visitors', (select count(distinct visitor) from views where (at at time zone 'Asia/Kolkata')::date = day),
                    'views', (select count(*) from views where (at at time zone 'Asia/Kolkata')::date = day)) order by day) from dayz),
      'pages', (select coalesce(jsonb_agg(x order by x.views desc), '[]') from (
          select path, count(*) views, count(distinct visitor) visitors, round(avg(ms) / 1000) avg_seconds,
                 round(avg(depth)) avg_scroll, count(*) filter (where from_end = 1) exits,
                 round(100.0 * count(*) filter (where from_end = 1) / count(*)) exit_pct
          from pv group by 1 order by 2 desc limit 40) x),
      'landing', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select path, count(*) visits, round(100.0 * count(*) filter (where next_path is null) / count(*)) bounce_pct
          from pv where seq = 1 group by 1 order by 2 desc limit 15) x),
      'flows', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
          select path as from_path, next_path as to_path, count(*) n from pv where next_path is not null and next_path <> path
          group by 1, 2 order by 3 desc limit 25) x),
      'sources', (select coalesce(jsonb_agg(x order by x.visits desc), '[]') from (
          select coalesce(nullif(src, ''), nullif(ref, ''), 'direct / app') source, count(*) visits from views where seq = 1 group by 1 order by 2 desc limit 20) x),
      'places', (select coalesce(jsonb_agg(x order by x.visitors desc), '[]') from (
          select country, region, city, count(distinct visitor) visitors from views group by 1, 2, 3 order by 4 desc limit 30) x),
      'countries', (select coalesce(jsonb_object_agg(coalesce(country, '?'), n), '{}') from (select country, count(distinct visitor) n from views group by 1) x),
      'devices', (select coalesce(jsonb_object_agg(coalesce(device, '?'), n), '{}') from (select device, count(distinct visitor) n from views group by 1) x),
      'os', (select coalesce(jsonb_object_agg(coalesce(os, '?'), n), '{}') from (select os, count(distinct visitor) n from views group by 1) x),
      'browsers', (select coalesce(jsonb_object_agg(coalesce(browser, '?'), n), '{}') from (select browser, count(distinct visitor) n from views group by 1) x)),
    'funnels', jsonb_build_array(
      (select jsonb_build_object('name', 'Level test', 'steps', jsonb_build_array(
          jsonb_build_object('label', 'Opened the level test', 'n', (select count(distinct visitor) from ev where name = 'view' and path = '/placement')),
          jsonb_build_object('label', 'Started it', 'n', (select count(distinct visitor) from ev where name = 'placement_start')),
          jsonb_build_object('label', 'Finished it', 'n', (select count(distinct visitor) from ev where name = 'placement_done'))))),
      (select jsonb_build_object('name', 'Chapter', 'steps', jsonb_build_array(
          jsonb_build_object('label', 'Opened a chapter', 'n', (select count(distinct visitor) from ev where name = 'view' and path like '/topic/%')),
          jsonb_build_object('label', 'Started the guided lesson', 'n', (select count(distinct visitor) from ev where name = 'lesson_start')),
          jsonb_build_object('label', 'Passed the lesson check', 'n', (select count(distinct visitor) from ev where name = 'lesson_pass'))))),
      (select jsonb_build_object('name', 'Practice', 'steps', jsonb_build_array(
          jsonb_build_object('label', 'Opened practice', 'n', (select count(distinct visitor) from ev where name = 'view' and path like '/practice%')),
          jsonb_build_object('label', 'Finished a quiz', 'n', (select count(distinct visitor) from ev where name = 'quiz_done'))))),
      (select jsonb_build_object('name', 'Sign-up', 'steps', jsonb_build_array(
          jsonb_build_object('label', 'Visitors', 'n', (select count(distinct visitor) from views)),
          jsonb_build_object('label', 'Opened sign-in', 'n', (select count(distinct visitor) from ev where name = 'view' and path = '/account')),
          jsonb_build_object('label', 'Signed in', 'n', (select count(distinct visitor) from ev where signed_in)))))),
    'quizzes', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select props->>'chapter' chapter, count(*) n, round(avg(case when props->>'pct' ~ '^[0-9.]+$' then (props->>'pct')::numeric end)) avg_pct
        from ev where name in ('quiz_done', 'lesson_pass', 'lesson_fail') and props ? 'chapter' and props->>'pct' ~ '^[0-9.]+$'
        group by 1 order by 2 desc limit 20) x),
    'health', jsonb_build_object(
      'db_bytes', pg_database_size(current_database()),
      'db_limit_bytes', 500 * 1024 * 1024,
      'user_kv_rows', (select count(*) from public.user_kv),
      'user_kv_bytes', (select coalesce(sum(length(value)), 0) from public.user_kv),
      'events_rows', (select count(*) from private.events),
      'events_last', (select max(at) from private.events),
      'security_rows', (select count(*) from private.security_log),
      'failed_signins_24h', (select count(*) from private.security_log where kind = 'signin_failed' and at > now() - interval '1 day'),
      'last_email', (select v from private.config where k = 'last_daily_email'))
  ) into out;
  return out;
end $$;
revoke all on function public.owner_report(int, text) from public;
grant execute on function public.owner_report(int, text) to anon, authenticated;

-- Security log for the owner: newest first, with IPs.
create or replace function public.owner_security(lim int default 200, pc_key text default null)
returns table (at timestamptz, kind text, account text, ip text, device text, detail text)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.owner_ok(pc_key) then raise exception 'owner only'; end if;
  return query
    select s.at, s.kind, coalesce(u.email, s.email), s.ip, left(s.ua, 120), s.detail
    from private.security_log s left join auth.users u on u.id = s.user_id
    order by s.at desc limit least(greatest(coalesce(lim, 200), 1), 1000);
end $$;
revoke all on function public.owner_security(int, text) from public;
grant execute on function public.owner_security(int, text) to anon, authenticated;

drop function if exists public.am_i_owner();

-- ---------- 4. daily summary email (9 PM India time) ----------
create or replace function private.daily_summary() returns jsonb
language sql stable security definer set search_path = '' as $$
  with t as (select (now() at time zone 'Asia/Kolkata')::date as today)
  select jsonb_build_object(
    'new_today', (select count(*) from auth.users, t where (created_at at time zone 'Asia/Kolkata')::date = t.today),
    'total', (select count(*) from auth.users),
    'active_today', (select count(distinct user_id) from public.user_kv, t where (updated_at at time zone 'Asia/Kolkata')::date = t.today),
    'visitors_today', (select count(distinct visitor) from private.events, t where name = 'view' and (at at time zone 'Asia/Kolkata')::date = t.today),
    'views_today', (select count(*) from private.events, t where name = 'view' and (at at time zone 'Asia/Kolkata')::date = t.today),
    'failed_signins', (select count(*) from private.security_log where kind = 'signin_failed' and at > now() - interval '1 day'),
    'top_pages', (select coalesce(string_agg(path || ' (' || n || ')', ', '), '-') from (
        select path, count(*) n from private.events, t where name = 'view' and (at at time zone 'Asia/Kolkata')::date = t.today
        group by 1 order by 2 desc limit 5) x),
    'db_mb', round(pg_database_size(current_database()) / 1048576.0, 1));
$$;

create or replace function private.send_daily_summary() returns void
language plpgsql security definer set search_path = '' as $$
declare
  s jsonb := private.daily_summary();
  key text := (select decrypted_secret from vault.decrypted_secrets where name = 'email_api_key' limit 1);
  to_addr text := coalesce((select v from private.config where k = 'summary_to'), 'iamias.help@gmail.com');
  subj text; body text;
begin
  if key is null then raise notice 'no email_api_key in Vault'; return; end if;
  subj := 'IAMIAS today: ' || (s->>'new_today') || ' new user' || case when (s->>'new_today') = '1' then '' else 's' end
          || ', ' || (s->>'total') || ' total';
  body := '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1f3038">'
       || '<h2 style="color:#0d7480;margin:0 0 8px">IAMIAS daily summary</h2>'
       || '<p><b>' || (s->>'new_today') || '</b> new users today, <b>' || (s->>'total') || '</b> in total.</p>'
       || '<p>' || (s->>'active_today') || ' signed-in students studied today. '
       || (s->>'visitors_today') || ' visitors viewed ' || (s->>'views_today') || ' pages.</p>'
       || '<p>Most viewed today: ' || (s->>'top_pages') || '</p>'
       || '<p>Failed sign-ins in the last 24 hours: ' || (s->>'failed_signins') || '. Database used: ' || (s->>'db_mb') || ' MB of 500 MB.</p>'
       || '<p>Open the owner dashboard on your PC: <a href="http://localhost:3000/owner" style="color:#0d7480">localhost:3000/owner</a></p></div>';
  perform net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', key, 'content-type', 'application/json', 'accept', 'application/json'),
    body := jsonb_build_object(
      'sender', jsonb_build_object('name', 'IAMIAS', 'email', coalesce((select v from private.config where k = 'summary_from'), 'iamias.help@gmail.com')),
      'to', jsonb_build_array(jsonb_build_object('email', to_addr)),
      'subject', subj, 'htmlContent', body));
  insert into private.config (k, v) values ('last_daily_email', now()::text)
    on conflict (k) do update set v = excluded.v;
end $$;

-- ---------- 5. clean-up rules ----------
create or replace function private.prune() returns void
language sql security definer set search_path = '' as $$
  delete from private.events where at < now() - interval '90 days';
  delete from private.security_log where at < now() - interval '180 days';
$$;

-- ---------- 6. settings (CHANGE-ME) and schedules ----------
insert into private.config (k, v) values ('events_secret', 'CHANGE-ME-EVENTS-SECRET')
  on conflict (k) do update set v = excluded.v;
insert into private.config (k, v) values ('owner_pc_key', 'CHANGE-ME-OWNER-PC-KEY')
  on conflict (k) do update set v = excluded.v;

-- These two need the pg_cron and pg_net extensions (Database > Extensions). Times are UTC:
-- 15:30 UTC = 9:00 PM India time; clean-up at 03:00 India time.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('iamias-daily-summary', '30 15 * * *', 'select private.send_daily_summary()');
    perform cron.schedule('iamias-prune', '30 21 * * *', 'select private.prune()');
  else
    raise notice 'pg_cron is not turned on yet: turn it on, then run this file again';
  end if;
end $$;

-- Quick check (both should say true):
select (select v <> 'CHANGE-ME-EVENTS-SECRET' from private.config where k = 'events_secret') as tracker_ready,
       (select v <> 'CHANGE-ME-OWNER-PC-KEY' and length(v) >= 32 from private.config where k = 'owner_pc_key') as dashboard_ready;
