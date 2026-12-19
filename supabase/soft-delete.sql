-- IAMIAS: "Delete my account" with a 30-day grace period (user decision 2026-12-19).
-- Run once in Supabase > SQL editor, AFTER schema.sql and owner.sql. Safe to run again.
--
-- Tapping "Delete my account" now only MARKS the account. From that moment its records are hidden and
-- cannot be read or changed. Signing in again within 30 days offers "Restore account". After 30 days
-- a daily job erases the sign-in and, through the cascade in schema.sql, every record, for good.

create schema if not exists private;

create table if not exists public.account_deletions (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
drop policy if exists "own mark: read" on public.account_deletions;
create policy "own mark: read" on public.account_deletions for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.account_deletions from anon;
revoke insert, update, delete on public.account_deletions from authenticated;   -- changed only through the functions below

-- records of a marked account are hidden and frozen
drop policy if exists "own rows: read"   on public.user_kv;
drop policy if exists "own rows: insert" on public.user_kv;
drop policy if exists "own rows: update" on public.user_kv;
drop policy if exists "own rows: delete" on public.user_kv;
create policy "own rows: read"   on public.user_kv for select to authenticated using (user_id = (select auth.uid()) and not exists (select 1 from public.account_deletions d where d.user_id = (select auth.uid())));
create policy "own rows: insert" on public.user_kv for insert to authenticated with check (user_id = (select auth.uid()) and not exists (select 1 from public.account_deletions d where d.user_id = (select auth.uid())));
create policy "own rows: update" on public.user_kv for update to authenticated using (user_id = (select auth.uid()) and not exists (select 1 from public.account_deletions d where d.user_id = (select auth.uid()))) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.user_kv for delete to authenticated using (user_id = (select auth.uid()) and not exists (select 1 from public.account_deletions d where d.user_id = (select auth.uid())));

-- put_kv as in schema.sql, plus a clear message for a marked account
create or replace function public.put_kv(rows jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  total bigint;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.account_deletions d where d.user_id = uid) then raise exception 'account scheduled for deletion'; end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 200 then raise exception 'bad batch'; end if;
  insert into public.user_kv as t (user_id, key, value, ts, updated_at)
  select uid, r->>'key', r->>'value', (r->>'ts')::bigint, now()
  from jsonb_array_elements(rows) r
  on conflict (user_id, key) do update
    set value = excluded.value, ts = excluded.ts, updated_at = now()
    where t.ts <= excluded.ts;
  select coalesce(sum(length(value)), 0) into total from public.user_kv where user_id = uid;
  if total > 5000000 then raise exception 'storage full for this account (5 MB)'; end if;
end $$;
revoke all on function public.put_kv(jsonb) from public, anon;
grant execute on function public.put_kv(jsonb) to authenticated;

-- "Delete my account" (same name the site already calls): mark, do not erase. Returns the erase date.
drop function if exists public.delete_my_account();
create function public.delete_my_account()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare t timestamptz;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.account_deletions (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select requested_at into t from public.account_deletions where user_id = auth.uid();
  return t + interval '30 days';
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- null when the account is normal, else the date it will be erased
create or replace function public.my_deletion()
returns timestamptz language sql stable security definer set search_path = '' as $$
  select requested_at + interval '30 days' from public.account_deletions where user_id = auth.uid()
$$;
revoke all on function public.my_deletion() from public, anon;
grant execute on function public.my_deletion() to authenticated;

-- "Restore account": remove the mark; records come back exactly as they were
create or replace function public.restore_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.account_deletions where user_id = auth.uid();
end $$;
revoke all on function public.restore_my_account() from public, anon;
grant execute on function public.restore_my_account() to authenticated;

-- daily job: erase accounts marked more than 30 days ago (sign-in + every record, via the cascade)
create or replace function private.purge_deleted_accounts()
returns int language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with gone as (
    delete from auth.users u using public.account_deletions d
    where d.user_id = u.id and d.requested_at < now() - interval '30 days'
    returning u.id)
  select count(*) into n from gone;
  return n;
end $$;
revoke all on function private.purge_deleted_accounts() from public, anon, authenticated;

-- security log: also accept 'account_restored' (body otherwise as in owner.sql)
do $do$
begin
  if to_regprocedure('private.caller_ip()') is not null then
    execute $f$
    create or replace function public.log_security(kind text, email text default null, detail text default null)
    returns void language plpgsql security definer set search_path = '' as $b$
    declare v_ip text := private.caller_ip();
    begin
      if kind not in ('signin','signup','signout','signin_failed','code_sent','account_deleted','account_restored') then raise exception 'bad kind'; end if;
      if auth.uid() is null and kind not in ('signin_failed','code_sent') then raise exception 'not signed in'; end if;
      if (select count(*) from private.security_log s where s.ip is not distinct from v_ip and s.at > now() - interval '1 hour') > 30 then return; end if;
      insert into private.security_log (kind, user_id, email, ip, ua, detail)
      values (kind, auth.uid(),
              case when kind in ('signin_failed','code_sent') then left(lower(email), 120) end,
              v_ip, private.caller_ua(), left(detail, 200));
    end $b$;
    $f$;
  end if;
end $do$;

-- schedule (needs pg_cron, already on for owner.sql): every day 22:00 UTC = 3:30 AM India
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('iamias-purge-deleted', '0 22 * * *', 'select private.purge_deleted_accounts()');
  else
    raise notice 'pg_cron is not turned on: turn it on (Database > Extensions), then run this file again';
  end if;
end $do$;
