-- Initial schema (applied 2026-12-17 as migrations clinic_schema + tighten_anon_grants).
-- Later changes live in supabase/migrations/, applied in file-name order.
-- =====================================================================
-- Dr. Rayhan's Dental — database schema for Supabase (free plan)
-- Run this whole file once in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

-- gen_random_uuid() is built into Postgres 13+ (Supabase), no extension needed.

-- Human-friendly codes: DRD-1001, CS-2001, RX-3001, AP-4001
create sequence if not exists public.patient_code_seq start 1001;
create sequence if not exists public.case_code_seq start 2001;
create sequence if not exists public.rx_code_seq start 3001;
create sequence if not exists public.appt_code_seq start 4001;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text,
  role text not null default 'doctor',
  created_at timestamptz not null default now()
);

create table if not exists public.clinic_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.clinic_settings (id, data) values (1, '{
  "slotMinutes": 30,
  "sessions": [
    {"key": "morning", "start": "10:00", "end": "13:00", "enabled": true},
    {"key": "evening", "start": "17:30", "end": "22:00", "enabled": true}
  ],
  "closedWeekdays": [5],
  "holidays": [],
  "bookingDaysAhead": 21,
  "clinicWhatsapp": "8801927873271",
  "notice": ""
}'::jsonb) on conflict (id) do nothing;

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DRD-' || nextval('public.patient_code_seq')),
  name text not null,
  age int,
  sex text,
  phone text not null,
  email text,
  address text,
  blood_group text,
  medical_history text,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists patients_phone_idx on public.patients (phone);

create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('CS-' || nextval('public.case_code_seq')),
  patient_id uuid not null references public.patients (id) on delete cascade,
  title text not null,
  chief_complaint text,
  status text not null default 'ongoing' check (status in ('ongoing', 'closed')),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists cases_patient_idx on public.cases (patient_id);

create table if not exists public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('RX-' || nextval('public.rx_code_seq')),
  patient_id uuid not null references public.patients (id) on delete cascade,
  case_id uuid references public.cases (id) on delete set null,
  doctor text not null default 'rayhan',
  visit_date date not null default ((now() at time zone 'Asia/Dhaka')::date),
  cc text, oe text, pmh text, treatment_plan text, advice text, treatment_done text,
  medicines jsonb not null default '[]'::jsonb,
  next_visit date,
  created_at timestamptz not null default now()
);
create index if not exists prescriptions_patient_idx on public.prescriptions (patient_id);
create index if not exists prescriptions_case_idx on public.prescriptions (case_id);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('AP-' || nextval('public.appt_code_seq')),
  patient_id uuid references public.patients (id) on delete set null,
  name text not null,
  phone text not null,
  email text,
  appt_date date not null,
  appt_time text not null check (appt_time ~ '^\d{2}:\d{2}$'),
  service text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'no-show', 'cancelled')),
  sms_sent_at timestamptz,
  created_at timestamptz not null default now()
);
-- THE double-booking guard: one active appointment per date + time.
create unique index if not exists appointments_one_per_slot
  on public.appointments (appt_date, appt_time) where status <> 'cancelled';
create index if not exists appointments_patient_idx on public.appointments (patient_id);

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  category text,
  before_url text not null,
  after_url text not null,
  published boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()));
$$;

-- Public: only the taken times for one day (no names or phone numbers).
create or replace function public.get_booked_slots(p_date date)
returns table (appt_time text)
language sql stable security definer set search_path = public as $$
  select a.appt_time from public.appointments a
  where a.appt_date = p_date and a.status <> 'cancelled';
$$;

create or replace function public.slot_minutes(p text) returns int
language sql immutable set search_path = public as $$ select split_part(p, ':', 1)::int * 60 + split_part(p, ':', 2)::int $$;

-- Public: validates and books one slot. Raises SLOT_TAKEN if someone got it first.
create or replace function public.book_appointment(
  p_name text, p_phone text, p_email text, p_date date, p_time text, p_service text, p_note text
) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Dhaka';
  v_today date := v_now::date;
  v_s jsonb;
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_slot int;
  v_t int;
  v_ok boolean := false;
  v_sess jsonb;
  v_active int;
  v_patient public.patients;
  v_row public.appointments;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  if coalesce(p_time, '') !~ '^\d{2}:\d{2}$' then raise exception 'INVALID_TIME'; end if;

  select data into v_s from public.clinic_settings where id = 1;
  v_s := coalesce(v_s, '{}'::jsonb);
  v_slot := coalesce((v_s ->> 'slotMinutes')::int, 30);
  v_t := public.slot_minutes(p_time);

  if p_date < v_today or p_date >= v_today + coalesce((v_s ->> 'bookingDaysAhead')::int, 21) then
    raise exception 'INVALID_DATE';
  end if;
  if coalesce(v_s -> 'closedWeekdays', '[5]'::jsonb) @> to_jsonb(extract(dow from p_date)::int)
     or coalesce(v_s -> 'holidays', '[]'::jsonb) @> to_jsonb(to_char(p_date, 'YYYY-MM-DD')) then
    raise exception 'CLOSED_DAY';
  end if;
  if p_date = v_today and v_t < extract(hour from v_now)::int * 60 + extract(minute from v_now)::int then
    raise exception 'PAST_TIME';
  end if;

  for v_sess in select * from jsonb_array_elements(coalesce(v_s -> 'sessions',
      '[{"start":"10:00","end":"13:00","enabled":true},{"start":"17:30","end":"22:00","enabled":true}]'::jsonb))
  loop
    if coalesce((v_sess ->> 'enabled')::boolean, true)
       and v_t >= public.slot_minutes(v_sess ->> 'start')
       and v_t + v_slot <= public.slot_minutes(v_sess ->> 'end')
       and (v_t - public.slot_minutes(v_sess ->> 'start')) % v_slot = 0 then
      v_ok := true;
    end if;
  end loop;
  if not v_ok then raise exception 'INVALID_TIME'; end if;

  -- simple abuse limit: max 3 upcoming bookings per mobile number
  select count(*) into v_active from public.appointments
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and appt_date >= v_today and status in ('pending', 'confirmed');
  if v_active >= 3 then raise exception 'TOO_MANY_BOOKINGS'; end if;

  select * into v_patient from public.patients
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
   order by created_at limit 1;

  begin
    insert into public.appointments (patient_id, name, phone, email, appt_date, appt_time, service, note)
    values (v_patient.id, left(trim(p_name), 120), '+880' || v_digits, nullif(trim(coalesce(p_email, '')), ''),
            p_date, p_time, nullif(p_service, ''), left(nullif(p_note, ''), 500))
    returning * into v_row;
  exception when unique_violation then
    raise exception 'SLOT_TAKEN';
  end;

  return json_build_object('code', v_row.code, 'date', v_row.appt_date, 'time', v_row.appt_time, 'patient_code', v_patient.code);
end $$;

-- Public: a patient sees their own prescriptions with patient ID + mobile number.
create or replace function public.portal_lookup(p_code text, p_phone text) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  v_p public.patients;
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
begin
  if length(v_digits) < 10 then return null; end if;
  select * into v_p from public.patients
   where code = upper(trim(p_code)) and right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits;
  if not found then return null; end if;
  return json_build_object(
    'patient', json_build_object('id', v_p.id, 'code', v_p.code, 'name', v_p.name, 'age', v_p.age,
                                 'sex', v_p.sex, 'phone', v_p.phone, 'medical_history', v_p.medical_history),
    'prescriptions', coalesce((
      select json_agg(json_build_object(
        'id', r.id, 'code', r.code, 'doctor', r.doctor, 'visit_date', r.visit_date, 'cc', r.cc, 'oe', r.oe,
        'pmh', r.pmh, 'treatment_plan', r.treatment_plan, 'advice', r.advice, 'treatment_done', r.treatment_done,
        'medicines', r.medicines, 'next_visit', r.next_visit,
        'case', case when c.id is null then null else json_build_object('code', c.code, 'title', c.title) end
      ) order by r.visit_date desc, r.created_at desc)
      from public.prescriptions r left join public.cases c on c.id = r.case_id
      where r.patient_id = v_p.id), '[]'::json)
  );
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.staff enable row level security;
alter table public.clinic_settings enable row level security;
alter table public.patients enable row level security;
alter table public.cases enable row level security;
alter table public.prescriptions enable row level security;
alter table public.appointments enable row level security;
alter table public.stories enable row level security;

drop policy if exists "staff sees self" on public.staff;
create policy "staff sees self" on public.staff for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "settings readable" on public.clinic_settings;
create policy "settings readable" on public.clinic_settings for select to anon, authenticated using (true);
drop policy if exists "staff manage settings" on public.clinic_settings;
create policy "staff manage settings" on public.clinic_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "staff manage patients" on public.patients;
create policy "staff manage patients" on public.patients for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage cases" on public.cases;
create policy "staff manage cases" on public.cases for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage prescriptions" on public.prescriptions;
create policy "staff manage prescriptions" on public.prescriptions for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage appointments" on public.appointments;
create policy "staff manage appointments" on public.appointments for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "read published stories" on public.stories;
create policy "read published stories" on public.stories for select to anon, authenticated using (published or public.is_staff());
drop policy if exists "staff manage stories" on public.stories;
create policy "staff manage stories" on public.stories for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------
-- Grants (new Supabase projects need these explicitly for the Data API)
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.clinic_settings, public.stories to anon;
grant select, insert, update, delete on public.clinic_settings, public.patients, public.cases,
  public.prescriptions, public.appointments, public.stories to authenticated;
grant select on public.staff to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Projects that still auto-expose new tables: take everything else away from the public role.
revoke all on public.patients, public.cases, public.prescriptions, public.appointments, public.staff from anon;
revoke insert, update, delete, truncate, references, trigger on public.clinic_settings, public.stories from anon;
revoke all on all sequences in schema public from anon;

revoke execute on function public.book_appointment(text, text, text, date, text, text, text) from public;
revoke execute on function public.get_booked_slots(date) from public;
revoke execute on function public.portal_lookup(text, text) from public;
grant execute on function public.book_appointment(text, text, text, date, text, text, text) to anon, authenticated;
grant execute on function public.get_booked_slots(date) to anon, authenticated;
grant execute on function public.portal_lookup(text, text) to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.slot_minutes(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage: public bucket for before/after photos; only staff can upload
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;

drop policy if exists "staff upload media" on storage.objects;
create policy "staff upload media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_staff());
drop policy if exists "staff update media" on storage.objects;
create policy "staff update media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_staff());
drop policy if exists "staff delete media" on storage.objects;
create policy "staff delete media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_staff());

-- =====================================================================
-- AFTER creating the doctor's login (Authentication → Users → Add user),
-- make that account clinic staff (change the email):
--
--   insert into public.staff (user_id, name)
--   select id, 'Dr. Md. Javed Rayhan' from auth.users where email = 'doctor@example.com';
-- =====================================================================
