-- 復旧コードと削除の記録（ローカル検証用。本番では実行しない）
\set A 'd0000000-0000-4000-8000-00000000000a'
\set B 'd0000000-0000-4000-8000-00000000000b'
\set X 'd0000000-0000-4000-8000-0000000000ff'
insert into auth.users (id, email, raw_user_meta_data) values
  (:'A', 'rec-a@example.com', '{"display_name":"A"}'),
  (:'B', 'rec-b@example.com', '{"display_name":"B"}'),
  (:'X', 'rec-x@example.com', '{"display_name":"X"}');

-- ---------- 復旧コード ----------
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.recovery_code_created_at() is null as none_yet \gset
select public.create_recovery_code() as code1 \gset
select public.create_recovery_code() as code2 \gset
select public.recovery_code_created_at() is not null as has_code \gset
commit;
\if :none_yet
\else
  \echo 'NG: はじめから復旧コードがある' \quit
\endif

do $$ begin
  if not exists (select 1 from private.recovery_codes where user_id = 'd0000000-0000-4000-8000-00000000000a') then raise exception 'コードが保存されていない'; end if;
  if exists (select 1 from private.recovery_codes where code_hash ~ '^\d{12}$') then raise exception 'コードがそのまま保存されている'; end if;
end $$;

-- 一般の利用者は使う関数を呼べない
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
do $$ begin
  perform public.consume_recovery_code('rec-a@example.com', '000000000000');
  raise exception 'ログイン中の利用者が consume を呼べた';
exception when insufficient_privilege then null;
end $$;
-- ほかの人のコードの有無は見えない（自分の分だけ）
select set_config('request.jwt.claim.sub', :'X', true);
select public.recovery_code_created_at() is null as x_none \gset
commit;

-- サーバー側の関数として確かめる（psql の変数は $$ の中に入らないので設定値で渡す）
select set_config('test.code1', :'code1', false), set_config('test.code2', :'code2', false);
set role service_role;
do $$
declare c1 text := current_setting('test.code1'); c2 text := current_setting('test.code2'); u uuid;
begin
  if c1 !~ '^\d{12}$' or c2 !~ '^\d{12}$' then raise exception '12桁の数字になっていない: % %', c1, c2; end if;
  -- 作り直す前のコードは使えない
  if public.consume_recovery_code('rec-a@example.com', c1) is not null and c1 <> c2 then raise exception '古いコードが使えた'; end if;
  -- 別の人のメールでは使えない
  if public.consume_recovery_code('rec-b@example.com', c2) is not null then raise exception '別の人のメールで使えた'; end if;
  -- 正しいコード（大文字小文字・前後の空白は気にしない）
  u := public.consume_recovery_code('  REC-A@example.com ', c2);
  if u is distinct from 'd0000000-0000-4000-8000-00000000000a'::uuid then raise exception '正しいコードで使えない'; end if;
  -- 1回使ったら無効
  if public.consume_recovery_code('rec-a@example.com', c2) is not null then raise exception '同じコードが2回使えた'; end if;
end $$;
reset role;

-- 5回続けて間違えると、正しいコードでも1時間使えない
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.create_recovery_code() as codeb \gset
commit;
select set_config('test.codeb', :'codeb', false);
set role service_role;
do $$
declare cb text := current_setting('test.codeb'); i int;
begin
  for i in 1..5 loop
    if public.consume_recovery_code('rec-b@example.com', '111111111111') is not null then raise exception '間違ったコードが通った'; end if;
  end loop;
  if public.consume_recovery_code('rec-b@example.com', cb) is not null then raise exception 'ロック中なのに通った'; end if;
end $$;
reset role;
update private.recovery_codes set locked_until = now() - interval '1 second' where user_id = :'B';
set role service_role;
do $$ begin
  if public.consume_recovery_code('rec-b@example.com', current_setting('test.codeb')) is null then raise exception 'ロックが明けても使えない'; end if;
end $$;
reset role;

-- ---------- 削除の記録 ----------
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.create_house('削除テスト', 'JPY') as h \gset
select invite_code from public.houses where id = :'h' \gset
commit;
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.join_house(:'invite_code');
commit;
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'daily', 1980, '洗剤', :'A', 'equal', array[:'A', :'B']::uuid[], null, null) as e1 \gset
select public.record_transfer(:'h', :'B', :'A', 500, (now() at time zone 'Asia/Tokyo')::date, '先月分') as t1 \gset
commit;
-- B が両方を消す
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.delete_expense(:'e1');
select public.delete_expense(:'t1');
select count(*) as seen_by_b from public.deletion_logs where house_id = :'h' \gset
commit;
-- グループ外の人には見えない
begin;
select set_config('request.jwt.claim.sub', :'X', true);
set local role authenticated;
select count(*) as seen_by_x from public.deletion_logs \gset
do $$ begin
  insert into public.deletion_logs (house_id, kind, spent_on, category, amount, currency) values
    ((select id from public.houses where name = '削除テスト'), 'expense', current_date, 'other', 1, 'JPY');
  raise exception '利用者が削除の記録を書けた';
exception when insufficient_privilege then null;
end $$;
commit;

do $$
declare e record; t record;
begin
  select * into e from public.deletion_logs where kind = 'expense' and memo = '洗剤';
  select * into t from public.deletion_logs where kind = 'transfer' and memo = '先月分';
  if e.id is null or t.id is null then raise exception '削除の記録が残っていない'; end if;
  if e.deleted_by <> 'd0000000-0000-4000-8000-00000000000b' or e.amount <> 1980 or e.currency <> 'JPY' or e.paid_by <> 'd0000000-0000-4000-8000-00000000000a' then
    raise exception '支出の削除の記録の中身が違う';
  end if;
  if jsonb_array_length(e.shares) <> 2 or (select sum((s ->> 'share')::bigint) from jsonb_array_elements(e.shares) s) <> 1980 then raise exception '負担の内訳が残っていない'; end if;
  if t.to_user <> 'd0000000-0000-4000-8000-00000000000a' or t.paid_by <> 'd0000000-0000-4000-8000-00000000000b' or t.amount <> 500 then raise exception '返金の削除の記録の中身が違う'; end if;
  if exists (select 1 from public.expenses where memo in ('洗剤', '先月分')) then raise exception '消えていない'; end if;
end $$;
\if :x_none
\else
  \echo 'NG: ほかの人の復旧コードの有無が見えた' \quit
\endif
select (:seen_by_b = 2 and :seen_by_x = 0) as visibility_ok \gset
\if :visibility_ok
  \echo '  復旧コード・削除の記録：OK'
\else
  \echo 'NG: 削除の記録の見え方が違う' \quit
\endif
