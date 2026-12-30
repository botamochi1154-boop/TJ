-- =====================================================================
-- 追加（2026-12-30）：3人専用から「シェアハウスや、いっしょに暮らすグループ」用へ
-- - 1グループ最大20人。1人が複数のグループに入れる
-- - 返金（メンバー間の直接の送金）を記録できる（expenses.kind = 'transfer'）
-- - 毎月の固定費（家賃・ネット代など）を自動で記録。金額が毎月変わるもの（光熱費など）は入力待ちにする
-- - 締めは、画面側で計算した最小回数の送金案を受け取り、DB が「全員の差額が0になるか」を検証して保存
-- =====================================================================

-- ---------- 人数・複数グループ ----------
create function private.max_members() returns int language sql immutable set search_path = '' as $$ select 20 $$;

alter table public.house_members drop constraint house_members_user_id_key;
create index house_members_user_idx on public.house_members (user_id);

create function private.is_member(p_house uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.house_members where house_id = p_house and user_id = (select auth.uid()))
$$;
create function private.shares_house(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.house_members a join public.house_members b on b.house_id = a.house_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user)
$$;

drop policy profiles_select on public.profiles;
drop policy houses_select on public.houses;
drop policy house_members_select on public.house_members;
drop policy closings_select on public.closings;
drop policy expenses_select on public.expenses;
drop policy expense_shares_select on public.expense_shares;
drop policy budgets_select on public.budgets;
drop policy closing_transfers_select on public.closing_transfers;
drop function private.my_house();

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_house(id));
create policy houses_select on public.houses for select to authenticated using (private.is_member(id));
create policy house_members_select on public.house_members for select to authenticated using (private.is_member(house_id));
create policy closings_select on public.closings for select to authenticated using (private.is_member(house_id));
create policy expenses_select on public.expenses for select to authenticated using (private.is_member(house_id));
create policy expense_shares_select on public.expense_shares for select to authenticated
  using (exists (select 1 from public.expenses e where e.id = expense_id and private.is_member(e.house_id)));
create policy budgets_select on public.budgets for select to authenticated using (private.is_member(house_id));
create policy closing_transfers_select on public.closing_transfers for select to authenticated using (private.is_member(house_id));

create or replace function public.create_house(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if char_length(v_name) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  if (select count(*) from public.house_members where user_id = v_uid) >= 10 then perform private.err('TOO_MANY_HOUSES'); end if;
  insert into public.houses (name, invite_code, created_by) values (v_name, private.new_invite_code(), v_uid) returning id into v_id;
  insert into public.house_members (house_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;

create or replace function public.house_preview(p_code text)
returns table (house_name text, member_count int, is_full boolean)
language sql stable security definer set search_path = '' as $$
  select h.name, count(m.user_id)::int, count(m.user_id) >= private.max_members()
  from public.houses h left join public.house_members m on m.house_id = h.id
  where h.invite_code = upper(btrim(p_code)) group by h.id
$$;

create or replace function public.join_house(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  select id into v_id from public.houses where invite_code = upper(btrim(coalesce(p_code, ''))) for update;
  if v_id is null then perform private.err('INVALID_CODE'); end if;
  if exists (select 1 from public.house_members where house_id = v_id and user_id = v_uid) then return v_id; end if;
  if (select count(*) from public.house_members where user_id = v_uid) >= 10 then perform private.err('TOO_MANY_HOUSES'); end if;
  if (select count(*) from public.house_members where house_id = v_id) >= private.max_members() then perform private.err('HOUSE_FULL'); end if;
  insert into public.house_members (house_id, user_id) values (v_id, v_uid);
  return v_id;
end $$;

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
  return v_code;
end $$;

-- ---------- 毎月の固定費 ----------
create table public.recurring_expenses (
  id           uuid primary key default gen_random_uuid(),
  house_id     uuid not null references public.houses (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 40),
  category     public.sh_category not null,
  amount       bigint check (amount between 1 and 100000000), -- null = 金額は毎月入力（光熱費など）
  paid_by      uuid not null references public.profiles (id),
  split_method public.sh_split not null,
  users        uuid[] not null,
  inputs       bigint[],
  day_of_month int not null check (day_of_month between 1 and 31), -- 月末より大きい日は月末日
  start_month  date not null check (extract(day from start_month) = 1),
  active       boolean not null default true,
  created_by   uuid not null references public.profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (amount is not null or split_method <> 'exact')
);
create index recurring_expenses_house_idx on public.recurring_expenses (house_id);

-- 支出の種類と、固定費から作られたかの印
alter table public.expenses
  add column kind text not null default 'expense' check (kind in ('expense', 'transfer')),
  add column recurring_id uuid references public.recurring_expenses (id) on delete set null,
  add column recurring_month date;
create unique index expenses_recurring_month_key on public.expenses (recurring_id, recurring_month) where recurring_id is not null;

-- 「今月はなし」にした固定費（消した自動記録が、また作られないように）
create table public.recurring_skips (
  recurring_id uuid not null references public.recurring_expenses (id) on delete cascade,
  month        date not null,
  primary key (recurring_id, month)
);

alter table public.recurring_expenses enable row level security;
alter table public.recurring_skips enable row level security;
create policy recurring_expenses_select on public.recurring_expenses for select to authenticated using (private.is_member(house_id));
create policy recurring_skips_select on public.recurring_skips for select to authenticated
  using (exists (select 1 from public.recurring_expenses r where r.id = recurring_id and private.is_member(r.house_id)));
revoke all on public.recurring_expenses, public.recurring_skips from anon, authenticated;
grant select on public.recurring_expenses, public.recurring_skips to authenticated;

-- 日本時間の今日・その月の支払日（月末を超えたら月末）
create function private.today_jst() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Tokyo')::date $$;
create function private.due_date(p_month date, p_day int) returns date language sql immutable set search_path = '' as $$
  select p_month + (least(p_day, extract(day from (p_month + interval '1 month' - interval '1 day'))::int) - 1) $$;

create function public.save_recurring(
  p_id uuid, p_house uuid, p_title text, p_category public.sh_category, p_amount bigint, p_paid_by uuid,
  p_method public.sh_split, p_users uuid[], p_inputs bigint[], p_day int, p_start_month date, p_active boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_id uuid; v_title text := btrim(coalesce(p_title, ''));
begin
  if char_length(v_title) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  if p_day is null or p_day not between 1 and 31 then perform private.err('INVALID_DATE'); end if;
  if p_amount is not null and p_amount not between 1 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  if p_amount is null and p_method = 'exact' then perform private.err('INVALID_SPLIT'); end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = p_paid_by) then perform private.err('PAYER_NOT_MEMBER'); end if;
  if exists (select 1 from unnest(p_users) u where not exists (select 1 from public.house_members m where m.house_id = p_house and m.user_id = u)) then
    perform private.err('PARTICIPANT_NOT_MEMBER');
  end if;
  -- 割り方の入力をここで確かめる（金額未定なら仮に 10000 円で計算）
  perform 1 from private.compute_shares(coalesce(p_amount, 10000), p_method, p_users, p_inputs, p_paid_by);
  if p_id is null then
    insert into public.recurring_expenses (house_id, title, category, amount, paid_by, split_method, users, inputs, day_of_month, start_month, active, created_by)
    values (p_house, v_title, p_category, p_amount, p_paid_by, p_method, p_users, case when p_method = 'equal' then null else p_inputs end,
            p_day, date_trunc('month', coalesce(p_start_month, private.today_jst()))::date, coalesce(p_active, true), v_uid)
    returning id into v_id;
  else
    update public.recurring_expenses set title = v_title, category = p_category, amount = p_amount, paid_by = p_paid_by,
      split_method = p_method, users = p_users, inputs = case when p_method = 'equal' then null else p_inputs end,
      day_of_month = p_day, start_month = date_trunc('month', coalesce(p_start_month, start_month))::date,
      active = coalesce(p_active, active), updated_at = now()
    where id = p_id and house_id = p_house returning id into v_id;
    if v_id is null then perform private.err('NOT_FOUND'); end if;
  end if;
  return v_id;
end $$;

create function public.delete_recurring(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_house uuid;
begin
  select house_id into v_house from public.recurring_expenses where id = p_id;
  if v_house is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(v_house);
  delete from public.recurring_expenses where id = p_id; -- 作られた支出は残る（recurring_id は null になる）
end $$;

create function public.skip_recurring(p_id uuid, p_month date) returns void
language plpgsql security definer set search_path = '' as $$
declare v_house uuid;
begin
  select house_id into v_house from public.recurring_expenses where id = p_id;
  if v_house is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(v_house);
  insert into public.recurring_skips (recurring_id, month) values (p_id, date_trunc('month', p_month)::date) on conflict do nothing;
end $$;

-- 支払日を過ぎた「金額が決まっている固定費」を記録する（何度呼んでも二重にはならない）。作った件数を返す
create function public.run_recurring(p_house uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house);
  r public.recurring_expenses; m date; v_today date := private.today_jst(); v_users uuid[]; v_inputs bigint[];
  v_id uuid; n int := 0; k int;
begin
  perform pg_advisory_xact_lock(hashtextextended('recurring:' || p_house::text, 0));
  for r in select * from public.recurring_expenses where house_id = p_house and active and amount is not null loop
    if not exists (select 1 from public.house_members where house_id = p_house and user_id = r.paid_by) then continue; end if;
    -- 抜けた人は対象から外す
    select array_agg(u order by ord), array_agg(r.inputs[ord] order by ord) into v_users, v_inputs
    from unnest(r.users) with ordinality t(u, ord)
    where exists (select 1 from public.house_members hm where hm.house_id = p_house and hm.user_id = u);
    if v_users is null then continue; end if;
    m := greatest(r.start_month, date_trunc('month', v_today)::date - interval '11 months')::date;
    k := 0;
    while m <= date_trunc('month', v_today)::date and k < 12 loop
      if private.due_date(m, r.day_of_month) <= v_today
         and not exists (select 1 from public.expenses e where e.recurring_id = r.id and e.recurring_month = m)
         and not exists (select 1 from public.recurring_skips s where s.recurring_id = r.id and s.month = m) then
        insert into public.expenses (house_id, spent_on, category, amount, memo, paid_by, split_method, created_by, recurring_id, recurring_month)
        values (p_house, private.due_date(m, r.day_of_month), r.category, r.amount,
                r.title || '（' || extract(month from m)::int || '月分）', r.paid_by, r.split_method, r.created_by, r.id, m)
        returning id into v_id;
        insert into public.expense_shares (expense_id, user_id, input, share)
        select v_id, c.user_id, c.input, c.share
        from private.compute_shares(r.amount, r.split_method, v_users, case when r.split_method = 'equal' then null else v_inputs end, r.paid_by) c;
        n := n + 1;
      end if;
      m := (m + interval '1 month')::date; k := k + 1;
    end loop;
  end loop;
  return n;
end $$;

-- 支出の追加・編集に、固定費との紐づけを足す（金額未定の固定費を入力したとき）。返金は編集できない
drop function public.save_expense(uuid, uuid, date, public.sh_category, bigint, text, uuid, public.sh_split, uuid[], bigint[], int);
create function public.save_expense(
  p_expense_id uuid, p_house uuid, p_spent_on date, p_category public.sh_category, p_amount bigint,
  p_memo text, p_paid_by uuid, p_method public.sh_split, p_users uuid[], p_inputs bigint[], p_version int,
  p_recurring_id uuid default null, p_recurring_month date default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_id uuid; v_row public.expenses;
begin
  if p_amount is null or p_amount not between 1 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  if p_spent_on is null or p_spent_on < date '2000-01-01' or p_spent_on > private.today_jst() + 366 then perform private.err('INVALID_DATE'); end if;
  if char_length(coalesce(p_memo, '')) > 200 then perform private.err('MEMO_TOO_LONG'); end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = p_paid_by) then perform private.err('PAYER_NOT_MEMBER'); end if;
  if exists (select 1 from unnest(p_users) u where not exists (select 1 from public.house_members m where m.house_id = p_house and m.user_id = u)) then
    perform private.err('PARTICIPANT_NOT_MEMBER');
  end if;
  if p_recurring_id is not null and not exists (select 1 from public.recurring_expenses where id = p_recurring_id and house_id = p_house) then
    perform private.err('NOT_FOUND');
  end if;

  if p_expense_id is null then
    insert into public.expenses (house_id, spent_on, category, amount, memo, paid_by, split_method, created_by, recurring_id, recurring_month)
    values (p_house, p_spent_on, p_category, p_amount, coalesce(btrim(p_memo), ''), p_paid_by, p_method, v_uid,
            p_recurring_id, case when p_recurring_id is null then null else date_trunc('month', coalesce(p_recurring_month, p_spent_on))::date end)
    returning id into v_id;
  else
    select * into v_row from public.expenses where id = p_expense_id and house_id = p_house for update;
    if v_row.id is null then perform private.err('NOT_FOUND'); end if;
    if v_row.closing_id is not null then perform private.err('ALREADY_CLOSED'); end if;
    if v_row.kind = 'transfer' then perform private.err('IS_TRANSFER'); end if;
    if p_version is distinct from v_row.version then perform private.err('CONFLICT'); end if;
    update public.expenses set spent_on = p_spent_on, category = p_category, amount = p_amount,
      memo = coalesce(btrim(p_memo), ''), paid_by = p_paid_by, split_method = p_method, updated_at = now(), version = version + 1
    where id = p_expense_id;
    delete from public.expense_shares where expense_id = p_expense_id;
    v_id := p_expense_id;
  end if;
  insert into public.expense_shares (expense_id, user_id, input, share)
  select v_id, c.user_id, c.input, c.share from private.compute_shares(p_amount, p_method, p_users, p_inputs, p_paid_by) c;
  return v_id;
end $$;

-- 削除：固定費から作られたものを消したら、その月は「なし」にする
create or replace function public.delete_expense(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_row public.expenses;
begin
  select * into v_row from public.expenses where id = p_expense_id for update;
  if v_row.id is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(v_row.house_id);
  if v_row.closing_id is not null then perform private.err('ALREADY_CLOSED'); end if;
  if v_row.recurring_id is not null then
    insert into public.recurring_skips (recurring_id, month) values (v_row.recurring_id, v_row.recurring_month) on conflict do nothing;
  end if;
  delete from public.expenses where id = p_expense_id;
end $$;

-- ---------- 返金（メンバー間の直接の送金） ----------
-- from が to に払った。立替の残高の上では「from が to の分を立て替えた」のと同じ動きになる
create function public.record_transfer(p_house uuid, p_from uuid, p_to uuid, p_amount bigint, p_date date, p_memo text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_id uuid;
begin
  if p_from = p_to then perform private.err('SAME_PERSON'); end if;
  if p_amount is null or p_amount not between 1 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  if p_date is null or p_date < date '2000-01-01' or p_date > private.today_jst() + 1 then perform private.err('INVALID_DATE'); end if;
  if char_length(coalesce(p_memo, '')) > 200 then perform private.err('MEMO_TOO_LONG'); end if;
  if (select count(*) from public.house_members where house_id = p_house and user_id in (p_from, p_to)) <> 2 then
    perform private.err('PARTICIPANT_NOT_MEMBER');
  end if;
  insert into public.expenses (house_id, spent_on, category, amount, memo, paid_by, split_method, created_by, kind)
  values (p_house, p_date, 'other', p_amount, coalesce(btrim(p_memo), ''), p_from, 'exact', v_uid, 'transfer')
  returning id into v_id;
  insert into public.expense_shares (expense_id, user_id, input, share) values (v_id, p_to, p_amount, p_amount);
  return v_id;
end $$;

-- 未精算の残高：立替・負担は支出だけで数え、返金は transfer（送った額−受け取った額）に分ける
drop function private.open_balances(uuid);
create function private.open_balances(p_house uuid)
returns table (user_id uuid, paid bigint, owed bigint, transfer bigint, net bigint, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with e as (
    select * from public.expenses where house_id = p_house and closing_id is null
  ), paid as (
    select paid_by as uid, coalesce(sum(amount) filter (where kind = 'expense'), 0) as ve,
           coalesce(sum(amount) filter (where kind = 'transfer'), 0) as vt
    from e group by paid_by
  ), owed as (
    select s.user_id as uid, coalesce(sum(s.share) filter (where e.kind = 'expense'), 0) as ve,
           coalesce(sum(s.share) filter (where e.kind = 'transfer'), 0) as vt
    from public.expense_shares s join e on e.id = s.expense_id group by s.user_id
  ), people as (
    select m.user_id as uid, m.joined_at from public.house_members m where m.house_id = p_house
    union select uid, 'infinity'::timestamptz from paid
    union select uid, 'infinity'::timestamptz from owed
  ), uniq as (
    select uid, min(joined_at) as joined_at from people group by uid
  )
  select u.uid, coalesce(p.ve, 0), coalesce(o.ve, 0), coalesce(p.vt, 0) - coalesce(o.vt, 0),
         coalesce(p.ve, 0) + coalesce(p.vt, 0) - coalesce(o.ve, 0) - coalesce(o.vt, 0), u.joined_at
  from uniq u left join paid p on p.uid = u.uid left join owed o on o.uid = u.uid
$$;
revoke all on function private.open_balances(uuid) from public, anon, authenticated;

-- ---------- 締め：画面の送金案を検証して保存（人数が多くても最小回数） ----------
drop function public.close_period(uuid, int);
create function public.close_period(p_house uuid, p_expected_count int, p_transfers jsonb default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house);
  v_id uuid; v_count int; v_total bigint; v_from date; v_to date;
  ids uuid[]; nets bigint[]; n int; ci int; di int; amt bigint; i int; t jsonb; fi int; ti int; nonzero int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_house::text, 0));
  select count(*), coalesce(sum(amount) filter (where kind = 'expense'), 0), min(spent_on), max(spent_on)
    into v_count, v_total, v_from, v_to
  from public.expenses where house_id = p_house and closing_id is null;
  if v_count = 0 then perform private.err('NOTHING_TO_CLOSE'); end if;
  if p_expected_count is distinct from v_count then perform private.err('STALE'); end if;

  insert into public.closings (house_id, seq, closed_by, period_from, period_to, total, expense_count, summary)
  select p_house, coalesce((select max(seq) from public.closings where house_id = p_house), 0) + 1, v_uid, v_from, v_to, v_total, v_count,
         coalesce(jsonb_agg(jsonb_build_object('user_id', b.user_id, 'paid', b.paid, 'owed', b.owed, 'transfer', b.transfer, 'net', b.net)
                            order by b.joined_at, b.user_id), '[]'::jsonb)
  from private.open_balances(p_house) b
  returning id into v_id;

  select array_agg(b.user_id order by b.joined_at, b.user_id), array_agg(b.net order by b.joined_at, b.user_id)
    into ids, nets from private.open_balances(p_house) b where b.net <> 0;
  n := coalesce(array_length(ids, 1), 0);
  nonzero := n;

  if p_transfers is not null and jsonb_typeof(p_transfers) = 'array' and n > 0 then
    if jsonb_array_length(p_transfers) > greatest(nonzero - 1, 0) then perform private.err('INVALID_PLAN'); end if;
    for t in select * from jsonb_array_elements(p_transfers) loop
      fi := array_position(ids, (t ->> 'from')::uuid);
      ti := array_position(ids, (t ->> 'to')::uuid);
      amt := (t ->> 'amount')::bigint;
      if fi is null or ti is null or fi = ti or amt is null or amt <= 0 then perform private.err('INVALID_PLAN'); end if;
      nets[fi] := nets[fi] + amt; nets[ti] := nets[ti] - amt;
      insert into public.closing_transfers (closing_id, house_id, from_user, to_user, amount) values (v_id, p_house, ids[fi], ids[ti], amt);
    end loop;
    if exists (select 1 from unnest(nets) v where v <> 0) then perform private.err('INVALID_PLAN'); end if;
  else
    loop
      ci := null; di := null;
      for i in 1..n loop
        if nets[i] > 0 and (ci is null or nets[i] > nets[ci]) then ci := i; end if;
        if nets[i] < 0 and (di is null or nets[i] < nets[di]) then di := i; end if;
      end loop;
      exit when ci is null or di is null;
      amt := least(nets[ci], -nets[di]);
      insert into public.closing_transfers (closing_id, house_id, from_user, to_user, amount) values (v_id, p_house, ids[di], ids[ci], amt);
      nets[ci] := nets[ci] - amt; nets[di] := nets[di] + amt;
    end loop;
  end if;

  update public.expenses set closing_id = v_id where house_id = p_house and closing_id is null;
  return v_id;
end $$;

-- ---------- 権限 ----------
revoke all on function public.save_recurring(uuid, uuid, text, public.sh_category, bigint, uuid, public.sh_split, uuid[], bigint[], int, date, boolean),
  public.delete_recurring(uuid), public.skip_recurring(uuid, date), public.run_recurring(uuid),
  public.save_expense(uuid, uuid, date, public.sh_category, bigint, text, uuid, public.sh_split, uuid[], bigint[], int, uuid, date),
  public.record_transfer(uuid, uuid, uuid, bigint, date, text), public.close_period(uuid, int, jsonb)
  from public, anon;
grant execute on function public.save_recurring(uuid, uuid, text, public.sh_category, bigint, uuid, public.sh_split, uuid[], bigint[], int, date, boolean),
  public.delete_recurring(uuid), public.skip_recurring(uuid, date), public.run_recurring(uuid),
  public.save_expense(uuid, uuid, date, public.sh_category, bigint, text, uuid, public.sh_split, uuid[], bigint[], int, uuid, date),
  public.record_transfer(uuid, uuid, uuid, bigint, date, text), public.close_period(uuid, int, jsonb)
  to authenticated;
revoke all on function private.max_members(), private.today_jst(), private.due_date(date, int) from public, anon, authenticated;
grant execute on function private.is_member(uuid), private.shares_house(uuid) to authenticated;

alter publication supabase_realtime add table public.recurring_expenses;
