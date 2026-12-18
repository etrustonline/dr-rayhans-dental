-- 1) Phone reminders (web push) --------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  unique (appointment_id, endpoint)
);
alter table public.push_subscriptions enable row level security; -- no policies: only the server (service role) reads it
revoke all on public.push_subscriptions from anon, authenticated;

create table if not exists public.reminder_log (
  id bigint generated always as identity primary key,
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  minutes_before int not null,
  channel text not null check (channel in ('push', 'email')),
  ok boolean,
  detail text,
  sent_at timestamptz not null default now(),
  unique (appointment_id, minutes_before, channel)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;
drop policy if exists "staff read reminder log" on public.reminder_log;
create policy "staff read reminder log" on public.reminder_log for select to authenticated using (public.is_staff());
grant select on public.reminder_log to authenticated;

-- Patient's browser saves its push subscription for one booking (booking code + same mobile number).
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

-- Keys for the reminder function, read from Vault (VAPID pair + cron secret). Server only.
create or replace function public.reminder_config()
returns json language sql security definer set search_path = public as $$
  select json_object_agg(name, decrypted_secret) from vault.decrypted_secrets
   where name in ('reminder_vapid_public', 'reminder_vapid_private', 'reminder_cron_secret');
$$;
revoke execute on function public.reminder_config() from public, anon, authenticated;
grant execute on function public.reminder_config() to service_role;

-- 2) Daily public queue -----------------------------------------------------
-- New status 'serving' = the patient now in the chamber.
alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('pending', 'confirmed', 'serving', 'completed', 'no-show', 'cancelled'));

-- Today's list (Dhaka date): serial, name, last 3 digits of the mobile, time and state only.
create or replace function public.today_queue()
returns json language sql stable security definer set search_path = public as $$
  with q as (
    select a.code, a.name, a.phone, a.appt_time, a.status,
           row_number() over (order by a.appt_time, a.created_at) as serial
      from public.appointments a
     where a.appt_date = (now() at time zone 'Asia/Dhaka')::date
       and a.status <> 'cancelled'
       and a.name <> 'ডাক্তারের জন্য সংরক্ষিত'
  )
  select coalesce(json_agg(json_build_object(
           'serial', serial, 'name', name,
           'phone_end', case when phone ~ '\d{3}$' then right(phone, 3) else '' end,
           'time', appt_time,
           'state', case status when 'serving' then 'serving' when 'completed' then 'done' when 'no-show' then 'absent' else 'waiting' end
         ) order by serial), '[]'::json)
    from q;
$$;
revoke execute on function public.today_queue() from public;
grant execute on function public.today_queue() to anon, authenticated;

-- A patient's own upcoming bookings by mobile number, with serial and people ahead on that day.
create or replace function public.my_serial(p_phone text)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  v_today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if v_digits !~ '^1[3-9]\d{8}$' then raise exception 'INVALID_PHONE'; end if;
  return (
    with day as (
      select a.*, row_number() over (partition by a.appt_date order by a.appt_time, a.created_at) as serial
        from public.appointments a
       where a.appt_date >= v_today and a.status <> 'cancelled' and a.name <> 'ডাক্তারের জন্য সংরক্ষিত'
    )
    select coalesce(json_agg(json_build_object(
             'code', m.code, 'date', m.appt_date, 'time', m.appt_time, 'serial', m.serial,
             'state', case m.status when 'serving' then 'serving' when 'completed' then 'done' when 'no-show' then 'absent' else 'waiting' end,
             'ahead', (select count(*) from day o where o.appt_date = m.appt_date and o.serial < m.serial and o.status in ('pending', 'confirmed', 'serving'))
           ) order by m.appt_date, m.appt_time), '[]'::json)
      from day m
     where right(regexp_replace(m.phone, '\D', '', 'g'), 10) = v_digits
       and m.status in ('pending', 'confirmed', 'serving')
  );
end $$;
revoke execute on function public.my_serial(text) from public;
grant execute on function public.my_serial(text) to anon, authenticated;

-- Staff: call a patient in; whoever was in the chamber that day becomes 'completed'.
create or replace function public.call_patient(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_date date;
begin
  if not public.is_staff() then raise exception 'NOT_STAFF'; end if;
  select appt_date into v_date from public.appointments where id = p_id;
  if v_date is null then raise exception 'NOT_FOUND'; end if;
  update public.appointments set status = 'completed' where appt_date = v_date and status = 'serving' and id <> p_id;
  update public.appointments set status = 'serving' where id = p_id;
end $$;
revoke execute on function public.call_patient(uuid) from public, anon;
grant execute on function public.call_patient(uuid) to authenticated;
