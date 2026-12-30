-- =====================================================================
-- 1) 復旧コード：1人でもパスワードを戻せるようにする
--    ・12桁の数字。表示するのは作ったときの1回だけ。DB にはハッシュだけ保存する
--    ・使うと無効になる（使ったら作り直してもらう）
--    ・間違いが5回続いたら1時間使えなくする
-- 2) 削除の記録：支出・返金を削除したとき「誰が・いつ・何を」消したかを残す
-- =====================================================================

-- ---------- 1) 復旧コード ----------
create table if not exists private.recovery_codes (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  code_hash    text not null,
  created_at   timestamptz not null default now(),
  attempts     int not null default 0,
  locked_until timestamptz
);
revoke all on table private.recovery_codes from public, anon, authenticated;

-- 作る（作り直すと前のコードは使えなくなる）。返したコードはこの1回しか見られない
create or replace function public.create_recovery_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  b bytea := extensions.gen_random_bytes(8);
  v_code text := '';
  i int;
begin
  if v_uid is null then perform private.err('NOT_AUTHENTICATED'); end if;
  -- 8バイトの乱数から12桁（各桁 0〜9）。256 は 10 で割り切れないので偏りを避けて捨てながら作る
  i := 0;
  while char_length(v_code) < 12 loop
    if i >= length(b) then b := extensions.gen_random_bytes(8); i := 0; end if;
    if get_byte(b, i) < 250 then v_code := v_code || (get_byte(b, i) % 10)::text; end if;
    i := i + 1;
  end loop;
  insert into private.recovery_codes (user_id, code_hash, created_at, attempts, locked_until)
  values (v_uid, extensions.crypt(v_code, extensions.gen_salt('bf', 10)), now(), 0, null)
  on conflict (user_id) do update set code_hash = excluded.code_hash, created_at = excluded.created_at, attempts = 0, locked_until = null;
  return v_code;
end $$;

-- 自分の復旧コードがいつ作られたか（無ければ null）。コードそのものは返さない
create or replace function public.recovery_code_created_at() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select created_at from private.recovery_codes where user_id = (select auth.uid())
$$;

-- ログイン画面から使う（サーバーの関数からだけ呼べる）。正しければ利用者の ID を返し、コードは無効にする
create or replace function public.consume_recovery_code(p_email text, p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; r private.recovery_codes;
begin
  select id into v_user from auth.users where lower(email) = lower(btrim(coalesce(p_email, ''))) limit 1;
  if v_user is null then return null; end if;
  select * into r from private.recovery_codes where user_id = v_user for update;
  if r.user_id is null then return null; end if;
  if r.locked_until is not null and r.locked_until > now() then return null; end if;
  if extensions.crypt(coalesce(p_code, ''), r.code_hash) <> r.code_hash then
    update private.recovery_codes
      set attempts = attempts + 1,
          -- 5回続けて間違えたら1時間止める（そのあとは1回間違えるごとにまた1時間）
          locked_until = case when attempts + 1 >= 5 then now() + interval '1 hour' else locked_until end
    where user_id = v_user;
    return null;
  end if;
  delete from private.recovery_codes where user_id = v_user;
  return v_user;
end $$;

revoke all on function public.create_recovery_code(), public.recovery_code_created_at(), public.consume_recovery_code(text, text)
  from public, anon, authenticated;
grant execute on function public.create_recovery_code(), public.recovery_code_created_at() to authenticated;
grant execute on function public.consume_recovery_code(text, text) to service_role;

-- ---------- 2) 削除の記録 ----------
create table if not exists public.deletion_logs (
  id          uuid primary key default gen_random_uuid(),
  house_id    uuid not null references public.houses (id) on delete cascade,
  kind        text not null check (kind in ('expense', 'transfer')),
  deleted_by  uuid references public.profiles (id) on delete set null,
  deleted_at  timestamptz not null default now(),
  spent_on    date not null,
  category    public.sh_category not null,
  amount      bigint not null,
  currency    text not null check (currency in ('JPY', 'EUR')),
  memo        text not null default '',
  paid_by     uuid,
  -- 返金なら受け取った人。支出なら対象者と負担額
  to_user     uuid,
  shares      jsonb not null default '[]'::jsonb
);
create index if not exists deletion_logs_house_idx on public.deletion_logs (house_id, deleted_at desc);
alter table public.deletion_logs enable row level security;
drop policy if exists deletion_logs_select on public.deletion_logs;
create policy deletion_logs_select on public.deletion_logs for select to authenticated using (private.is_member(house_id));
revoke all on table public.deletion_logs from anon, authenticated;
grant select on table public.deletion_logs to authenticated;

create or replace function public.delete_expense(p_expense_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_row public.expenses; v_uid uuid;
begin
  select * into v_row from public.expenses where id = p_expense_id for update;
  if v_row.id is null then perform private.err('NOT_FOUND'); end if;
  v_uid := private.require_member(v_row.house_id);
  if v_row.closing_id is not null then perform private.err('ALREADY_CLOSED'); end if;
  if v_row.recurring_id is not null then
    insert into public.recurring_skips (recurring_id, month) values (v_row.recurring_id, v_row.recurring_month) on conflict do nothing;
  end if;
  insert into public.deletion_logs (house_id, kind, deleted_by, spent_on, category, amount, currency, memo, paid_by, to_user, shares)
  select v_row.house_id, v_row.kind, v_uid, v_row.spent_on, v_row.category, v_row.amount, v_row.currency, v_row.memo, v_row.paid_by,
         case when v_row.kind = 'transfer' then (select s.user_id from public.expense_shares s where s.expense_id = v_row.id limit 1) end,
         coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'share', s.share) order by s.user_id)
                   from public.expense_shares s where s.expense_id = v_row.id), '[]'::jsonb);
  delete from public.expenses where id = p_expense_id;
end $$;
grant execute on function public.delete_expense(uuid) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.deletion_logs;
exception when duplicate_object then null;
end $$;
