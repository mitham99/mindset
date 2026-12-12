-- =====================================================================
-- منصة مايند سيت · مخطط قاعدة البيانات (Supabase / PostgreSQL)
-- طُبّق على مشروع Supabase «mindset-platform» بتاريخ 12 ديسمبر 2026 (migration: init_mindset_schema).
-- يُنفَّذ مرة واحدة فقط على مشروع جديد.
-- =====================================================================


-- ---------- الجداول ----------

create table if not exists public.staff_emails (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('admin','manager')),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  phone text not null default '',
  from_place text not null default '',
  role text not null default 'visitor' check (role in ('visitor','admin','manager')),
  watched text[] not null default '{}',
  consent_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('w','p','c')),
  title text not null,
  description text not null default '',
  place text not null default '',
  start_date date not null,
  end_date date,
  t1 time not null default '17:00',
  t2 time not null default '20:00',
  deadline date,
  duration text not null default '',
  days_note text not null default '',
  seats int not null default 30 check (seats between 1 and 1000),
  status text not null default 'pending' check (status in ('pending','pub','closed','rej')),
  hidden boolean not null default false,
  poster_url text not null default '',
  tags text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (t2 > t1)
);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('ok','wait','cx')),
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('cv','writing','data','presentation','idea','interview')),
  title text not null check (char_length(title) between 1 and 80),
  description text not null check (char_length(description) between 20 and 400),
  link text not null default '' check (link = '' or link ~* '^https://'),
  status text not null default 'pending' check (status in ('pending','ok','rej')),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.work_likes (
  work_id uuid not null references public.works(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (work_id, user_id)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  minutes int not null default 4,
  icon text not null default 'video',
  video_url text not null default '' check (video_url = '' or video_url ~* '^https://'),
  points text[] not null default '{}',
  hidden boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  q text not null,
  a text not null,
  hidden boolean not null default false,
  sort int not null default 0
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);
create index if not exists regs_event_idx on public.registrations(event_id);
create index if not exists regs_user_idx on public.registrations(user_id);
create index if not exists works_event_idx on public.works(event_id);
create index if not exists works_user_idx on public.works(user_id);
create index if not exists likes_user_idx on public.work_likes(user_id);
create index if not exists events_created_by_idx on public.events(created_by);

-- ---------- دوال مساعدة ----------

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'guest')
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$ select public.my_role() in ('admin','manager') $$;
create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$ select public.my_role() = 'manager' $$;

-- إنشاء الملف الشخصي تلقائياً عند التسجيل، مع دور الفريق إن كان البريد مضافاً
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  select role into r from public.staff_emails where email = lower(new.email);
  insert into public.profiles (id, email, name, phone, from_place, role, consent_at)
  values (new.id, lower(new.email),
          coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''),
          coalesce(new.raw_user_meta_data->>'from_place', ''),
          coalesce(r, 'visitor'),
          case when (new.raw_user_meta_data->>'consent') = 'true' then now() end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- هل هذا البريد لفريق المبادرة ولم يُنشئ حسابه بعد؟ (لأول دخول للإداري والمدير)
create or replace function public.is_pending_staff(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_emails s where s.email = lower(p_email))
     and not exists (select 1 from auth.users u where lower(u.email) = lower(p_email))
$$;

-- أعداد المقاعد لكل فعالية (بدون كشف بيانات المسجلين)
create or replace function public.event_stats() returns table(event_id uuid, taken int, waiting int)
language sql stable security definer set search_path = public as $$
  select e.id,
         count(r.*) filter (where r.status = 'ok')::int,
         count(r.*) filter (where r.status = 'wait')::int
  from public.events e left join public.registrations r on r.event_id = e.id
  group by e.id
$$;

-- الحجز: مقعد مؤكد إن توفر، وإلا قائمة الانتظار
create or replace function public.book_event(p_event uuid) returns text
language plpgsql security definer set search_path = public as $$
declare e public.events; n int; s text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into e from public.events where id = p_event for update;
  if not found or e.status <> 'pub' or e.hidden then raise exception 'closed'; end if;
  if coalesce(e.end_date, e.start_date) < current_date then raise exception 'closed'; end if;
  select count(*) into n from public.registrations where event_id = p_event and status = 'ok';
  s := case when n < e.seats then 'ok' else 'wait' end;
  insert into public.registrations (event_id, user_id, status) values (p_event, auth.uid(), s)
  on conflict (event_id, user_id) do update
    set status = case when registrations.status = 'cx' then excluded.status else registrations.status end,
        created_at = case when registrations.status = 'cx' then now() else registrations.created_at end
  returning status into s;
  return s;
end $$;

-- الإلغاء: يرقّى أقدم من في الانتظار
create or replace function public.cancel_booking(p_event uuid) returns void
language plpgsql security definer set search_path = public as $$
declare w uuid;
begin
  update public.registrations set status = 'cx'
   where event_id = p_event and user_id = auth.uid() and status <> 'cx';
  if (select count(*) from public.registrations where event_id = p_event and status = 'ok')
       < (select seats from public.events where id = p_event) then
    select id into w from public.registrations
     where event_id = p_event and status = 'wait' order by created_at limit 1 for update;
    if w is not null then update public.registrations set status = 'ok' where id = w; end if;
  end if;
end $$;

-- إزالة إداري (المدير فقط)
create or replace function public.remove_staff(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'forbidden'; end if;
  if exists (select 1 from public.staff_emails where email = lower(p_email) and role = 'manager') then raise exception 'cannot_remove_manager'; end if;
  delete from public.staff_emails where email = lower(p_email);
  update public.profiles set role = 'visitor' where email = lower(p_email);
end $$;

-- إضافة إداري (المدير فقط): يرقّي حسابه إن كان موجوداً
create or replace function public.add_staff(p_email text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'forbidden'; end if;
  insert into public.staff_emails (email, role) values (lower(p_email), 'admin') on conflict do nothing;
  update public.profiles set role = 'admin' where email = lower(p_email) and role = 'visitor';
end $$;

-- حماية الفعاليات: الإداري ينشئ «بانتظار الاعتماد»، والاعتماد والإخفاء للمدير
create or replace function public.guard_events() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_manager() then
    if tg_op = 'INSERT' and new.status = 'pending' then new.status := 'pub'; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.hidden := false; new.created_by := auth.uid();
  else
    if old.status = 'pending' and new.status <> 'pending' then raise exception 'manager_approval_required'; end if;
    if old.status in ('pub','closed') and new.status not in ('pub','closed') then raise exception 'forbidden'; end if;
    if new.hidden <> old.hidden then raise exception 'forbidden'; end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_events on public.events;
create trigger guard_events before insert or update on public.events
  for each row execute function public.guard_events();

-- حماية الأعمال: الإخفاء للمدير، والقبول والرفض للفريق
create or replace function public.guard_works() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.hidden := false; new.user_id := auth.uid();
    select name into new.author_name from public.profiles where id = auth.uid();
    if not exists (select 1 from public.registrations where user_id = auth.uid() and event_id = new.event_id and attended) then
      raise exception 'attendance_required';
    end if;
  elsif new.hidden <> old.hidden and not public.is_manager() then
    raise exception 'forbidden';
  end if;
  return new;
end $$;
drop trigger if exists guard_works on public.works;
create trigger guard_works before insert or update on public.works
  for each row execute function public.guard_works();

-- ---------- الصلاحيات (RLS) ----------

alter table public.staff_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;
alter table public.works enable row level security;
alter table public.work_likes enable row level security;
alter table public.lessons enable row level security;
alter table public.faqs enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists staff_manager on public.staff_emails;
create policy staff_manager on public.staff_emails for select using ((select public.is_manager()));

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = (select auth.uid()) or (select public.is_staff()));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated, anon;
grant update (name, phone, from_place, watched) on public.profiles to authenticated;

drop policy if exists events_read on public.events;
create policy events_read on public.events for select
  using ((status in ('pub','closed') and not hidden) or (select public.is_staff())
         or exists (select 1 from public.registrations r where r.event_id = events.id and r.user_id = (select auth.uid())));
drop policy if exists events_insert on public.events;
create policy events_insert on public.events for insert with check ((select public.is_staff()));
drop policy if exists events_update on public.events;
create policy events_update on public.events for update using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists events_delete on public.events;
create policy events_delete on public.events for delete using ((select public.is_manager()));

drop policy if exists regs_read on public.registrations;
create policy regs_read on public.registrations for select using (user_id = (select auth.uid()) or (select public.is_staff()));
drop policy if exists regs_attend on public.registrations;
create policy regs_attend on public.registrations for update using ((select public.is_staff())) with check ((select public.is_staff()));
revoke insert, update, delete on public.registrations from authenticated, anon;
grant update (attended) on public.registrations to authenticated;

drop policy if exists works_read on public.works;
create policy works_read on public.works for select
  using ((status = 'ok' and not hidden) or user_id = (select auth.uid()) or (select public.is_staff()));
drop policy if exists works_insert on public.works;
create policy works_insert on public.works for insert with check ((select auth.uid()) is not null);
drop policy if exists works_update on public.works;
create policy works_update on public.works for update using ((select public.is_staff())) with check ((select public.is_staff()));
revoke update on public.works from authenticated, anon;
grant update (status, hidden) on public.works to authenticated;

drop policy if exists likes_read on public.work_likes;
create policy likes_read on public.work_likes for select using (true);
drop policy if exists likes_write on public.work_likes;
create policy likes_write on public.work_likes for insert
  with check (user_id = (select auth.uid()) and exists (select 1 from public.works w where w.id = work_id and w.status = 'ok'));
drop policy if exists likes_delete on public.work_likes;
create policy likes_delete on public.work_likes for delete using (user_id = (select auth.uid()));

drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons for select using (not hidden or (select public.is_manager()));
create policy lessons_insert on public.lessons for insert with check ((select public.is_manager()));
create policy lessons_update on public.lessons for update using ((select public.is_manager())) with check ((select public.is_manager()));
create policy lessons_delete on public.lessons for delete using ((select public.is_manager()));

drop policy if exists faqs_read on public.faqs;
create policy faqs_read on public.faqs for select using (not hidden or (select public.is_manager()));
create policy faqs_insert on public.faqs for insert with check ((select public.is_manager()));
create policy faqs_update on public.faqs for update using ((select public.is_manager())) with check ((select public.is_manager()));
create policy faqs_delete on public.faqs for delete using ((select public.is_manager()));

drop policy if exists site_read on public.site_settings;
create policy site_read on public.site_settings for select using (true);
create policy site_insert on public.site_settings for insert with check ((select public.is_manager()));
create policy site_update on public.site_settings for update using ((select public.is_manager())) with check ((select public.is_manager()));

revoke execute on function public.book_event(uuid), public.cancel_booking(uuid), public.add_staff(text), public.remove_staff(text) from public, anon;
grant execute on function public.book_event(uuid), public.cancel_booking(uuid), public.add_staff(text), public.remove_staff(text) to authenticated;
revoke execute on function public.handle_new_user(), public.guard_events(), public.guard_works() from public, anon, authenticated;

-- ---------- تخزين الملصقات ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy posters_write on storage.objects for insert to authenticated with check (bucket_id = 'posters' and (select public.is_staff()));
create policy posters_update on storage.objects for update to authenticated using (bucket_id = 'posters' and (select public.is_staff()));

-- ---------- البيانات الأولية ----------
insert into public.staff_emails (email, role) values ('mithamahmed99@gmail.com', 'manager') on conflict do nothing;

insert into public.site_settings (key, value) values
('sections', '{"announce":{"on":true,"title":"الإعلانات","sub":""},"journey":{"on":true,"title":"رحلة 2027","sub":"ورش قصيرة، وبرنامج ممتد، ومعسكر تطبيقي."},"showcase":{"on":true,"title":"أعمال المشاركين","sub":"ما أنجزه المشاركون في الفعاليات التي حضروها."},"free":{"on":true,"title":"دروس مجانية سريعة","sub":"فيديوهات قصيرة مسجّلة، كل درس أقل من 5 دقائق."},"faq":{"on":true,"title":"أسئلة شائعة","sub":""}}'),
('footer', '{"l1":"مبادرة شبابية تطوعية · شمال الباطنة","l2":"تحت مظلة وزارة الثقافة والرياضة والشباب"}')
on conflict (key) do nothing;

insert into public.faqs (q, a, sort) select * from (values
 ('هل أحتاج خلفية تقنية؟','لا. نستخدم أدوات جاهزة ونبدأ من الصفر.',1),
 ('هل أحتاج جهاز حاسوب؟','يفضّل ذلك. إذا لم يتوفر لديك، تواصل معنا قبل الفعالية ونحاول توفير جهاز.',2),
 ('هل تضمنون لي وظيفة؟','لا. نرفع جاهزيتك ونعطيك ما تعرضه على صاحب العمل، والتوظيف قراره.',3),
 ('من يستطيع التسجيل؟','الشباب العُماني من 18 إلى 29 عاماً.',4)) v(q,a,s)
where not exists (select 1 from public.faqs);

insert into public.lessons (title, minutes, icon, points, sort) select * from (values
 ('اكتب أول طلب واضح لأداة ذكاء اصطناعي',4,'prompt',array['حدد الدور: «تصرّف كمسؤول توظيف».','أعطِ السياق: الوظيفة، والمكان، ومستواك.','اطلب شكل النتيجة: قائمة، أو جدول، أو فقرة.'],1),
 ('راجع إجابة الأداة قبل أن تثق بها',3,'responsible',array['تحقق من الأرقام والأسماء والتواريخ.','اسأل الأداة عن مصدرها، ثم راجعه بنفسك.','لا تُدخل بيانات شخصية أو سرية.'],2),
 ('حوّل إعلان وظيفة إلى قائمة متطلبات',5,'job',array['انسخ نص الإعلان كاملاً.','اطلب المتطلبات مرتبة حسب الأهمية.','قارنها بخبرتك وحدد الفجوات.'],3),
 ('جهّز إجابة «حدّثني عن نفسك»',4,'interview',array['اكتب ثلاث نقاط عن نفسك.','اطلب صياغتها في دقيقة واحدة.','تدرّب عليها بصوت مسموع.'],4),
 ('إيميل رسمي بالإنجليزية في دقيقتين',3,'mail',array['اكتب الفكرة بالعربية أولاً.','اطلب نبرة رسمية مختصرة.','راجع الاسم والموعد قبل الإرسال.'],5),
 ('لخّص جدول Excel بسؤال واحد',5,'data',array['صف أعمدة الجدول للأداة.','اطلب المعادلة لا النتيجة فقط.','جرّبها على عدة صفوف وتحقق منها.'],6)) v(t,m,i,p,s)
where not exists (select 1 from public.lessons);
