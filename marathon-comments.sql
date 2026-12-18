-- ═══════════ MARAFON: IZOHLAR ═══════════
-- Supabase → SQL Editor → New query → hammasini qo'yib Run. Qayta ishga tushirsa ham xavfsiz.
-- O'quvchi login (token) orqali izoh yozadi; izohlarni faqat ustoz (authenticated) ko'radi va o'chiradi.
create table if not exists mar_comments (
  id           uuid primary key default gen_random_uuid(),
  account_id   uuid references mar_accounts(id) on delete cascade,
  student_name text not null,
  group_code   text not null default '',
  day          int,
  body         text not null check (char_length(body) between 3 and 1000),
  created_at   timestamptz not null default now()
);
create index if not exists mar_comments_at on mar_comments (created_at desc);
alter table mar_comments enable row level security;
drop policy if exists mar_comments_all on mar_comments;
create policy mar_comments_all on mar_comments for all to authenticated using (true) with check (true);

create or replace function mar_comment_add(tok uuid, d int, body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a mar_accounts; b text := trim(coalesce(body, ''));
begin
  a := mar_acc(tok);
  if a.id is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if not a.active then return jsonb_build_object('ok', false, 'reason', 'inactive'); end if;
  if a.expires_on < mar_today() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  if char_length(b) < 3 then return jsonb_build_object('ok', false, 'reason', 'short'); end if;
  if (select count(*) from mar_comments where account_id = a.id and created_at > now() - interval '24 hours') >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;
  insert into mar_comments (account_id, student_name, group_code, day, body)
  values (a.id, a.student_name, a.group_code, case when d between 1 and 100 then d end, left(b, 1000));
  return jsonb_build_object('ok', true);
end $$;

create or replace function mar_comment_mine(tok uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a mar_accounts;
begin
  a := mar_acc(tok);
  if a.id is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'day', day, 'body', body, 'created_at', created_at) order by created_at desc)
                   from (select * from mar_comments where account_id = a.id order by created_at desc limit 20) x), '[]'::jsonb);
end $$;

grant execute on function mar_comment_add(uuid, int, text), mar_comment_mine(uuid) to anon, authenticated;
