-- Final release: abuse limits, private patient QR links, staff roles, change log,
-- test reports, self-service cancel/reschedule and follow-ups.

-- 1) Limits on public actions -------------------------------------------------------
-- Counts recent hits per action and caller IP. Limits are generous because many mobile
-- users in Bangladesh share one public IP; they only stop scripts and guessing.
create table if not exists public.rate_hits (
  id bigint generated always as identity primary key,
  bucket text not null,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists rate_hits_idx on public.rate_hits (bucket, key, at);
alter table public.rate_hits enable row level security;  -- no policies: only security-definer functions use it
revoke all on public.rate_hits from anon, authenticated;

create or replace function public.client_ip()
returns text language sql stable set search_path = public as $$
  select coalesce(
    nullif(current_setting('request.headers', true)::json ->> 'cf-connecting-ip', ''),
    nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)), ''),
    'unknown');
$$;
revoke execute on function public.client_ip() from public, anon, authenticated;

-- Raises RATE_LIMIT when over the limit, otherwise records the hit.
-- A hit is kept only if the calling transaction commits, so callers that must count failed
-- attempts (wrong code) return null instead of raising.
create or replace function public.rate_check(p_bucket text, p_key text, p_max int, p_window interval)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.rate_hits where bucket = p_bucket and key = p_key and at > now() - p_window) >= p_max then
    raise exception 'RATE_LIMIT';
  end if;
  insert into public.rate_hits (bucket, key) values (p_bucket, p_key);
end $$;
revoke execute on function public.rate_check(text, text, int, interval) from public, anon, authenticated;
grant execute on function public.rate_check(text, text, int, interval) to service_role;  -- report uploads from the patient-portal function

select cron.unschedule(jobid) from cron.job where jobname = 'cleanup-rate-hits';
select cron.schedule('cleanup-rate-hits', '27 3 * * *', $$ delete from public.rate_hits where at < now() - interval '2 days' $$);

-- 2) Staff roles ----------------------------------------------------------------------
-- doctor: everything. reception: line, appointments, patients, billing, reports;
-- can read but not write prescriptions, medicines, settings and the website content.
update public.staff set role = 'doctor' where role is null or role not in ('doctor', 'reception');
alter table public.staff drop constraint if exists staff_role_check;
alter table public.staff add constraint staff_role_check check (role in ('doctor', 'reception'));
alter table public.staff add column if not exists email text;
alter table public.staff add column if not exists active boolean not null default true;
update public.staff s set email = u.email from auth.users u where u.id = s.user_id and s.email is null;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and active);
$$;
create or replace function public.is_doctor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = (select auth.uid()) and active and role = 'doctor');
$$;
grant execute on function public.is_doctor() to authenticated;
revoke execute on function public.is_doctor() from anon;

drop policy if exists "staff sees self" on public.staff;
create policy "staff sees self" on public.staff for select to authenticated
  using (user_id = (select auth.uid()) or public.is_doctor());

-- Doctor-only writes.
drop policy if exists "staff manage prescriptions" on public.prescriptions;
create policy "staff read prescriptions" on public.prescriptions for select to authenticated using (public.is_staff());
create policy "doctor writes prescriptions" on public.prescriptions for insert to authenticated with check (public.is_doctor());
create policy "doctor updates prescriptions" on public.prescriptions for update to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "doctor deletes prescriptions" on public.prescriptions for delete to authenticated using (public.is_doctor());

drop policy if exists "staff manage medicines" on public.medicines;
create policy "staff read medicines" on public.medicines for select to authenticated using (public.is_staff());
create policy "doctor manages medicines" on public.medicines for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

drop policy if exists "staff manage settings" on public.clinic_settings;
create policy "doctor manages settings" on public.clinic_settings for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

drop policy if exists "staff manage stories" on public.stories;
create policy "doctor manages stories" on public.stories for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

-- Reception works with patients and money, but only the doctor can delete them.
drop policy if exists "staff manage patients" on public.patients;
create policy "staff read patients" on public.patients for select to authenticated using (public.is_staff());
create policy "staff add patients" on public.patients for insert to authenticated with check (public.is_staff());
create policy "staff edit patients" on public.patients for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "doctor deletes patients" on public.patients for delete to authenticated using (public.is_doctor());

drop policy if exists "staff manage payments" on public.payments;
create policy "staff read payments" on public.payments for select to authenticated using (public.is_staff());
create policy "staff add payments" on public.payments for insert to authenticated with check (public.is_staff());
create policy "doctor edits payments" on public.payments for update to authenticated using (public.is_doctor()) with check (public.is_doctor());
create policy "doctor deletes payments" on public.payments for delete to authenticated using (public.is_doctor());

drop policy if exists "staff manage bills" on public.bills;
create policy "staff read bills" on public.bills for select to authenticated using (public.is_staff());
create policy "staff add bills" on public.bills for insert to authenticated with check (public.is_staff());
create policy "staff edit bills" on public.bills for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "doctor deletes bills" on public.bills for delete to authenticated using (public.is_doctor());

-- 3) Change log -----------------------------------------------------------------------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid,
  who text,
  table_name text not null,
  row_id text,
  action text not null,
  changes jsonb
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon;
grant select on public.audit_log to authenticated;
drop policy if exists "doctor reads audit log" on public.audit_log;
create policy "doctor reads audit log" on public.audit_log for select to authenticated using (public.is_doctor());

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_changes jsonb;
  v_who text;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_array(v_old -> n.key, n.value)) into v_changes
      from jsonb_each(v_new) n
     where n.value is distinct from v_old -> n.key;
    if v_changes is null then return new; end if;
  else
    v_changes := coalesce(v_new, v_old);
  end if;
  select coalesce(nullif(s.name, ''), s.email, s.role) into v_who from public.staff s where s.user_id = auth.uid();
  insert into public.audit_log (user_id, who, table_name, row_id, action, changes)
  values (auth.uid(),
          coalesce(v_who, case when auth.uid() is null and tg_table_name = 'appointments' then 'রোগী (অনলাইন)' else 'সিস্টেম' end),
          tg_table_name, coalesce(v_new ->> 'id', v_old ->> 'id', v_new ->> 'user_id', v_old ->> 'user_id'),
          lower(tg_op), v_changes);
  return coalesce(new, old);
end $$;
revoke execute on function public.audit_row() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['patients', 'prescriptions', 'bills', 'installments', 'payments', 'appointments', 'staff', 'clinic_settings'] loop
    execute format('drop trigger if exists audit_%1$s on public.%1$I', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- 4) Private patient QR links ---------------------------------------------------------
-- Each patient gets one random, unguessable link (/p/<token>) that stays the same forever
-- unless staff replace it (lost card). Opening it also needs the last 4 digits of the mobile.
alter table public.patients add column if not exists qr_token text;
update public.patients set qr_token = replace(gen_random_uuid()::text, '-', '') where qr_token is null;
alter table public.patients alter column qr_token set default replace(gen_random_uuid()::text, '-', '');
alter table public.patients alter column qr_token set not null;
create unique index if not exists patients_qr_token_idx on public.patients (qr_token);

create or replace function public.patient_new_qr(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text := replace(gen_random_uuid()::text, '-', '');
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  update public.patients set qr_token = v where id = p_id;
  return v;
end $$;
revoke execute on function public.patient_new_qr(uuid) from public, anon;
grant execute on function public.patient_new_qr(uuid) to authenticated;

-- Used by the patient-portal function (server only). Returns the patient id, or null.
-- Either the QR token + last 4 digits, or the old patient ID + full mobile number.
-- Wrong tries are counted per link and per caller, so guessing stops after a few attempts.
create or replace function public.portal_open(p_token text, p_code text, p_digits text, p_ip text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_digits text := regexp_replace(coalesce(p_digits, ''), '\D', '', 'g');
  v_id uuid;
  v_key text := coalesce(nullif(p_token, ''), upper(coalesce(p_code, '')));
begin
  if (select count(*) from public.rate_hits where bucket = 'portal-fail' and key = v_key and at > now() - interval '1 hour') >= 6
     or (select count(*) from public.rate_hits where bucket = 'portal-fail-ip' and key = coalesce(p_ip, '') and at > now() - interval '1 hour') >= 30 then
    raise exception 'RATE_LIMIT';
  end if;
  if coalesce(p_token, '') <> '' then
    select id into v_id from public.patients
     where qr_token = p_token and length(v_digits) = 4 and right(regexp_replace(phone, '\D', '', 'g'), 4) = v_digits;
  else
    select id into v_id from public.patients
     where code = upper(trim(coalesce(p_code, ''))) and length(v_digits) >= 10
       and right(regexp_replace(phone, '\D', '', 'g'), 10) = right(v_digits, 10);
  end if;
  if v_id is null then
    insert into public.rate_hits (bucket, key) values ('portal-fail', v_key), ('portal-fail-ip', coalesce(p_ip, ''));
  end if;
  return v_id;
end $$;
revoke execute on function public.portal_open(text, text, text, text) from public, anon, authenticated;
grant execute on function public.portal_open(text, text, text, text) to service_role;

-- 5) Tests and reports ----------------------------------------------------------------
alter table public.prescriptions add column if not exists investigations text not null default '';

create table if not exists public.test_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  prescription_id uuid references public.prescriptions (id) on delete set null,
  test_name text not null default '' check (length(test_name) <= 120),
  file_path text not null,
  mime text not null,
  size_bytes int,
  source text not null check (source in ('patient', 'staff')),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  seen_at timestamptz
);
create index if not exists test_reports_patient_idx on public.test_reports (patient_id, created_at desc);
create index if not exists test_reports_rx_idx on public.test_reports (prescription_id);
alter table public.test_reports enable row level security;
revoke all on public.test_reports from anon;
grant select, insert, update, delete on public.test_reports to authenticated;
drop policy if exists "staff manage reports" on public.test_reports;
create policy "staff manage reports" on public.test_reports for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop trigger if exists audit_test_reports on public.test_reports;
create trigger audit_test_reports after insert or delete on public.test_reports for each row execute function public.audit_row();

-- Private storage for report files: never public; patients get short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "staff read reports files" on storage.objects;
create policy "staff read reports files" on storage.objects for select to authenticated using (bucket_id = 'reports' and public.is_staff());
drop policy if exists "staff upload reports files" on storage.objects;
create policy "staff upload reports files" on storage.objects for insert to authenticated with check (bucket_id = 'reports' and public.is_staff());
drop policy if exists "doctor deletes reports files" on storage.objects;
create policy "doctor deletes reports files" on storage.objects for delete to authenticated using (bucket_id = 'reports' and public.is_doctor());

-- Everything a patient sees on their QR page (server only; the function adds signed file links).
create or replace function public.portal_data(p_patient uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'patient', (select json_build_object('id', p.id, 'code', p.code, 'name', p.name, 'age', p.age, 'sex', p.sex,
                                         'phone', p.phone, 'medical_history', p.medical_history, 'qr_token', p.qr_token)
                  from public.patients p where p.id = p_patient),
    'prescriptions', coalesce((
      select json_agg(json_build_object(
        'id', r.id, 'code', r.code, 'doctor', r.doctor, 'visit_date', r.visit_date, 'cc', r.cc, 'oe', r.oe,
        'pmh', r.pmh, 'treatment_plan', r.treatment_plan, 'advice', r.advice, 'treatment_done', r.treatment_done,
        'investigations', r.investigations, 'medicines', r.medicines, 'next_visit', r.next_visit,
        'case', case when c.id is null then null else json_build_object('code', c.code, 'title', c.title) end
      ) order by r.visit_date desc, r.created_at desc)
      from public.prescriptions r left join public.cases c on c.id = r.case_id
      where r.patient_id = p_patient), '[]'::json),
    'reports', coalesce((
      select json_agg(json_build_object('id', t.id, 'test_name', t.test_name, 'file_path', t.file_path, 'mime', t.mime,
                                        'source', t.source, 'note', t.note, 'created_at', t.created_at, 'prescription_id', t.prescription_id)
                      order by t.created_at desc)
      from public.test_reports t where t.patient_id = p_patient), '[]'::json)
  );
$$;
revoke execute on function public.portal_data(uuid) from public, anon, authenticated;
grant execute on function public.portal_data(uuid) to service_role;

-- 6) Bookings: limits, slot rules in one place, self-service ---------------------------
-- Checks a date/time for a service; raises the same errors the booking page understands.
create or replace function public.slot_check(p_date date, p_time text, p_service text, p_exclude uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Dhaka';
  v_today date := v_now::date;
  v_s jsonb;
  v_slot int; v_dur int; v_t int;
  v_ok boolean := false; v_fits boolean := false;
  v_sess jsonb;
begin
  if coalesce(p_time, '') !~ '^\d{2}:\d{2}$' then raise exception 'INVALID_TIME'; end if;
  select data into v_s from public.clinic_settings where id = 1;
  v_s := coalesce(v_s, '{}'::jsonb);
  v_slot := coalesce((v_s ->> 'slotMinutes')::int, 30);
  v_dur := greatest(v_slot, coalesce((v_s -> 'serviceMinutes' ->> coalesce(p_service, ''))::int, v_slot));
  v_t := public.slot_minutes(p_time);
  if p_date < v_today or p_date >= v_today + coalesce((v_s ->> 'bookingDaysAhead')::int, 21) then raise exception 'INVALID_DATE'; end if;
  if coalesce(v_s -> 'closedWeekdays', '[5]'::jsonb) @> to_jsonb(extract(dow from p_date)::int)
     or coalesce(v_s -> 'holidays', '[]'::jsonb) @> to_jsonb(to_char(p_date, 'YYYY-MM-DD')) then raise exception 'CLOSED_DAY'; end if;
  if p_date = v_today and v_t < extract(hour from v_now)::int * 60 + extract(minute from v_now)::int then raise exception 'PAST_TIME'; end if;
  for v_sess in select * from jsonb_array_elements(coalesce(v_s -> 'sessions',
      '[{"start":"10:00","end":"13:00","enabled":true},{"start":"17:30","end":"22:00","enabled":true}]'::jsonb)) loop
    if coalesce((v_sess ->> 'enabled')::boolean, true)
       and v_t >= public.slot_minutes(v_sess ->> 'start') and v_t + v_slot <= public.slot_minutes(v_sess ->> 'end')
       and (v_t - public.slot_minutes(v_sess ->> 'start')) % v_slot = 0 then
      v_ok := true;
      v_fits := v_t + v_dur <= public.slot_minutes(v_sess ->> 'end');
    end if;
  end loop;
  if not v_ok then raise exception 'INVALID_TIME'; end if;
  if not v_fits then raise exception 'NEEDS_LONGER'; end if;
  perform pg_advisory_xact_lock(hashtext('book' || p_date));
  if exists (select 1 from public.appointments a
              where a.appt_date = p_date and a.status <> 'cancelled' and not a.walk_in and a.id is distinct from p_exclude
                and public.slot_minutes(a.appt_time) <= v_t
                and public.slot_minutes(a.appt_time) + coalesce(a.duration_min, v_slot) > v_t) then
    raise exception 'SLOT_TAKEN';
  end if;
  if exists (select 1 from public.appointments a
              where a.appt_date = p_date and a.status <> 'cancelled' and not a.walk_in and a.id is distinct from p_exclude
                and public.slot_minutes(a.appt_time) < v_t + v_dur
                and public.slot_minutes(a.appt_time) + coalesce(a.duration_min, v_slot) > v_t) then
    raise exception 'NEEDS_LONGER';
  end if;
  return v_dur;
end $$;
revoke execute on function public.slot_check(date, text, text, uuid) from public, anon, authenticated;

create or replace function public.book_appointment(
  p_name text, p_phone text, p_email text, p_date date, p_time text, p_service text, p_note text, p_age int, p_address text
) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_slot int; v_dur int; v_active int;
  v_patient public.patients;
  v_row public.appointments;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  if p_age is null or p_age < 0 or p_age > 120 then raise exception 'INVALID_AGE'; end if;
  if length(trim(coalesce(p_address, ''))) < 3 then raise exception 'INVALID_ADDRESS'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'INVALID_EMAIL'; end if;
  -- At most 6 online bookings an hour and 20 a day from one connection.
  perform public.rate_check('book-h', public.client_ip(), 6, interval '1 hour');
  perform public.rate_check('book-d', public.client_ip(), 20, interval '1 day');

  select count(*) into v_active from public.appointments
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and appt_date >= v_today and status in ('pending', 'confirmed');
  if v_active >= 3 then raise exception 'TOO_MANY_BOOKINGS'; end if;

  v_dur := public.slot_check(p_date, p_time, p_service, null);
  v_slot := coalesce((select (data ->> 'slotMinutes')::int from public.clinic_settings where id = 1), 30);

  select * into v_patient from public.patients
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits order by created_at limit 1;
  begin
    insert into public.appointments (patient_id, name, phone, email, age, address, appt_date, appt_time, service, note, duration_min)
    values (v_patient.id, left(trim(p_name), 120), '+880' || v_digits, v_email, p_age, left(trim(p_address), 300),
            p_date, p_time, nullif(p_service, ''), left(nullif(p_note, ''), 500), nullif(v_dur, v_slot))
    returning * into v_row;
  exception when unique_violation then
    raise exception 'SLOT_TAKEN';
  end;
  return json_build_object('code', v_row.code, 'date', v_row.appt_date, 'time', v_row.appt_time,
                           'patient_code', v_patient.code, 'minutes', v_dur);
end $$;
revoke execute on function public.book_appointment(text, text, text, date, text, text, text, int, text) from public;
grant execute on function public.book_appointment(text, text, text, date, text, text, text, int, text) to anon, authenticated;

-- The patient's own booking, by booking number + mobile number (null if they don't match).
create or replace function public.my_booking(p_code text, p_phone text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_a public.appointments;
begin
  perform public.rate_check('mybook', public.client_ip(), 40, interval '10 minutes');
  select * into v_a from public.appointments
   where code = upper(trim(coalesce(p_code, ''))) and right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and not walk_in and name <> 'ডাক্তারের জন্য সংরক্ষিত';
  if v_a.id is null then return null; end if;
  return json_build_object('code', v_a.code, 'name', v_a.name, 'date', v_a.appt_date, 'time', v_a.appt_time,
    'service', v_a.service, 'status', v_a.status,
    'changeable', v_a.status in ('pending', 'confirmed')
                  and (v_a.appt_date + public.slot_minutes(v_a.appt_time) * interval '1 minute') > (now() at time zone 'Asia/Dhaka'));
end $$;
revoke execute on function public.my_booking(text, text) from public;
grant execute on function public.my_booking(text, text) to anon, authenticated;

create or replace function public.cancel_booking(p_code text, p_phone text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v json := public.my_booking(p_code, p_phone);
begin
  if v is null then raise exception 'NOT_FOUND'; end if;
  if not (v ->> 'changeable')::boolean then raise exception 'NOT_CHANGEABLE'; end if;
  update public.appointments set status = 'cancelled' where code = v ->> 'code';
  return true;
end $$;
revoke execute on function public.cancel_booking(text, text) from public;
grant execute on function public.cancel_booking(text, text) to anon, authenticated;

create or replace function public.reschedule_booking(p_code text, p_phone text, p_date date, p_time text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v json := public.my_booking(p_code, p_phone);
  v_a public.appointments; v_dur int; v_slot int;
begin
  if v is null then raise exception 'NOT_FOUND'; end if;
  if not (v ->> 'changeable')::boolean then raise exception 'NOT_CHANGEABLE'; end if;
  perform public.rate_check('resched', upper(p_code), 5, interval '1 day');
  select * into v_a from public.appointments where code = v ->> 'code';
  v_dur := public.slot_check(p_date, p_time, v_a.service, v_a.id);
  v_slot := coalesce((select (data ->> 'slotMinutes')::int from public.clinic_settings where id = 1), 30);
  begin
    update public.appointments set appt_date = p_date, appt_time = p_time, duration_min = nullif(v_dur, v_slot),
           status = 'pending', queue_key = null where id = v_a.id;
  exception when unique_violation then raise exception 'SLOT_TAKEN';
  end;
  delete from public.reminder_log where appointment_id = v_a.id;  -- reminders start over for the new time
  return json_build_object('code', v_a.code, 'date', p_date, 'time', p_time);
end $$;
revoke execute on function public.reschedule_booking(text, text, date, text) from public;
grant execute on function public.reschedule_booking(text, text, date, text) to anon, authenticated;

-- "Find my serial" by mobile number: limited, and no booking numbers (they unlock changes).
create or replace function public.my_serial(p_phone text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_out json;
begin
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  perform public.rate_check('serial', public.client_ip(), 60, interval '10 minutes');
  select coalesce(json_agg(x order by x.date, x.time), '[]'::json) into v_out from (
    select dd.day as date, r.appt_time as time, r.serial,
           case r.status when 'serving' then 'serving' else 'waiting' end as state,
           (select count(*) from public.queue_rows(dd.day) o
             where (o.sort_key, o.created_at) < (r.sort_key, r.created_at)
               and o.status in ('pending', 'confirmed', 'serving')) as ahead
      from (select distinct appt_date as day from public.appointments
             where appt_date >= v_today and right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits) dd
      cross join lateral public.queue_rows(dd.day) r
     where right(regexp_replace(r.phone, '\D', '', 'g'), 10) = v_digits
       and r.status in ('pending', 'confirmed', 'serving')
  ) x;
  return v_out;
end $$;
revoke execute on function public.my_serial(text) from public;
grant execute on function public.my_serial(text) to anon, authenticated;

-- Reminders can be turned on only with the booking number (shown to the person who booked).
create or replace function public.save_push_subscription(p_code text, p_phone text, p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_appt public.appointments;
begin
  if coalesce(p_endpoint, '') !~ '^https://' or length(p_endpoint) > 1000
     or length(coalesce(p_p256dh, '')) not between 20 and 200 or length(coalesce(p_auth, '')) not between 8 and 100 then
    raise exception 'BAD_SUBSCRIPTION';
  end if;
  perform public.rate_check('push', public.client_ip(), 30, interval '1 hour');
  select * into v_appt from public.appointments
   where code = upper(trim(p_code)) and right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and status in ('pending', 'confirmed') and appt_date >= (now() at time zone 'Asia/Dhaka')::date;
  if v_appt.id is null then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from public.push_subscriptions where appointment_id = v_appt.id) >= 5 then return false; end if;
  insert into public.push_subscriptions (appointment_id, endpoint, p256dh, auth)
  values (v_appt.id, p_endpoint, p_p256dh, p_auth)
  on conflict (appointment_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
  return true;
end $$;
revoke execute on function public.save_push_subscription(text, text, text, text, text) from public;
grant execute on function public.save_push_subscription(text, text, text, text, text) to anon, authenticated;

-- Old patient-portal lookup (ID + full mobile): same data, now with a limit on wrong tries.
create or replace function public.portal_lookup(p_code text, p_phone text)
returns json language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  v_id := public.portal_open(null, p_code, p_phone, public.client_ip());
  if v_id is null then return null; end if;
  return public.portal_data(v_id);
end $$;
revoke execute on function public.portal_lookup(text, text) from public;
grant execute on function public.portal_lookup(text, text) to anon, authenticated;

-- 7) Follow-ups -----------------------------------------------------------------------
create table if not exists public.followup_calls (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  prescription_id uuid references public.prescriptions (id) on delete set null,
  outcome text not null check (outcome in ('booked', 'will_come', 'no_answer', 'not_coming', 'other')),
  note text not null default '',
  at timestamptz not null default now(),
  by_user uuid default auth.uid()
);
create index if not exists followup_calls_patient_idx on public.followup_calls (patient_id, at desc);
alter table public.followup_calls enable row level security;
revoke all on public.followup_calls from anon;
grant select, insert, delete on public.followup_calls to authenticated;
drop policy if exists "staff manage follow-ups" on public.followup_calls;
create policy "staff manage follow-ups" on public.followup_calls for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Patients whose next visit (from their latest prescription) is due within p_days or already
-- missed in the last 60 days, and who have no booking from 3 days before that date onward.
create or replace function public.followups(p_days int default 3)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  return coalesce((
    select json_agg(x order by x.next_visit) from (
      select p.id as patient_id, p.code, p.name, p.phone, r.id as prescription_id, r.code as rx_code, r.next_visit,
             (v_today - r.next_visit) as days_late,
             (select json_build_object('outcome', f.outcome, 'note', f.note, 'at', f.at) from public.followup_calls f
               where f.patient_id = p.id and f.at > r.created_at order by f.at desc limit 1) as last_call
        from public.patients p
        join lateral (select * from public.prescriptions x where x.patient_id = p.id
                       order by x.visit_date desc, x.created_at desc limit 1) r on true
       where r.next_visit is not null
         and r.next_visit between v_today - 60 and v_today + p_days
         and not exists (select 1 from public.appointments a
                          where a.status <> 'cancelled' and a.appt_date >= r.next_visit - 3
                            and (a.patient_id = p.id or right(regexp_replace(a.phone, '\D', '', 'g'), 10) = right(regexp_replace(p.phone, '\D', '', 'g'), 10)))
    ) x), '[]'::json);
end $$;
revoke execute on function public.followups(int) from public, anon;
grant execute on function public.followups(int) to authenticated;

-- 8) Google review link and other settings live in clinic_settings.data (googleReviewUrl).
