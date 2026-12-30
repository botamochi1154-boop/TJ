-- =====================================================================
-- 記録があるグループでも通貨を変えられるようにする
--   ・支出・精算回・精算の送金・予算・固定費に、記録したときの通貨（currency）を持たせる
--   ・通貨は保存するときに DB がグループの通貨で自動で入れる（アプリから渡さない）
--   ・変えられる条件：未精算の支出がない ＆ 受け取り確認が済んでいない送金がない
--   ・金額は換算しない。金額が決まっている固定費と、今月以降の予算は入れ直してもらう
-- =====================================================================

alter table public.houses add column if not exists currency_changed_at timestamptz;

alter table public.expenses add column if not exists currency text;
alter table public.closings add column if not exists currency text;
alter table public.closing_transfers add column if not exists currency text;
alter table public.budgets add column if not exists currency text;
alter table public.recurring_expenses add column if not exists currency text;

-- いまある行はグループの通貨で埋める
update public.expenses x set currency = h.currency from public.houses h where h.id = x.house_id and x.currency is null;
update public.closings x set currency = h.currency from public.houses h where h.id = x.house_id and x.currency is null;
update public.closing_transfers x set currency = h.currency from public.houses h where h.id = x.house_id and x.currency is null;
update public.budgets x set currency = h.currency from public.houses h where h.id = x.house_id and x.currency is null;
update public.recurring_expenses x set currency = h.currency from public.houses h where h.id = x.house_id and x.currency is null;

do $$
declare tbl text;
begin
  foreach tbl in array array['expenses', 'closings', 'closing_transfers', 'budgets', 'recurring_expenses'] loop
    execute format('alter table public.%I alter column currency set not null', tbl);
    execute format('alter table public.%I drop constraint if exists %I', tbl, tbl || '_currency_check');
    execute format('alter table public.%I add constraint %I check (currency in (''JPY'', ''EUR''))', tbl, tbl || '_currency_check');
  end loop;
end $$;

-- 保存するときに通貨を入れる。
--   新しい行             → グループのいまの通貨
--   未精算の支出の編集   → グループのいまの通貨（変更の条件上、いつも同じ）
--   予算・固定費の更新   → 入れ直した金額なので、グループのいまの通貨
--   それ以外の更新（締め・送金の確認など）→ 記録したときの通貨のまま
create or replace function private.fill_currency() returns trigger
language plpgsql set search_path = '' as $$
declare v_now boolean;
begin
  if tg_op = 'INSERT' or tg_table_name in ('budgets', 'recurring_expenses') then
    v_now := true;
  elsif tg_table_name = 'expenses' then
    v_now := new.closing_id is null;
  else
    v_now := false;
  end if;
  if v_now then
    -- 通貨の変更と同時に保存されたときは、変更が終わるのを待ってから新しい通貨を読む
    new.currency := (select h.currency from public.houses h where h.id = new.house_id for share);
  else
    new.currency := old.currency;
  end if;
  return new;
end $$;

do $$
declare tbl text;
begin
  foreach tbl in array array['expenses', 'closings', 'closing_transfers', 'budgets', 'recurring_expenses'] loop
    execute format('drop trigger if exists fill_currency on public.%I', tbl);
    execute format('create trigger fill_currency before insert or update on public.%I for each row execute function private.fill_currency()', tbl);
  end loop;
end $$;

-- 通貨の変更
create or replace function public.set_house_currency(p_house uuid, p_currency text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.require_member(p_house);
  if p_currency not in ('JPY', 'EUR') then perform private.err('INVALID_CURRENCY'); end if;
  -- 締めと同時に走らないよう、締めと同じ鍵を取る
  perform pg_advisory_xact_lock(hashtextextended(p_house::text, 0));
  select currency into v_old from public.houses where id = p_house for update;
  if v_old = p_currency then return; end if;
  if exists (select 1 from public.expenses where house_id = p_house and closing_id is null) then
    perform private.err('HAS_OPEN_EXPENSES');
  end if;
  if exists (select 1 from public.closing_transfers where house_id = p_house and received_at is null) then
    perform private.err('HAS_PENDING_TRANSFERS');
  end if;
  update public.houses set currency = p_currency, currency_changed_at = now() where id = p_house;
  -- 金額を持たない固定費（毎月入力で、均等・比率で割るもの）は、そのまま新しい通貨で使える
  update public.recurring_expenses set updated_at = now()
  where house_id = p_house and amount is null and split_method <> 'exact';
end $$;

-- 固定費の保存：通貨を変えたあと、金額を入れ直さずに保存しようとしたら止める
create or replace function public.save_recurring(
  p_id uuid, p_house uuid, p_title text, p_category public.sh_category, p_amount bigint, p_paid_by uuid,
  p_method public.sh_split, p_users uuid[], p_inputs bigint[], p_day integer, p_start_month date, p_active boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house); v_id uuid; v_title text := btrim(coalesce(p_title, ''));
  v_old public.recurring_expenses; v_cur text := (select currency from public.houses where id = p_house);
begin
  if char_length(v_title) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  if p_day is null or p_day not between 1 and 31 then perform private.err('INVALID_DATE'); end if;
  if p_amount is not null and p_amount not between 1 and 100000000 then perform private.err('INVALID_AMOUNT'); end if;
  if p_amount is null and p_method = 'exact' then perform private.err('INVALID_SPLIT'); end if;
  if not exists (select 1 from public.house_members where house_id = p_house and user_id = p_paid_by) then perform private.err('PAYER_NOT_MEMBER'); end if;
  if exists (select 1 from unnest(p_users) u where not exists (select 1 from public.house_members m where m.house_id = p_house and m.user_id = u)) then
    perform private.err('PARTICIPANT_NOT_MEMBER');
  end if;
  perform 1 from private.compute_shares(coalesce(p_amount, 10000), p_method, p_users, p_inputs, p_paid_by);
  if p_id is null then
    insert into public.recurring_expenses (house_id, title, category, amount, paid_by, split_method, users, inputs, day_of_month, start_month, active, created_by)
    values (p_house, v_title, p_category, p_amount, p_paid_by, p_method, p_users, case when p_method = 'equal' then null else p_inputs end,
            p_day, date_trunc('month', coalesce(p_start_month, private.today_jst()))::date, coalesce(p_active, true), v_uid)
    returning id into v_id;
  else
    select * into v_old from public.recurring_expenses where id = p_id and house_id = p_house for update;
    if v_old.id is null then perform private.err('NOT_FOUND'); end if;
    -- 前の通貨の金額のまま保存すると、金額の意味が変わってしまう
    if v_old.currency <> v_cur and (
         (v_old.amount is not null and p_amount is not distinct from v_old.amount)
         or (v_old.split_method = 'exact' and p_method = 'exact' and p_inputs is not distinct from v_old.inputs)
       ) then
      perform private.err('NEEDS_REENTRY');
    end if;
    update public.recurring_expenses set title = v_title, category = p_category, amount = p_amount, paid_by = p_paid_by,
      split_method = p_method, users = p_users, inputs = case when p_method = 'equal' then null else p_inputs end,
      day_of_month = p_day, start_month = date_trunc('month', coalesce(p_start_month, start_month))::date,
      active = coalesce(p_active, active), updated_at = now()
    where id = p_id and house_id = p_house returning id into v_id;
  end if;
  return v_id;
end $$;

-- 固定費の自動記録：通貨を変えたあと金額を入れ直していないものは記録しない
create or replace function public.run_recurring(p_house uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house);
  r public.recurring_expenses; m date; v_today date := private.today_jst(); v_users uuid[]; v_inputs bigint[];
  v_id uuid; n int := 0; k int; v_cur text := (select currency from public.houses where id = p_house);
begin
  perform pg_advisory_xact_lock(hashtextextended('recurring:' || p_house::text, 0));
  for r in select * from public.recurring_expenses where house_id = p_house and active and amount is not null and currency = v_cur loop
    if not exists (select 1 from public.house_members where house_id = p_house and user_id = r.paid_by) then continue; end if;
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
        values (p_house, private.due_date(m, r.day_of_month), r.category, r.amount, r.title, r.paid_by, r.split_method, r.created_by, r.id, m)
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

grant execute on function public.set_house_currency(uuid, text) to authenticated;
grant execute on function public.save_recurring(uuid, uuid, text, public.sh_category, bigint, uuid, public.sh_split, uuid[], bigint[], integer, date, boolean) to authenticated;
grant execute on function public.run_recurring(uuid) to authenticated;
