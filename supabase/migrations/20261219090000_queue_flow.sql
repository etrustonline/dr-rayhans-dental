-- Running the day's queue: Next button, walk-ins, "doctor needs more time", TV screen,
-- estimated times, and longer treatments that hold more than one slot.

-- 1) Appointment columns ------------------------------------------------------
alter table public.appointments
  add column if not exists called_at timestamptz,          -- when staff called the patient in
  add column if not exists done_at timestamptz,            -- when the visit ended
  add column if not exists walk_in boolean not null default false,  -- came without booking (serial W1, W2…)
  add column if not exists queue_key numeric,              -- calling order when staff move someone; null = slot time
  add column if not exists duration_min int check (duration_min between 5 and 240);  -- longer treatments

-- Walk-ins do not hold a booking slot.
drop index if exists public.appointments_one_per_slot;
create unique index appointments_one_per_slot on public.appointments (appt_date, appt_time)
  where status <> 'cancelled' and not walk_in;

-- 2) One row per clinic day ---------------------------------------------------
create table if not exists public.queue_days (
  day date primary key,
  busy_until timestamptz,   -- staff pressed "needs more time": nobody is expected in before this
  announce_at timestamptz,  -- "call again": the TV screen chimes once more
  updated_at timestamptz not null default now()
);
alter table public.queue_days enable row level security;
revoke all on public.queue_days from anon;
grant select, insert, update on public.queue_days to authenticated;
drop policy if exists "staff manage queue days" on public.queue_days;
create policy "staff manage queue days" on public.queue_days for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Reminder log: several kinds of notice per booking (time, people ahead, delay, called in).
alter table public.reminder_log add column if not exists kind text not null default 'time';
do $$
declare c text;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.reminder_log'::regclass and contype = 'u' loop
    execute format('alter table public.reminder_log drop constraint %I', c);
  end loop;
end $$;
alter table public.reminder_log add constraint reminder_log_once unique (appointment_id, kind, minutes_before, channel);

-- 3) Today's rows in calling order (internal) ------------------------------------
-- Same rules as supabase/functions/_shared/queue.js: order by queue_key or slot time, then booking time;
-- serials 1, 2, 3… for bookings by slot time, W1, W2… for walk-ins.
create or replace function public.queue_rows(p_day date)
returns table (id uuid, code text, name text, phone text, appt_time text, status text, walk_in boolean,
               sort_key numeric, created_at timestamptz, called_at timestamptz, done_at timestamptz,
               duration_min int, serial text)
language sql stable security definer set search_path = public as $$
  with base as (
    select a.*, coalesce(a.queue_key, public.slot_minutes(a.appt_time)::numeric) as k
      from public.appointments a
     where a.appt_date = p_day and a.status <> 'cancelled' and a.name <> 'ডাক্তারের জন্য সংরক্ষিত'
  ), numbered as (
    select b.*, row_number() over (partition by b.walk_in
             order by case when b.walk_in then b.created_at end, public.slot_minutes(b.appt_time), b.created_at) as n
      from base b
  )
  select n.id, n.code, n.name, n.phone, n.appt_time, n.status, n.walk_in, n.k, n.created_at, n.called_at, n.done_at,
         n.duration_min, case when n.walk_in then 'W' || n.n else n.n::text end
    from numbered n
   order by n.k, n.created_at;
$$;
revoke execute on function public.queue_rows(date) from public, anon, authenticated;

-- 4) Public board for the queue page, TV screen and site strip -------------------
-- Name, last 3 digits of the mobile, times and state only. Never age, address or the full number.
create or replace function public.queue_board()
returns json language sql stable security definer set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Dhaka')::date as day)
  select json_build_object(
    'day', d.day,
    'now', now(),
    'slot', coalesce((select (data ->> 'slotMinutes')::int from public.clinic_settings where id = 1), 30),
    'busy_until', (select q.busy_until from public.queue_days q where q.day = d.day),
    'announce_at', (select q.announce_at from public.queue_days q where q.day = d.day),
    'items', coalesce((
      select json_agg(json_build_object(
        'serial', r.serial, 'name', r.name,
        'phone_end', case when r.phone ~ '\d{3}$' then right(r.phone, 3) else '' end,
        'time', r.appt_time, 'walk_in', r.walk_in,
        'state', case r.status when 'serving' then 'serving' when 'completed' then 'done' when 'no-show' then 'absent' else 'waiting' end,
        'called_at', r.called_at, 'done_at', r.done_at, 'dur', r.duration_min
      ) order by r.sort_key, r.created_at)
      from public.queue_rows(d.day) r), '[]'::json)
  ) from d;
$$;
revoke execute on function public.queue_board() from public;
grant execute on function public.queue_board() to anon, authenticated;

-- A patient's own bookings by mobile number (today's with the same serial labels as the board).
create or replace function public.my_serial(p_phone text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_out json;
begin
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  select coalesce(json_agg(x order by x.date, x.time), '[]'::json) into v_out from (
    select r.code, dd.day as date, r.appt_time as time, r.serial,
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

-- 5) Staff actions ---------------------------------------------------------------
create or replace function public.queue_touch(p_day date)
returns void language sql security definer set search_path = public as $$
  insert into public.queue_days (day) values (p_day) on conflict (day) do update set updated_at = now();
$$;
revoke execute on function public.queue_touch(date) from public, anon, authenticated;

-- Call one patient in; whoever was inside is finished.
create or replace function public.call_patient(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_date date;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  select appt_date into v_date from public.appointments where id = p_id;
  if v_date is null then raise exception 'NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtext('queue' || v_date));
  update public.appointments set status = 'completed', done_at = now()
   where appt_date = v_date and status = 'serving' and id <> p_id;
  update public.appointments set status = 'serving', called_at = now(), done_at = null where id = p_id;
  perform public.queue_touch(v_date);
  update public.queue_days set busy_until = null, announce_at = now() where day = v_date;
end $$;
revoke execute on function public.call_patient(uuid) from public, anon;
grant execute on function public.call_patient(uuid) to authenticated;

-- "Next patient": finish (or mark absent) whoever is inside and call the next one in line.
create or replace function public.queue_next(p_absent boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Dhaka')::date;
  v_next record;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  perform pg_advisory_xact_lock(hashtext('queue' || v_day));
  update public.appointments
     set status = case when p_absent then 'no-show' else 'completed' end, done_at = now()
   where appt_date = v_day and status = 'serving';
  select r.id, r.serial, r.name into v_next from public.queue_rows(v_day) r
   where r.status in ('pending', 'confirmed') order by r.sort_key, r.created_at limit 1;
  perform public.queue_touch(v_day);
  update public.queue_days set busy_until = null where day = v_day;
  if v_next.id is null then return null; end if;
  update public.appointments set status = 'serving', called_at = now(), done_at = null where id = v_next.id;
  update public.queue_days set announce_at = now() where day = v_day;
  return json_build_object('id', v_next.id, 'serial', v_next.serial, 'name', v_next.name);
end $$;
revoke execute on function public.queue_next(boolean) from public, anon;
grant execute on function public.queue_next(boolean) to authenticated;

-- "Call again": the TV chimes and flashes the current serial once more.
create or replace function public.queue_recall()
returns void language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  perform public.queue_touch(v_day);
  update public.queue_days set announce_at = now() where day = v_day;
end $$;
revoke execute on function public.queue_recall() from public, anon;
grant execute on function public.queue_recall() to authenticated;

-- "Needs more time": nobody else is expected in for p_minutes (0 clears it).
create or replace function public.queue_more_time(p_minutes int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Dhaka')::date; v_until timestamptz;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  if p_minutes < 0 or p_minutes > 300 then raise exception 'INVALID_MINUTES'; end if;
  v_until := case when p_minutes = 0 then null else now() + make_interval(mins => p_minutes) end;
  perform public.queue_touch(v_day);
  update public.queue_days set busy_until = v_until where day = v_day;
  return v_until;
end $$;
revoke execute on function public.queue_more_time(int) from public, anon;
grant execute on function public.queue_more_time(int) to authenticated;

-- Move a waiting patient one place up (-1) or down (+1) in today's line.
create or replace function public.queue_move(p_id uuid, p_dir int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Dhaka')::date;
  v_ids uuid[]; v_keys numeric[]; v_i int; v_j int; v_tmp uuid;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  perform pg_advisory_xact_lock(hashtext('queue' || v_day));
  select array_agg(r.id order by r.sort_key, r.created_at), array_agg(r.sort_key order by r.sort_key, r.created_at)
    into v_ids, v_keys
    from public.queue_rows(v_day) r where r.status in ('pending', 'confirmed');
  v_i := array_position(v_ids, p_id);
  if v_i is null then raise exception 'NOT_FOUND'; end if;
  v_j := v_i + sign(p_dir)::int;
  if v_j < 1 or v_j > array_length(v_ids, 1) then return; end if;
  v_tmp := v_ids[v_i]; v_ids[v_i] := v_ids[v_j]; v_ids[v_j] := v_tmp;
  -- Keep the same set of times, now strictly increasing in the new order.
  for v_i in 1 .. array_length(v_ids, 1) loop
    update public.appointments set queue_key = v_keys[v_i] + v_i * 0.001 where id = v_ids[v_i];
  end loop;
end $$;
revoke execute on function public.queue_move(uuid, int) from public, anon;
grant execute on function public.queue_move(uuid, int) to authenticated;

-- A patient who came without booking joins the line at the current time.
create or replace function public.queue_add_walkin(p_name text, p_phone text, p_note text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Dhaka';
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_row public.appointments; v_serial text;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_digits <> '' and v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  insert into public.appointments (patient_id, name, phone, appt_date, appt_time, status, note, walk_in, queue_key)
  values ((select p.id from public.patients p where v_digits <> '' and right(regexp_replace(p.phone, '\D', '', 'g'), 10) = v_digits order by p.created_at limit 1),
          left(trim(p_name), 120), case when v_digits = '' then '—' else '+880' || v_digits end,
          v_now::date, to_char(v_now, 'HH24:MI'), 'confirmed', coalesce(nullif(trim(p_note), ''), 'সরাসরি এসেছেন'), true,
          extract(hour from v_now) * 60 + extract(minute from v_now) + 0.5)
  returning * into v_row;
  select r.serial into v_serial from public.queue_rows(v_row.appt_date) r where r.id = v_row.id;
  return json_build_object('id', v_row.id, 'code', v_row.code, 'serial', v_serial);
end $$;
revoke execute on function public.queue_add_walkin(text, text, text) from public, anon;
grant execute on function public.queue_add_walkin(text, text, text) to authenticated;

-- 6) Longer treatments hold more than one slot -----------------------------------
-- clinic_settings.data.serviceMinutes, e.g. {"rct": 60, "surgery": 90}. A booking for such a
-- service needs the following slots free too, and they show as booked on the booking page.
update public.clinic_settings set data = data || '{"serviceMinutes": {"rct": 60, "implant": 60, "surgery": 60}}'::jsonb
 where id = 1 and not (data ? 'serviceMinutes');
create or replace function public.get_booked_slots(p_date date)
returns table (appt_time text)
language sql stable security definer set search_path = public as $$
  with s as (select coalesce((select (data ->> 'slotMinutes')::int from public.clinic_settings where id = 1), 30) as slot)
  select distinct to_char(time '00:00' + make_interval(mins => public.slot_minutes(a.appt_time) + g * s.slot), 'HH24:MI')
    from public.appointments a, s,
         generate_series(0, greatest(ceil(coalesce(a.duration_min, s.slot)::numeric / s.slot)::int - 1, 0)) g
   where a.appt_date = p_date and a.status <> 'cancelled' and not a.walk_in;
$$;
revoke execute on function public.get_booked_slots(date) from public;
grant execute on function public.get_booked_slots(date) to anon, authenticated;

create or replace function public.book_appointment(
  p_name text, p_phone text, p_email text, p_date date, p_time text, p_service text, p_note text, p_age int, p_address text
) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_now timestamp := now() at time zone 'Asia/Dhaka';
  v_today date := v_now::date;
  v_s jsonb;
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_slot int;
  v_dur int;
  v_t int;
  v_ok boolean := false;
  v_fits boolean := false;
  v_sess jsonb;
  v_active int;
  v_patient public.patients;
  v_row public.appointments;
begin
  if length(trim(coalesce(p_name, ''))) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  if p_age is null or p_age < 0 or p_age > 120 then raise exception 'INVALID_AGE'; end if;
  if length(trim(coalesce(p_address, ''))) < 3 then raise exception 'INVALID_ADDRESS'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'INVALID_EMAIL'; end if;
  if coalesce(p_time, '') !~ '^\d{2}:\d{2}$' then raise exception 'INVALID_TIME'; end if;

  select data into v_s from public.clinic_settings where id = 1;
  v_s := coalesce(v_s, '{}'::jsonb);
  v_slot := coalesce((v_s ->> 'slotMinutes')::int, 30);
  v_dur := greatest(v_slot, coalesce((v_s -> 'serviceMinutes' ->> coalesce(p_service, ''))::int, v_slot));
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
      v_fits := v_t + v_dur <= public.slot_minutes(v_sess ->> 'end');
    end if;
  end loop;
  if not v_ok then raise exception 'INVALID_TIME'; end if;
  if not v_fits then raise exception 'NEEDS_LONGER'; end if;

  select count(*) into v_active from public.appointments
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and appt_date >= v_today and status in ('pending', 'confirmed');
  if v_active >= 3 then raise exception 'TOO_MANY_BOOKINGS'; end if;

  -- One booking at a time per day, so two people cannot take overlapping long slots.
  perform pg_advisory_xact_lock(hashtext('book' || p_date));
  if exists (select 1 from public.appointments a
              where a.appt_date = p_date and a.status <> 'cancelled' and not a.walk_in
                and public.slot_minutes(a.appt_time) <= v_t
                and public.slot_minutes(a.appt_time) + coalesce(a.duration_min, v_slot) > v_t) then
    raise exception 'SLOT_TAKEN';
  end if;
  if exists (select 1 from public.appointments a
              where a.appt_date = p_date and a.status <> 'cancelled' and not a.walk_in
                and public.slot_minutes(a.appt_time) < v_t + v_dur
                and public.slot_minutes(a.appt_time) + coalesce(a.duration_min, v_slot) > v_t) then
    raise exception 'NEEDS_LONGER';
  end if;

  select * into v_patient from public.patients
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
   order by created_at limit 1;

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

-- The old today_queue() stays until the new website is live; drop it afterwards.
