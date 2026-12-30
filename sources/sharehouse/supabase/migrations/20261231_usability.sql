-- =====================================================================
-- 使いやすさの見直し（初めて使う人の目線・監査役の指摘）
--   1) 締めの取り消し：直前の締めで、送金が1件も済んでいなければ取り消せる
--   2) 「今月はなし」の取り消し
--   3) 再設定コードの記録と本人へのお知らせ：
--      メンバーが自分あての再設定コードを出したこと・それでパスワードが変わったことを、本人が見られる。
--      心当たりがなければ本人がコードを止められる（パスワードを変えたときも止める）
--   4) 締めの取り消しを「誰が・いつ」記録する
-- =====================================================================

-- ---------- 1) 締めの取り消し ----------
create table if not exists public.reopen_logs (
  id            uuid primary key default gen_random_uuid(),
  house_id      uuid not null references public.houses (id) on delete cascade,
  seq           int not null,
  period_from   date,
  period_to     date,
  total         bigint not null,
  currency      text not null check (currency in ('JPY', 'EUR')),
  expense_count int not null,
  reopened_by   uuid references public.profiles (id) on delete set null,
  reopened_at   timestamptz not null default now()
);
create index if not exists reopen_logs_house_idx on public.reopen_logs (house_id, reopened_at desc);
alter table public.reopen_logs enable row level security;
drop policy if exists reopen_logs_select on public.reopen_logs;
create policy reopen_logs_select on public.reopen_logs for select to authenticated using (private.is_member(house_id));
revoke all on table public.reopen_logs from anon, authenticated;
grant select on table public.reopen_logs to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.reopen_logs;
exception when duplicate_object or undefined_object then null; end $$;

create or replace function public.reopen_closing(p_closing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_c public.closings; v_cur text; v_uid uuid;
begin
  select * into v_c from public.closings where id = p_closing;
  if v_c.id is null then perform private.err('NOT_FOUND'); end if;
  v_uid := private.require_member(v_c.house_id);
  -- 締め・通貨の変更と同時に走らないよう、同じ鍵を取る
  perform pg_advisory_xact_lock(hashtextextended(v_c.house_id::text, 0));
  if exists (select 1 from public.closings where house_id = v_c.house_id and seq > v_c.seq) then
    perform private.err('NOT_LATEST_CLOSING');
  end if;
  if exists (select 1 from public.closing_transfers where closing_id = p_closing and (sent_at is not null or received_at is not null)) then
    perform private.err('TRANSFERS_STARTED');
  end if;
  -- 締めたあとに通貨を変えていたら戻せない（戻すと金額の意味が変わる）
  select currency into v_cur from public.houses where id = v_c.house_id;
  if v_cur <> v_c.currency then perform private.err('CURRENCY_CHANGED'); end if;
  -- 未精算の支出があると、締めた分と混ざるので戻せない
  if exists (select 1 from public.expenses where house_id = v_c.house_id and closing_id is null) then
    perform private.err('HAS_OPEN_EXPENSES_AFTER');
  end if;
  insert into public.reopen_logs (house_id, seq, period_from, period_to, total, currency, expense_count, reopened_by)
  values (v_c.house_id, v_c.seq, v_c.period_from, v_c.period_to, v_c.total, v_c.currency, v_c.expense_count, v_uid);
  update public.expenses set closing_id = null where closing_id = p_closing;
  delete from public.closing_transfers where closing_id = p_closing;
  delete from public.closings where id = p_closing;
end $$;

-- ---------- 2) 「今月はなし」の取り消し ----------
create or replace function public.unskip_recurring(p_id uuid, p_month date) returns void
language plpgsql security definer set search_path = '' as $$
declare v_house uuid;
begin
  select house_id into v_house from public.recurring_expenses where id = p_id;
  if v_house is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(v_house);
  delete from public.recurring_skips where recurring_id = p_id and month = date_trunc('month', p_month)::date;
end $$;

-- ---------- 3) 再設定コードの記録 ----------
create table if not exists private.reset_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  issued_by  uuid not null references public.profiles (id) on delete cascade,
  issued_at  timestamptz not null default now(),
  used_at    timestamptz,
  revoked_at timestamptz
);
alter table private.reset_events add column if not exists revoked_at timestamptz;
create index if not exists reset_events_user_idx on private.reset_events (user_id, issued_at desc);
revoke all on table private.reset_events from public, anon, authenticated;

create or replace function public.issue_reset_code(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  b bytea := extensions.gen_random_bytes(4);
  v_code text;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if p_user = v_uid then perform private.err('SELF_RESET'); end if;
  if not exists (
    select 1 from public.house_members hm1 join public.house_members hm2 on hm2.house_id = hm1.house_id
    where hm1.user_id = v_uid and hm2.user_id = p_user) then
    perform private.err('NOT_MEMBER');
  end if;
  v_code := lpad(((((get_byte(b, 0)::bigint << 24) | (get_byte(b, 1) << 16) | (get_byte(b, 2) << 8) | get_byte(b, 3)) % 1000000))::text, 6, '0');
  insert into private.reset_codes (user_id, code_hash, issued_by, expires_at, attempts)
  values (p_user, extensions.crypt(v_code, extensions.gen_salt('bf', 8)), v_uid, now() + interval '30 minutes', 0)
  on conflict (user_id) do update set code_hash = excluded.code_hash, issued_by = excluded.issued_by,
    expires_at = excluded.expires_at, attempts = 0;
  -- 本人があとで「誰がいつ出したか」を見られるように残す
  insert into private.reset_events (user_id, issued_by) values (p_user, v_uid);
  return v_code;
end $$;

create or replace function public.consume_reset_code(p_email text, p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; r private.reset_codes;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_user is null then return null; end if;
  select * into r from private.reset_codes where user_id = v_user for update;
  if r.user_id is null then return null; end if;
  if r.expires_at < now() or r.attempts >= 5 then
    delete from private.reset_codes where user_id = v_user;
    return null;
  end if;
  if extensions.crypt(coalesce(p_code, ''), r.code_hash) <> r.code_hash then
    update private.reset_codes set attempts = attempts + 1 where user_id = v_user;
    return null;
  end if;
  delete from private.reset_codes where user_id = v_user;
  -- そのコードでパスワードが変わったことを残す
  update private.reset_events set used_at = now()
  where id = (select id from private.reset_events where user_id = v_user and used_at is null order by issued_at desc limit 1);
  return v_user;
end $$;

-- 自分あての再設定コードの記録（30日分）。コードそのものは返さない。
-- code_active＝いま使えるコードが残っているか（いちばん新しい記録にだけ意味がある）
drop function if exists public.my_reset_events();
create or replace function public.my_reset_events()
returns table (id uuid, issued_by uuid, issued_by_name text, issued_at timestamptz, used_at timestamptz, revoked_at timestamptz, code_active boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.issued_by, p.display_name, e.issued_at, e.used_at, e.revoked_at,
         exists (select 1 from private.reset_codes c where c.user_id = e.user_id and c.expires_at > now() and c.attempts < 5)
  from private.reset_events e
  left join public.profiles p on p.id = e.issued_by
  where e.user_id = (select auth.uid()) and e.issued_at > now() - interval '30 days'
  order by e.issued_at desc
$$;

-- 自分あてに出ている再設定コードを止める（心当たりがないとき・パスワードを変えたとき）。止めた件数を返す
create or replace function public.revoke_my_reset_code() returns int
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); n int;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  delete from private.reset_codes where user_id = v_uid;
  get diagnostics n = row_count;
  update private.reset_events set revoked_at = now() where user_id = v_uid and used_at is null and revoked_at is null;
  return n;
end $$;

revoke all on function public.reopen_closing(uuid), public.unskip_recurring(uuid, date), public.my_reset_events(), public.revoke_my_reset_code() from public, anon;
grant execute on function public.reopen_closing(uuid), public.unskip_recurring(uuid, date), public.my_reset_events(), public.revoke_my_reset_code() to authenticated;
revoke all on function public.issue_reset_code(uuid) from public, anon;
grant execute on function public.issue_reset_code(uuid) to authenticated;
revoke all on function public.consume_reset_code(text, text) from public, anon, authenticated;
grant execute on function public.consume_reset_code(text, text) to service_role;
