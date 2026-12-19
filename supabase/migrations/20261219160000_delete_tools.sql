-- Delete tools for the doctor, so test entries can be removed while the clinic tries the system.
-- Every function checks is_doctor(); reception staff cannot delete anything here.
-- Functions that remove test reports return the storage paths of their files; the website then
-- removes those files from the private "reports" bucket (direct deletes from storage.objects are blocked).

-- No longer used: the website reads queue_board / queue_day instead.
drop function if exists public.today_queue();

create or replace function public.delete_prescription(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  delete from public.prescriptions where id = p_id;
  return found;
end $$;

create or replace function public.delete_appointment(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  delete from public.appointments where id = p_id;
  return found;
end $$;

-- A bill with its installments and every payment made against it.
create or replace function public.delete_bill(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  delete from public.payments where bill_id = p_id;
  delete from public.bills where id = p_id;
  return found;
end $$;

-- A patient with everything about them: prescriptions, cases, bills, payments, reports,
-- follow-up notes and their appointments.
create or replace function public.delete_patient(p_id uuid)
returns text[] language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  if not exists (select 1 from public.patients where id = p_id) then raise exception 'NOT_FOUND'; end if;
  select coalesce(array_agg(file_path), '{}') into v_paths from public.test_reports where patient_id = p_id;
  delete from public.appointments where patient_id = p_id;
  delete from public.payments where patient_id = p_id or bill_id in (select id from public.bills where patient_id = p_id);
  delete from public.bills where patient_id = p_id;
  delete from public.patients where id = p_id;
  return v_paths;
end $$;

-- Start fresh: removes every patient, appointment, prescription, bill, payment, report, follow-up,
-- queue day, reminder record and the change log, and restarts the ID numbers (P-1001, RX-3001 …).
-- Kept: staff logins, clinic settings, the medicine list and stories.
create or replace function public.wipe_test_data(p_confirm text)
returns text[] language plpgsql security definer set search_path = public, storage as $$
declare v_paths text[]; v_who text;
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  if coalesce(p_confirm, '') <> 'DELETE' then raise exception 'CONFIRM'; end if;
  select coalesce(array_agg(name), '{}') into v_paths from storage.objects where bucket_id = 'reports';
  truncate public.payments, public.installments, public.bills, public.followup_calls, public.test_reports,
           public.prescriptions, public.cases, public.push_subscriptions, public.reminder_log,
           public.appointments, public.patients, public.queue_days, public.rate_hits, public.audit_log;
  alter sequence public.patient_code_seq restart;
  alter sequence public.case_code_seq restart;
  alter sequence public.rx_code_seq restart;
  alter sequence public.appt_code_seq restart;
  alter sequence public.bill_code_seq restart;
  alter sequence public.payment_code_seq restart;
  alter sequence public.audit_log_id_seq restart;
  select coalesce(nullif(name, ''), email, role) into v_who from public.staff where user_id = auth.uid();
  insert into public.audit_log (user_id, who, table_name, row_id, action, changes)
  values (auth.uid(), coalesce(v_who, 'ডাক্তার'), 'all', null, 'wipe', jsonb_build_object('files', coalesce(array_length(v_paths, 1), 0)));
  return v_paths;
end $$;

do $$
declare f text;
begin
  foreach f in array array['delete_prescription(uuid)', 'delete_appointment(uuid)', 'delete_bill(uuid)', 'delete_patient(uuid)', 'wipe_test_data(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
