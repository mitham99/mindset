-- تسجيل الحضور برمز QR والاستبيان بعد الحضور

-- رمز الحضور لكل فعالية: يراه الفريق فقط
create table if not exists public.event_checkin (
  event_id uuid primary key references public.events(id) on delete cascade,
  code text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  updated_at timestamptz not null default now()
);
alter table public.event_checkin enable row level security;
drop policy if exists checkin_staff on public.event_checkin;
create policy checkin_staff on public.event_checkin for select using ((select public.is_staff()));
revoke insert, update, delete on public.event_checkin from authenticated, anon;

-- يعيد رمز الفعالية (وينشئه أول مرة)، أو يجدّده إذا طُلب ذلك
create or replace function public.checkin_code(p_event uuid, p_reset boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.is_staff() then raise exception 'forbidden'; end if;
  insert into public.event_checkin (event_id) values (p_event)
  on conflict (event_id) do update
    set code = case when p_reset then substr(replace(gen_random_uuid()::text, '-', ''), 1, 16) else event_checkin.code end,
        updated_at = case when p_reset then now() else event_checkin.updated_at end
  returning code into c;
  return c;
end $$;

-- المشارك يمسح الرمز: يُسجَّل حضوره ببيانات حسابه
-- متاح في آخر الفعالية: من قبل نهايتها بـ45 دقيقة إلى ساعة بعد نهايتها (بتوقيت مسقط)
create or replace function public.check_in(p_event uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  e public.events; c text; r public.registrations;
  lt timestamp := now() at time zone 'Asia/Muscat';
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into e from public.events where id = p_event;
  if not found or e.status not in ('pub','closed') then raise exception 'bad_code'; end if;
  select code into c from public.event_checkin where event_id = p_event;
  if c is null or c <> p_code then raise exception 'bad_code'; end if;
  if lt::date < e.start_date or lt::date > coalesce(e.end_date, e.start_date)
     or lt::time < e.t2 - interval '45 minutes' or lt::time > e.t2 + interval '60 minutes' then
    raise exception 'checkin_closed';
  end if;
  select * into r from public.registrations where event_id = p_event and user_id = auth.uid() for update;
  if found and r.attended then return 'already'; end if;
  if found then
    update public.registrations set status = 'ok', attended = true where id = r.id;
  else
    insert into public.registrations (event_id, user_id, status, attended) values (p_event, auth.uid(), 'ok', true);
  end if;
  return 'ok';
end $$;

-- الاستبيان: مرة واحدة لكل مشارك في كل فعالية، وبعد تسجيل الحضور فقط
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  benefit text not null check (benefit in ('high','mid','low')),
  recommend text not null check (recommend in ('yes','maybe','no')),
  next_topic text not null default '' check (char_length(next_topic) <= 300),
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists feedback_event_idx on public.feedback(event_id);
alter table public.feedback enable row level security;
drop policy if exists feedback_read on public.feedback;
create policy feedback_read on public.feedback for select using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete on public.feedback from authenticated, anon;

create or replace function public.submit_feedback(p_event uuid, p_rating int, p_benefit text, p_recommend text, p_next text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.registrations where event_id = p_event and user_id = auth.uid() and attended) then
    raise exception 'not_attended';
  end if;
  insert into public.feedback (event_id, user_id, rating, benefit, recommend, next_topic)
  values (p_event, auth.uid(), p_rating, p_benefit, p_recommend, left(coalesce(p_next, ''), 300))
  on conflict (event_id, user_id) do update
    set rating = excluded.rating, benefit = excluded.benefit, recommend = excluded.recommend,
        next_topic = excluded.next_topic, created_at = now();
end $$;

revoke execute on function public.checkin_code(uuid, boolean) from anon, public;
revoke execute on function public.check_in(uuid, text) from anon, public;
revoke execute on function public.submit_feedback(uuid, int, text, text, text) from anon, public;
grant execute on function public.checkin_code(uuid, boolean) to authenticated;
grant execute on function public.check_in(uuid, text) to authenticated;
grant execute on function public.submit_feedback(uuid, int, text, text, text) to authenticated;

-- ===== شهادات الحضور (أُضيفت لاحقاً؛ submit_feedback صارت تأخذ الاسم وتعيد رمز الشهادة) =====
create sequence if not exists public.cert_seq;
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  serial text not null unique,
  token text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 3 and 80),
  issued_at timestamptz not null default now(),
  unique (event_id, user_id)
);
alter table public.certificates enable row level security;
drop policy if exists certs_read on public.certificates;
create policy certs_read on public.certificates for select using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete on public.certificates from authenticated, anon;
-- الدالتان submit_feedback(…, p_name) و verify_certificate(p_token): انظر ترحيل certificates في Supabase
