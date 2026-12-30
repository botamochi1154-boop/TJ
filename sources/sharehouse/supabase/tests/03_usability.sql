-- 締めの取り消し・「今月はなし」の取り消し・再設定コードの記録（ローカル検証用。本番では実行しない）
\set A 'e0000000-0000-4000-8000-00000000000a'
\set B 'e0000000-0000-4000-8000-00000000000b'
\set C 'e0000000-0000-4000-8000-00000000000c'
insert into auth.users (id, email, raw_user_meta_data) values
  (:'A', 'use-a@example.com', '{"display_name":"A"}'),
  (:'B', 'use-b@example.com', '{"display_name":"B"}'),
  (:'C', 'use-c@example.com', '{"display_name":"C"}');

begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.create_house('使いやすさテスト', 'JPY') as h \gset
select invite_code from public.houses where id = :'h' \gset
commit;
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.join_house(:'invite_code');
commit;

-- ---------- 締めの取り消し ----------
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'food', 4000, '一回目', :'A', 'equal', array[:'A', :'B']::uuid[], null, null);
select public.close_period(:'h', 1) as cl1 \gset
-- 送金がまだなので取り消せる
select public.reopen_closing(:'cl1');
commit;
do $$ begin
  if exists (select 1 from public.closings where house_id = (select id from public.houses where name = '使いやすさテスト')) then raise exception '締めが消えていない'; end if;
  if (select closing_id from public.expenses where memo = '一回目') is not null then raise exception '支出が未精算に戻っていない'; end if;
  if exists (select 1 from public.closing_transfers where house_id = (select id from public.houses where name = '使いやすさテスト')) then raise exception '送金案が残っている'; end if;
  -- 誰が・いつ取り消したかが残る
  if (select count(*) from public.reopen_logs l join public.profiles p on p.id = l.reopened_by
      where l.house_id = (select id from public.houses where name = '使いやすさテスト') and l.seq = 1 and l.total = 4000 and p.display_name = 'A') <> 1 then
    raise exception '取り消しの記録が残っていない';
  end if;
end $$;

-- もう一度締めて、B が送金済みにすると取り消せない
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.close_period(:'h', 1) as cl2 \gset
commit;
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.mark_transfer((select id from public.closing_transfers where closing_id = :'cl2'), 'sent');
commit;
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select set_config('test.cl2', :'cl2', true);
do $$ begin
  perform public.reopen_closing(current_setting('test.cl2')::uuid);
  raise exception '送金済みなのに取り消せた';
exception when raise_exception then
  if sqlerrm <> 'TRANSFERS_STARTED' then raise; end if;
end $$;
commit;

-- 3回目を締めると、2回目（直前ではない）は取り消せない
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select public.mark_transfer((select id from public.closing_transfers where closing_id = :'cl2'), 'unsent');
commit;
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'food', 1000, '二回目', :'A', 'equal', array[:'A', :'B']::uuid[], null, null);
select public.close_period(:'h', 1) as cl3 \gset
select set_config('test.cl2', :'cl2', true);
do $$ begin
  perform public.reopen_closing(current_setting('test.cl2')::uuid);
  raise exception '直前ではない締めを取り消せた';
exception when raise_exception then
  if sqlerrm <> 'NOT_LATEST_CLOSING' then raise; end if;
end $$;
-- 締めたあとに未精算の記録があると取り消せない
select public.save_expense(null, :'h', (now() at time zone 'Asia/Tokyo')::date, 'food', 500, '三回目', :'A', 'equal', array[:'A', :'B']::uuid[], null, null);
select set_config('test.cl3', :'cl3', true);
do $$ begin
  perform public.reopen_closing(current_setting('test.cl3')::uuid);
  raise exception '未精算があるのに取り消せた';
exception when raise_exception then
  if sqlerrm <> 'HAS_OPEN_EXPENSES_AFTER' then raise; end if;
end $$;
commit;

-- グループ外の人は取り消せない
begin;
select set_config('request.jwt.claim.sub', :'C', true);
set local role authenticated;
select set_config('test.cl3', :'cl3', true);
do $$ begin
  perform public.reopen_closing(current_setting('test.cl3')::uuid);
  raise exception 'グループ外の人が取り消せた';
exception when raise_exception then
  if sqlerrm not in ('NOT_MEMBER', 'NOT_AUTHENTICATED') then raise; end if;
end $$;
commit;

-- ---------- 「今月はなし」の取り消し ----------
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.save_recurring(null, :'h', '電気代', 'utilities', null, :'A', 'equal', array[:'A', :'B']::uuid[], null, 1,
  date_trunc('month', (now() at time zone 'Asia/Tokyo')::date)::date, true) as rv \gset
select public.skip_recurring(:'rv', (now() at time zone 'Asia/Tokyo')::date);
select count(*) as skipped from public.recurring_skips where recurring_id = :'rv' \gset
select public.unskip_recurring(:'rv', (now() at time zone 'Asia/Tokyo')::date);
select count(*) as after_unskip from public.recurring_skips where recurring_id = :'rv' \gset
commit;
select (:skipped = 1 and :after_unskip = 0) as unskip_ok \gset
\if :unskip_ok
\else
  \echo 'NG: 「今月はなし」を取り消せない' \quit
\endif

-- ---------- 再設定コードの記録 ----------
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.issue_reset_code(:'B') as code \gset
commit;
select set_config('test.code', :'code', false);
set role service_role;
do $$ begin
  if public.consume_reset_code('use-b@example.com', current_setting('test.code')) is null then raise exception 'コードが使えない'; end if;
end $$;
reset role;
-- B（本人）は記録を見られる。A・C には見えない
begin;
select set_config('request.jwt.claim.sub', :'B', true);
set local role authenticated;
select count(*) as b_events, bool_and(used_at is not null) as b_used, max(issued_by_name) as b_by from public.my_reset_events() \gset
select set_config('request.jwt.claim.sub', :'A', true);
select count(*) as a_events from public.my_reset_events() \gset
select set_config('request.jwt.claim.sub', :'C', true);
select count(*) as c_events from public.my_reset_events() \gset
commit;
-- 心当たりがなければ本人がコードを止められる。止めたコードは使えない
begin;
select set_config('request.jwt.claim.sub', :'A', true);
set local role authenticated;
select public.issue_reset_code(:'B') as code2 \gset
select set_config('request.jwt.claim.sub', :'B', true);
select bool_or(code_active) as active_before from public.my_reset_events() \gset
select public.revoke_my_reset_code() as revoked \gset
select bool_or(code_active) as active_after, count(*) filter (where revoked_at is not null) as n_revoked from public.my_reset_events() \gset
-- 他人のコードは止められない（A が止めても B あての記録は変わらない）
select set_config('request.jwt.claim.sub', :'A', true);
select public.revoke_my_reset_code() as a_revoked \gset
commit;
select set_config('test.code2', :'code2', false);
set role service_role;
select (public.consume_reset_code('use-b@example.com', current_setting('test.code2')) is null) as blocked \gset
reset role;
select (:b_events = 1 and :'b_used' = 't' and :'b_by' = 'A' and :a_events = 0 and :c_events = 0
        and :'active_before' = 't' and :revoked = 1 and :'active_after' = 'f' and :n_revoked = 1 and :a_revoked = 0 and :'blocked' = 't') as events_ok \gset
\if :events_ok
  \echo '  締めの取り消し（記録つき）・今月はなしの取り消し・再設定コードの記録と停止：OK'
\else
  \echo 'NG: 再設定コードの記録・停止が違う' :b_events :b_used :b_by :a_events :c_events :active_before :revoked :active_after :n_revoked :a_revoked :blocked \quit
\endif
