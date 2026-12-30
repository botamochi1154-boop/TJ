-- =====================================================================
-- 追加（2026-12-30）：グループごとの通貨（円／ユーロ）
-- 金額はこれまでどおり「最小単位の整数」で持つ（円＝1円、ユーロ＝1セント）。端数処理の手順は同じ。
-- 通貨の変更は、まだ記録（支出・固定費・予算）がないグループだけ（あると金額の意味が変わるため）
-- 固定費の自動記録のメモは名前だけにし、「12月分」は画面側でその言語で表示する
-- =====================================================================
alter table public.houses add column currency text not null default 'JPY' check (currency in ('JPY', 'EUR'));

drop function public.create_house(text);
create function public.create_house(p_name text, p_currency text default 'JPY') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  if char_length(v_name) not between 1 and 40 then perform private.err('INVALID_NAME'); end if;
  if coalesce(p_currency, 'JPY') not in ('JPY', 'EUR') then perform private.err('INVALID_CURRENCY'); end if;
  if (select count(*) from public.house_members where user_id = v_uid) >= 10 then perform private.err('TOO_MANY_HOUSES'); end if;
  insert into public.houses (name, invite_code, created_by, currency)
  values (v_name, private.new_invite_code(), v_uid, coalesce(p_currency, 'JPY')) returning id into v_id;
  insert into public.house_members (house_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;

create function public.set_house_currency(p_house uuid, p_currency text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_member(p_house);
  if p_currency not in ('JPY', 'EUR') then perform private.err('INVALID_CURRENCY'); end if;
  if exists (select 1 from public.expenses where house_id = p_house)
     or exists (select 1 from public.recurring_expenses where house_id = p_house)
     or exists (select 1 from public.budgets where house_id = p_house) then
    perform private.err('HAS_RECORDS');
  end if;
  update public.houses set currency = p_currency where id = p_house;
end $$;

create or replace function public.run_recurring(p_house uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_member(p_house);
  r public.recurring_expenses; m date; v_today date := private.today_jst(); v_users uuid[]; v_inputs bigint[];
  v_id uuid; n int := 0; k int;
begin
  perform pg_advisory_xact_lock(hashtextextended('recurring:' || p_house::text, 0));
  for r in select * from public.recurring_expenses where house_id = p_house and active and amount is not null loop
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

revoke all on function public.create_house(text, text), public.set_house_currency(uuid, text) from public, anon;
grant execute on function public.create_house(text, text), public.set_house_currency(uuid, text) to authenticated;
