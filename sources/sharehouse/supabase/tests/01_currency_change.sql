-- 記録があるグループの通貨の変更（ローカル検証用。本番では実行しない）
--   ・未精算の支出／受け取り確認待ちの送金があると変えられない
--   ・変えたあとも過去の記録は記録したときの通貨のまま
--   ・金額が決まっている固定費は入れ直すまで自動で記録されない。入れ直さずに保存すると止まる
--   ・金額を持たない固定費（毎月入力・均等）はそのまま新しい通貨になる
\set A 'c0000000-0000-4000-8000-00000000000a'
\set B 'c0000000-0000-4000-8000-00000000000b'
insert into auth.users (id, email, raw_user_meta_data) values
  (:'A', 'cur-a@example.com', '{"display_name":"A"}'),
  (:'B', 'cur-b@example.com', '{"display_name":"B"}');

-- A が円のグループを作り、B が参加
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.create_house('通貨テスト', 'JPY') as h \gset
select invite_code from public.houses where id = :'h' \gset
commit;
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.join_house(:'invite_code');
commit;

-- 記録・予算・固定費（金額あり／毎月入力）
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'food', 3000, 'スーパー', :'A', 'equal', array[:'A', :'B']::uuid[], null, null) as e1 \gset
select public.set_budget(:'h', (now() at time zone 'Asia/Tokyo')::date, 'total', 50000);
select public.save_recurring(null, :'h', '家賃', 'rent', 80000, :'A', 'equal', array[:'A', :'B']::uuid[], null, 28,
  (date_trunc('month', (now() at time zone 'Asia/Tokyo')::date) + interval '1 month')::date, true) as r_fixed \gset
select public.save_recurring(null, :'h', '電気代', 'utilities', null, :'A', 'equal', array[:'A', :'B']::uuid[], null, 20,
  (date_trunc('month', (now() at time zone 'Asia/Tokyo')::date) + interval '1 month')::date, true) as r_var \gset
commit;

do $$ begin
  if (select currency from public.expenses where memo = 'スーパー') <> 'JPY' then raise exception '支出に円が入っていない'; end if;
  if exists (select 1 from public.budgets where currency <> 'JPY') then raise exception '予算に円が入っていない'; end if;
end $$;

-- 未精算があると変えられない
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
do $$ begin
  perform public.set_house_currency((select id from public.houses where name = '通貨テスト'), 'EUR');
  raise exception '未精算があるのに変えられた';
exception when raise_exception then
  if sqlerrm <> 'HAS_OPEN_EXPENSES' then raise; end if;
end $$;
-- 締める → 送金待ちがあるので、まだ変えられない
select public.close_period(:'h', 1) as cl \gset
do $$ begin
  perform public.set_house_currency((select id from public.houses where name = '通貨テスト'), 'EUR');
  raise exception '送金待ちがあるのに変えられた';
exception when raise_exception then
  if sqlerrm <> 'HAS_PENDING_TRANSFERS' then raise; end if;
end $$;
commit;

-- B が A に送金し、A が受け取る
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.mark_transfer((select id from public.closing_transfers where house_id = :'h'), 'sent');
commit;
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.mark_transfer((select id from public.closing_transfers where house_id = :'h'), 'received');
-- これで変えられる
select public.set_house_currency(:'h', 'EUR');
commit;

do $$
declare h uuid := (select id from public.houses where name = '通貨テスト');
begin
  if (select currency from public.houses where id = h) <> 'EUR' then raise exception 'グループの通貨が変わっていない'; end if;
  if (select currency_changed_at from public.houses where id = h) is null then raise exception '変更日時が入っていない'; end if;
  -- 過去の記録は円のまま（受け取り確認の更新でも変わらない）
  if (select currency from public.expenses where memo = 'スーパー') <> 'JPY' then raise exception '過去の支出の通貨が変わった'; end if;
  if (select currency from public.closings where house_id = h) <> 'JPY' then raise exception '精算回の通貨が変わった'; end if;
  if (select currency from public.closing_transfers where house_id = h) <> 'JPY' then raise exception '送金の通貨が変わった'; end if;
  if (select amount from public.expenses where memo = 'スーパー') <> 3000 then raise exception '金額が変わった（換算してはいけない）'; end if;
  -- 予算は円のまま残る（画面で入れ直しを求める）
  if (select currency from public.budgets where house_id = h) <> 'JPY' then raise exception '予算の通貨が勝手に変わった'; end if;
  -- 金額ありの固定費は円のまま、毎月入力（均等）はユーロに
  if (select currency from public.recurring_expenses where title = '家賃') <> 'JPY' then raise exception '金額ありの固定費の通貨が勝手に変わった'; end if;
  if (select currency from public.recurring_expenses where title = '電気代') <> 'EUR' then raise exception '毎月入力の固定費が新しい通貨にならない'; end if;
end $$;

-- 入れ直していない固定費は自動で記録されない（家賃の支払日を過去にして確かめる）
-- テストのための直接の書き換えなので、通貨を入れるトリガーは止めておく
set session_replication_role = replica;
update public.recurring_expenses set start_month = date_trunc('month', (now() at time zone 'Asia/Tokyo')::date)::date, day_of_month = 1 where title = '家賃';
set session_replication_role = origin;
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.run_recurring(:'h') as made \gset
commit;
do $$ begin
  if exists (select 1 from public.expenses e join public.recurring_expenses r on r.id = e.recurring_id where r.title = '家賃') then
    raise exception '入れ直していない固定費が記録された';
  end if;
end $$;

-- 金額を入れ直さずに保存すると止まる
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
do $$
declare r public.recurring_expenses := (select x from public.recurring_expenses x where title = '家賃');
begin
  perform public.save_recurring(r.id, r.house_id, r.title, r.category, r.amount, r.paid_by, r.split_method, r.users, r.inputs, r.day_of_month, r.start_month, r.active);
  raise exception '前の通貨の金額のまま保存できた';
exception when raise_exception then
  if sqlerrm <> 'NEEDS_REENTRY' then raise; end if;
end $$;
-- 入れ直すと新しい通貨になり、自動で記録される（720,00 € = 72000 セント）
select public.save_recurring(r.id, r.house_id, r.title, r.category, 72000, r.paid_by, r.split_method, r.users, r.inputs, r.day_of_month, r.start_month, r.active)
from public.recurring_expenses r where r.title = '家賃';
select public.run_recurring(:'h') as made2 \gset
-- 予算を入れ直すと新しい通貨になる
select public.set_budget(:'h', (now() at time zone 'Asia/Tokyo')::date, 'total', 120000);
-- 新しい支出はユーロ
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'food', 4550, 'Monoprix', :'A', 'equal', array[:'A', :'B']::uuid[], null, null);
commit;

do $$
declare h uuid := (select id from public.houses where name = '通貨テスト');
begin
  if (select currency from public.recurring_expenses where title = '家賃') <> 'EUR' then raise exception '入れ直した固定費がユーロにならない'; end if;
  if not exists (select 1 from public.expenses e join public.recurring_expenses r on r.id = e.recurring_id where r.title = '家賃' and e.currency = 'EUR' and e.amount = 72000) then
    raise exception '入れ直した固定費が記録されない';
  end if;
  if (select currency from public.budgets where house_id = h and month = date_trunc('month', (now() at time zone 'Asia/Tokyo')::date)::date and scope = 'total') <> 'EUR' then
    raise exception '入れ直した予算がユーロにならない';
  end if;
  if (select currency from public.expenses where memo = 'Monoprix') <> 'EUR' then raise exception '新しい支出がユーロにならない'; end if;
  raise notice '通貨の変更：OK';
end $$;
