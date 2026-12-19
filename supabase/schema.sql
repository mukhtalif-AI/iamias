-- Mission UPSC public site: the whole database. Run once in Supabase > SQL editor.
-- One row per (user, record). Records are the same upsc.* keys the PC site keeps in
-- UPSC_Calude/_data/progress.json: chapter progress, marks, weak spots, puzzles, highlights,
-- notepad (upsc.mynotes.v1), doubts (upsc.doubts.v1), placement test (upsc.placement.v1) ...
-- Nothing else about a person is stored here. Sign-in itself lives in Supabase's auth schema.

create table if not exists public.user_kv (
  user_id    uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  key        text   not null check (key ~ '^upsc\.[A-Za-z0-9_.-]{1,60}$'),
  value      text            check (value is null or length(value) <= 2000000),
  ts         bigint not null,               -- client time of the change (ms); newer wins
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Only the signed-in owner can see or change their rows.
alter table public.user_kv enable row level security;
drop policy if exists "own rows: read"   on public.user_kv;
drop policy if exists "own rows: insert" on public.user_kv;
drop policy if exists "own rows: update" on public.user_kv;
drop policy if exists "own rows: delete" on public.user_kv;
create policy "own rows: read"   on public.user_kv for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.user_kv for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.user_kv for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.user_kv for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_kv from anon;

-- Save a batch of changes. Per key, a change only lands if it is newer than what is stored
-- (two devices editing offline: the later edit wins, same rule as the PC). Each account is
-- capped at 5 MB in total so one account cannot fill the free database.
create or replace function public.put_kv(rows jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  total bigint;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(rows) <> 'array' or jsonb_array_length(rows) > 200 then raise exception 'bad batch'; end if;

  insert into public.user_kv as t (user_id, key, value, ts, updated_at)
  select uid, r->>'key', r->>'value', (r->>'ts')::bigint, now()
  from jsonb_array_elements(rows) r
  on conflict (user_id, key) do update
    set value = excluded.value, ts = excluded.ts, updated_at = now()
    where t.ts <= excluded.ts;

  select coalesce(sum(length(value)), 0) into total from public.user_kv where user_id = uid;
  if total > 5000000 then raise exception 'storage full for this account (5 MB)'; end if;
end;
$$;
revoke all on function public.put_kv(jsonb) from public, anon;
grant execute on function public.put_kv(jsonb) to authenticated;

-- "Delete my account": removes the sign-in and, through the cascade above, every record.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
