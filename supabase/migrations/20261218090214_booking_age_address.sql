-- Booking without patient login: name, mobile, age and address required; email optional.
alter table public.appointments add column if not exists age int check (age between 0 and 120);
alter table public.appointments add column if not exists address text;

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
  v_t int;
  v_ok boolean := false;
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

  select count(*) into v_active from public.appointments
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
     and appt_date >= v_today and status in ('pending', 'confirmed');
  if v_active >= 3 then raise exception 'TOO_MANY_BOOKINGS'; end if;

  select * into v_patient from public.patients
   where right(regexp_replace(phone, '\D', '', 'g'), 10) = v_digits
   order by created_at limit 1;

  begin
    insert into public.appointments (patient_id, name, phone, email, age, address, appt_date, appt_time, service, note)
    values (v_patient.id, left(trim(p_name), 120), '+880' || v_digits, v_email, p_age, left(trim(p_address), 300),
            p_date, p_time, nullif(p_service, ''), left(nullif(p_note, ''), 500))
    returning * into v_row;
  exception when unique_violation then
    raise exception 'SLOT_TAKEN';
  end;

  return json_build_object('code', v_row.code, 'date', v_row.appt_date, 'time', v_row.appt_time, 'patient_code', v_patient.code);
end $$;

revoke execute on function public.book_appointment(text, text, text, date, text, text, text, int, text) from public;
grant execute on function public.book_appointment(text, text, text, date, text, text, text, int, text) to anon, authenticated;
