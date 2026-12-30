-- =====================================================================
-- シェアハウス精算（3人用）データベース
-- Supabase プロジェクト「sharehouse」に適用済み。既存の家計簿アプリ（Dutch man）とは別プロジェクト。
-- 金額はすべて円の整数（bigint）。読み取りは RLS、書き込みはすべて関数（RPC）経由。
-- =====================================================================

create schema if not exists private;

create type public.sh_category as enum ('rent', 'utilities', 'food', 'daily', 'social', 'other');
create type public.sh_split as enum ('equal', 'exact', 'ratio');

-- ---------- テーブル ----------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  avatar_color text not null default '#1F7A55' check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.houses (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique,
  created_by  uuid not null references public.profiles (id),
  created_at  timestamptz not null default now()
);

-- 1人が入れる家は1軒だけ（unique user_id）。1軒の上限3人は関数で確認する
create table public.house_members (
  house_id  uuid not null references public.houses (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (house_id, user_id),
  unique (user_id)
);

-- 締め（精算回）。summary は各人の立替・負担・差額の記録
create table public.closings (
  id            uuid primary key default gen_random_uuid(),
  house_id      uuid not null references public.houses (id) on delete cascade,
  seq           int not null,
  closed_at     timestamptz not null default now(),
  closed_by     uuid not null references public.profiles (id),
  period_from   date not null,
  period_to     date not null,
  total         bigint not null,
  expense_count int not null,
  summary       jsonb not null,
  unique (house_id, seq)
);

create table public.expenses (
  id           uuid primary key default gen_random_uuid(),
  house_id     uuid not null references public.houses (id) on delete cascade,
  spent_on     date not null,
  category     public.sh_category not null,
  amount       bigint not null check (amount between 1 and 100000000),
  memo         text not null default '' check (char_length(memo) <= 200),
  paid_by      uuid not null references public.profiles (id),
  split_method public.sh_split not null,
  closing_id   uuid references public.closings (id) on delete restrict, -- null = 未精算
  created_by   uuid not null references public.profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  version      int not null default 1
);
create index expenses_house_open_idx on public.expenses (house_id, closing_id);
create index expenses_house_date_idx on public.expenses (house_id, spent_on);

-- input: exact=指定した円 / ratio=比率の重み / equal=0。share=確定した負担額
create table public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id    uuid not null references public.profiles (id),
  input      bigint not null default 0 check (input >= 0),
  share      bigint not null check (share >= 0),
  primary key (expense_id, user_id)
);

-- 月次予算。scope='total' は共同費全体。amount=0 は「その月は予算なし」
create table public.budgets (
  house_id   uuid not null references public.houses (id) on delete cascade,
  month      date not null check (extract(day from month) = 1),
  scope      text not null check (scope in ('total', 'rent', 'utilities', 'food', 'daily', 'social', 'other')),
  amount     bigint not null check (amount between 0 and 100000000),
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  primary key (house_id, month, scope)
);

create table public.closing_transfers (
  id          uuid primary key default gen_random_uuid(),
  closing_id  uuid not null references public.closings (id) on delete cascade,
  house_id    uuid not null references public.houses (id) on delete cascade,
  from_user   uuid not null references public.profiles (id),
  to_user     uuid not null references public.profiles (id),
  amount      bigint not null check (amount > 0),
  sent_at     timestamptz,
  received_at timestamptz
);
create index closing_transfers_closing_idx on public.closing_transfers (closing_id);

-- ---------- 新規登録時にプロフィールを作る ----------
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'ユーザー'), 30)
  )
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- RLS ----------
create function private.my_house() returns uuid
language sql stable security definer set search_path = '' as $$
  select house_id from public.house_members where user_id = (select auth.uid())
$$;

alter table public.profiles enable row level security;
alter table public.houses enable row level security;
alter table public.house_members enable row level security;
alter table public.closings enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.budgets enable row level security;
alter table public.closing_transfers enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid())
         or id in (select user_id from public.house_members where house_id = (select private.my_house())));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy houses_select on public.houses for select to authenticated
  using (id = (select private.my_house()));
create policy house_members_select on public.house_members for select to authenticated
  using (house_id = (select private.my_house()));
create policy closings_select on public.closings for select to authenticated
  using (house_id = (select private.my_house()));
create policy expenses_select on public.expenses for select to authenticated
  using (house_id = (select private.my_house()));
create policy expense_shares_select on public.expense_shares for select to authenticated
  using (expense_id in (select id from public.expenses where house_id = (select private.my_house())));
create policy budgets_select on public.budgets for select to authenticated
  using (house_id = (select private.my_house()));
create policy closing_transfers_select on public.closing_transfers for select to authenticated
  using (house_id = (select private.my_house()));

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant update (display_name, avatar_color) on public.profiles to authenticated;
revoke all on schema private from public, anon, authenticated;

-- ---------- 内部の計算 ----------
create function private.err(code text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%', code using errcode = 'P0001'; end $$;

create function private.require_member(p_house uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = v_uid) then
    perform private.err('NOT_MEMBER');
  end if;
  return v_uid;
end $$;

-- 8文字の招待コード（紛らわしい 0/O/1/I/L を除く）
create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  s text := '';
begin
  for i in 0..7 loop s := s || substr(alphabet, (get_byte(b, i) % 31) + 1, 1); end loop;
  return s;
end $$;

-- 負担額の計算。端数は「立替者 → 渡された順」に1円ずつ（比率は余りの大きい順、同じなら同じ順）
create function private.compute_shares(
  p_amount bigint, p_method public.sh_split, p_users uuid[], p_inputs bigint[], p_paid_by uuid
) returns table (user_id uuid, input bigint, share bigint)
language plpgsql immutable set search_path = '' as $$
declare
  n int := coalesce(array_length(p_users, 1), 0);
  ord uuid[];
  base bigint; rem bigint; total_w bigint; i int;
  shares bigint[] := '{}'; inputs bigint[] := '{}';
  fracs bigint[] := '{}'; idx int[];
begin
  if n = 0 then perform private.err('NO_PARTICIPANTS'); end if;
  if (select count(distinct u) from unnest(p_users) u) <> n then perform private.err('DUPLICATE_PARTICIPANT'); end if;
  -- 端数の順番：立替者が対象に入っていれば先頭、残りは渡された順
  ord := case when p_paid_by = any(p_users)
              then array[p_paid_by] || array_remove(p_users, p_paid_by) else p_users end;

  if p_method = 'equal' then
    base := p_amount / n; rem := p_amount % n;
    for i in 1..n loop
      inputs := inputs || 0::bigint;
      shares := shares || (base + case when i <= rem then 1 else 0 end);
    end loop;
  else
    if coalesce(array_length(p_inputs, 1), 0) <> n then perform private.err('INVALID_SPLIT'); end if;
    -- 渡された順の入力を ord の順に並べ替える
    for i in 1..n loop
      inputs := inputs || p_inputs[array_position(p_users, ord[i])];
    end loop;
    if exists (select 1 from unnest(inputs) v where v is null or v < 0) then perform private.err('INVALID_SPLIT'); end if;
    if p_method = 'exact' then
      if (select sum(v) from unnest(inputs) v) <> p_amount then perform private.err('SPLIT_SUM_MISMATCH'); end if;
      shares := inputs;
    else
      total_w := (select sum(v) from unnest(inputs) v);
      if total_w is null or total_w <= 0 or total_w > 1000000 then perform private.err('INVALID_SPLIT'); end if;
      for i in 1..n loop
        shares := shares || (p_amount * inputs[i] / total_w);
        fracs := fracs || (p_amount * inputs[i] % total_w);
      end loop;
      rem := p_amount - (select sum(v) from unnest(shares) v);
      select array_agg(k order by fracs[k] desc, k) into idx from generate_series(1, n) k;
      for i in 1..rem loop shares[idx[i]] := shares[idx[i]] + 1; end loop;
    end if;
  end if;

  return query select ord[k], inputs[k], shares[k] from generate_series(1, n) k;
end $$;

-- 未精算の残高（＋受取／−支払）。メンバー全員を参加順に返す
create function private.open_balances(p_house uuid)
returns table (user_id uuid, paid bigint, owed bigint, net bigint, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with paid as (
    select e.paid_by as uid, sum(e.amount) as v from public.expenses e
    where e.house_id = p_house and e.closing_id is null group by e.paid_by
  ), owed as (
    select s.user_id as uid, sum(s.share) as v from public.expense_shares s
    join public.expenses e on e.id = s.expense_id
    where e.house_id = p_house and e.closing_id is null group by s.user_id
  ), people as (
    select m.user_id as uid, m.joined_at from public.house_members m where m.house_id = p_house
    union select uid, 'infinity'::timestamptz from paid
    union select uid, 'infinity'::timestamptz from owed
  ), uniq as (
    select uid, min(joined_at) as joined_at from people group by uid
  )
  select u.uid, coalesce(p.v, 0), coalesce(o.v, 0), coalesce(p.v, 0) - coalesce(o.v, 0), u.joined_at
  from uniq u left join paid p on p.uid = u.uid left join owed o on o.uid = u.uid
$$;

-- ---------- 公開する関数（RPC） ----------
create function public.create_house(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if char_length(v_name) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  if exists (select 1 from public.house_members where user_id = v_uid) then perform private.err('ALREADY_IN_HOUSE'); end if;
  insert into public.houses (name, invite_code, created_by) values (v_name, private.new_invite_code(), v_uid) returning id into v_id;
  insert into public.house_members (house_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;

create function public.house_preview(p_code text)
returns table (house_name text, member_count int, is_full boolean)
language sql stable security definer set search_path = '' as $$
  select h.name, count(m.user_id)::int, count(m.user_id) >= 3
  from public.houses h left join public.house_members m on m.house_id = h.id
  where h.invite_code = upper(btrim(p_code)) group by h.id
$$;

create function public.join_house(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  select id into v_id from public.houses where invite_code = upper(btrim(coalesce(p_code, ''))) for update;
  if v_id is null then perform private.err('INVALID_CODE'); end if;
  if exists (select 1 from public.house_members where house_id = v_id and user_id = v_uid) then return v_id; end if;
  if exists (select 1 from public.house_members where user_id = v_uid) then perform private.err('ALREADY_IN_HOUSE'); end if;
  if (select count(*) from public.house_members where house_id = v_id) >= 3 then perform private.err('HOUSE_FULL'); end if;
  insert into public.house_members (house_id, user_id) values (v_id, v_uid);
  return v_id;
end $$;

create function public.update_house(p_house uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(p_name, ''));
begin
  perform private.require_member(p_house);
  if char_length(v_name) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  update public.houses set name = v_name where id = p_house;
end $$;

create function public.regenerate_invite_code(p_house uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_code text := private.new_invite_code();
begin
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = v_uid and role = 'owner') then
    perform private.err('NOT_OWNER');
  end if;
  update public.houses set invite_code = v_code where id = p_house;
  return v_code;
end $$;

-- 退去（本人）または外す（作成者）。未精算の支出や未完了の送金が残っている人は外せない
create function public.remove_member(p_house uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_left int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_house::text, 0));
  if p_user <> v_uid and not exists (
    select 1 from public.house_members where house_id = p_house and user_id = v_uid and role = 'owner') then
    perform private.err('NOT_OWNER');
  end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = p_user) then
    perform private.err('NOT_MEMBER');
  end if;
  if exists (select 1 from public.expenses e where e.house_id = p_house and e.closing_id is null
             and (e.paid_by = p_user or exists (select 1 from public.expense_shares s where s.expense_id = e.id and s.user_id = p_user)))
     or exists (select 1 from public.closing_transfers t where t.house_id = p_house and t.received_at is null
                and (t.from_user = p_user or t.to_user = p_user)) then
    perform private.err('HAS_OPEN_ITEMS');
  end if;
  delete from public.house_members where house_id = p_house and user_id = p_user;
  select count(*) into v_left from public.house_members where house_id = p_house;
  if v_left = 0 then
    delete from public.houses where id = p_house;
  elsif not exists (select 1 from public.house_members where house_id = p_house and role = 'owner') then
    update public.house_members set role = 'owner'
    where house_id = p_house and user_id = (select user_id from public.house_members where house_id = p_house order by joined_at limit 1);
  end if;
end $$;

-- 支出の追加・編集。p_expense_id が null なら追加。編集は未精算かつ version が一致するときだけ
create function public.save_expense(
  p_expense_id uuid, p_house uuid, p_spent_on date, p_category public.sh_category, p_amount bigint,
  p_memo text, p_paid_by uuid, p_method public.sh_split, p_users uuid[], p_inputs bigint[], p_version int
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_id uuid; v_row public.expenses;
begin
  if p_amount is null or p_amount not between 1 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  if p_spent_on is null or p_spent_on < date '2000-01-01' or p_spent_on > (now() at time zone 'Asia/Tokyo')::date + 366 then
    perform private.err('INVALID_DATE');
  end if;
  if char_length(coalesce(p_memo, '')) > 200 then perform private.err('MEMO_TOO_LONG'); end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = p_paid_by) then
    perform private.err('PAYER_NOT_MEMBER');
  end if;
  if exists (select 1 from unnest(p_users) u where not exists (
      select 1 from public.house_members m where m.house_id = p_house and m.user_id = u)) then
    perform private.err('PARTICIPANT_NOT_MEMBER');
  end if;

  if p_expense_id is null then
    insert into public.expenses (house_id, spent_on, category, amount, memo, paid_by, split_method, created_by)
    values (p_house, p_spent_on, p_category, p_amount, coalesce(btrim(p_memo), ''), p_paid_by, p_method, v_uid)
    returning id into v_id;
  else
    select * into v_row from public.expenses where id = p_expense_id and house_id = p_house for update;
    if v_row.id is null then perform private.err('NOT_FOUND'); end if;
    if v_row.closing_id is not null then perform private.err('ALREADY_CLOSED'); end if;
    if p_version is distinct from v_row.version then perform private.err('CONFLICT'); end if;
    update public.expenses set spent_on = p_spent_on, category = p_category, amount = p_amount,
      memo = coalesce(btrim(p_memo), ''), paid_by = p_paid_by, split_method = p_method,
      updated_at = now(), version = version + 1
    where id = p_expense_id;
    delete from public.expense_shares where expense_id = p_expense_id;
    v_id := p_expense_id;
  end if;

  insert into public.expense_shares (expense_id, user_id, input, share)
  select v_id, c.user_id, c.input, c.share from private.compute_shares(p_amount, p_method, p_users, p_inputs, p_paid_by) c;
  return v_id;
end $$;

create function public.delete_expense(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_row public.expenses;
begin
  select * into v_row from public.expenses where id = p_expense_id for update;
  if v_row.id is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(v_row.house_id);
  if v_row.closing_id is not null then perform private.err('ALREADY_CLOSED'); end if;
  delete from public.expenses where id = p_expense_id;
end $$;

-- 予算。p_amount が null なら、その月の設定を消す（前の月の設定に戻る）
create function public.set_budget(p_house uuid, p_month date, p_scope text, p_amount bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_member(p_house); v_month date := date_trunc('month', p_month)::date;
begin
  if p_scope not in ('total', 'rent', 'utilities', 'food', 'daily', 'social', 'other') then perform private.err('INVALID_SCOPE'); end if;
  if p_amount is null then
    delete from public.budgets where house_id = p_house and month = v_month and scope = p_scope;
    return;
  end if;
  if p_amount not between 0 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  insert into public.budgets (house_id, month, scope, amount, updated_by)
  values (p_house, v_month, p_scope, p_amount, v_uid)
  on conflict (house_id, month, scope) do update set amount = excluded.amount, updated_by = excluded.updated_by, updated_at = now();
end $$;

-- 締め：未精算の支出をまとめて精算回にし、最小の送金ルートを保存する。
-- p_expected_count は画面に出ていた件数。違えば（誰かが追加・削除した）STALE で止める
create function public.close_period(p_house uuid, p_expected_count int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house);
  v_id uuid; v_count int; v_total bigint; v_from date; v_to date;
  ids uuid[]; nets bigint[]; n int; ci int; di int; amt bigint; i int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_house::text, 0));
  select count(*), coalesce(sum(amount), 0), min(spent_on), max(spent_on)
    into v_count, v_total, v_from, v_to
  from public.expenses where house_id = p_house and closing_id is null;
  if v_count = 0 then perform private.err('NOTHING_TO_CLOSE'); end if;
  if p_expected_count is distinct from v_count then perform private.err('STALE'); end if;

  insert into public.closings (house_id, seq, closed_by, period_from, period_to, total, expense_count, summary)
  select p_house, coalesce((select max(seq) from public.closings where house_id = p_house), 0) + 1, v_uid, v_from, v_to, v_total, v_count,
         coalesce(jsonb_agg(jsonb_build_object('user_id', b.user_id, 'paid', b.paid, 'owed', b.owed, 'net', b.net)
                            order by b.joined_at, b.user_id), '[]'::jsonb)
  from private.open_balances(p_house) b
  returning id into v_id;

  -- 送金ルート：いちばん多く受け取る人と、いちばん多く払う人を順に組み合わせる（3人なら最小回数）
  select array_agg(b.user_id order by b.joined_at, b.user_id), array_agg(b.net order by b.joined_at, b.user_id)
    into ids, nets from private.open_balances(p_house) b where b.net <> 0;
  n := coalesce(array_length(ids, 1), 0);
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

  update public.expenses set closing_id = v_id where house_id = p_house and closing_id is null;
  return v_id;
end $$;

-- 送金の記録：払う人が「送金した」、受け取る人が「受け取った」。同じ人なら取り消しもできる
create function public.mark_transfer(p_transfer uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); t public.closing_transfers;
begin
  select * into t from public.closing_transfers where id = p_transfer for update;
  if t.id is null then perform private.err('NOT_FOUND'); end if;
  perform private.require_member(t.house_id);
  if p_action in ('sent', 'unsent') and v_uid <> t.from_user then perform private.err('NOT_PAYER'); end if;
  if p_action in ('received', 'unreceived') and v_uid <> t.to_user then perform private.err('NOT_RECEIVER'); end if;
  if p_action = 'sent' then update public.closing_transfers set sent_at = coalesce(sent_at, now()) where id = t.id;
  elsif p_action = 'unsent' then
    if t.received_at is not null then perform private.err('ALREADY_RECEIVED'); end if;
    update public.closing_transfers set sent_at = null where id = t.id;
  elsif p_action = 'received' then
    update public.closing_transfers set received_at = coalesce(received_at, now()), sent_at = coalesce(sent_at, now()) where id = t.id;
  elsif p_action = 'unreceived' then update public.closing_transfers set received_at = null where id = t.id;
  else perform private.err('INVALID_ACTION');
  end if;
end $$;

-- 関数の実行権限：既定の PUBLIC を外し、ログイン済みだけに（招待コードの確認だけは未ログインでも可）
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function public.create_house(text), public.join_house(text), public.update_house(uuid, text),
  public.regenerate_invite_code(uuid), public.remove_member(uuid, uuid),
  public.save_expense(uuid, uuid, date, public.sh_category, bigint, text, uuid, public.sh_split, uuid[], bigint[], int),
  public.delete_expense(uuid), public.set_budget(uuid, date, text, bigint), public.close_period(uuid, int),
  public.mark_transfer(uuid, text) to authenticated;
grant execute on function public.house_preview(text) to anon, authenticated;
-- RLS のポリシーから呼ぶ関数
grant usage on schema private to authenticated;
grant execute on function private.my_house() to authenticated;

-- ---------- リアルタイム（他の人の入力をすぐ反映） ----------
alter publication supabase_realtime add table public.expenses, public.budgets, public.closings,
  public.closing_transfers, public.house_members, public.houses;

-- =====================================================================
-- 追加（2026-12-30）：メールを使わないアカウント運用
-- Supabase の標準メールはプロジェクトのチームメンバーにしか届かないため、確認メール・再設定メールに頼らない。
-- 登録は Edge Function「account」（supabase/functions/account）が公式の管理APIで確認済みとして作る。
-- パスワードを忘れたら、同じ家のメンバーが6桁のコードを発行し、本人がそれで決め直す。
-- =====================================================================
create table private.reset_codes (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code_hash  text not null,
  issued_by  uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  attempts   int not null default 0
);

create function public.issue_reset_code(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_house uuid;
  b bytea := extensions.gen_random_bytes(4);
  v_code text;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if p_user = v_uid then perform private.err('SELF_RESET'); end if;
  select house_id into v_house from public.house_members where user_id = v_uid;
  if v_house is null or not exists (select 1 from public.house_members where house_id = v_house and user_id = p_user) then
    perform private.err('NOT_MEMBER');
  end if;
  v_code := lpad(((((get_byte(b, 0)::bigint << 24) | (get_byte(b, 1) << 16) | (get_byte(b, 2) << 8) | get_byte(b, 3)) % 1000000))::text, 6, '0');
  insert into private.reset_codes (user_id, code_hash, issued_by, expires_at, attempts)
  values (p_user, extensions.crypt(v_code, extensions.gen_salt('bf', 8)), v_uid, now() + interval '30 minutes', 0)
  on conflict (user_id) do update set code_hash = excluded.code_hash, issued_by = excluded.issued_by,
    expires_at = excluded.expires_at, attempts = 0;
  return v_code;
end $$;

create function public.consume_reset_code(p_email text, p_code text) returns uuid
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
  return v_user;
end $$;

create function public.signup_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 20 from auth.users where created_at > now() - interval '1 hour'
$$;

revoke all on function public.issue_reset_code(uuid), public.consume_reset_code(text, text), public.signup_allowed()
  from public, anon, authenticated;
grant execute on function public.issue_reset_code(uuid) to authenticated;
grant execute on function public.consume_reset_code(text, text), public.signup_allowed() to service_role;
revoke all on table private.reset_codes from public, anon, authenticated;
