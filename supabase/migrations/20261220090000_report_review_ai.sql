-- Test reports: the doctor's "দেখেছি ✓" tick and an AI draft that only staff see.
alter table public.test_reports
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid,
  add column if not exists doctor_note text not null default '' check (length(doctor_note) <= 2000),
  add column if not exists doctor_marks jsonb not null default '{}'::jsonb,
  add column if not exists ai_kind text check (ai_kind in ('lab', 'xray', 'other', 'unreadable')),
  add column if not exists ai_summary text,
  add column if not exists ai_findings jsonb,
  add column if not exists ai_quality text,
  add column if not exists ai_at timestamptz,
  add column if not exists ai_error text;
create index if not exists test_reports_unreviewed_idx on public.test_reports (created_at desc) where reviewed_at is null;

-- Staff may edit a report's name and note, but the tick and the doctor's note are the doctor's,
-- and the AI fields are written only by the report-ai function (no logged-in user).
create or replace function public.test_reports_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if (new.reviewed_at, new.reviewed_by, new.doctor_note, new.doctor_marks) is distinct from (old.reviewed_at, old.reviewed_by, old.doctor_note, old.doctor_marks)
     and not public.is_doctor() then
    raise exception 'NOT_DOCTOR';
  end if;
  if (new.ai_kind, new.ai_summary, new.ai_findings, new.ai_quality, new.ai_at, new.ai_error)
     is distinct from (old.ai_kind, old.ai_summary, old.ai_findings, old.ai_quality, old.ai_at, old.ai_error) then
    raise exception 'AI_ONLY';
  end if;
  return new;
end $$;
revoke execute on function public.test_reports_guard() from public, anon, authenticated;
drop trigger if exists test_reports_guard on public.test_reports;
create trigger test_reports_guard before update on public.test_reports for each row execute function public.test_reports_guard();

-- The doctor ticks (or unticks) a report as seen, with an optional note and one-tap results
-- per test value, e.g. {"RBS": "high", "Hb": "normal", "HBsAg": "neg", "OPG X-ray": "problem"}.
create or replace function public.report_review(p_id uuid, p_done boolean, p_note text default null, p_marks jsonb default null)
returns json language plpgsql security definer set search_path = public as $$
declare v public.test_reports;
begin
  if not public.is_doctor() then raise exception 'NOT_DOCTOR'; end if;
  if p_marks is not null and (jsonb_typeof(p_marks) <> 'object' or length(p_marks::text) > 4000) then raise exception 'BAD_MARKS'; end if;
  update public.test_reports
     set reviewed_at = case when p_done then now() end,
         reviewed_by = case when p_done then auth.uid() end,
         doctor_note = coalesce(left(p_note, 2000), doctor_note),
         doctor_marks = coalesce(p_marks, doctor_marks),
         seen_at = coalesce(seen_at, now())
   where id = p_id returning * into v;
  if v.id is null then raise exception 'NOT_FOUND'; end if;
  return json_build_object('id', v.id, 'reviewed_at', v.reviewed_at, 'doctor_note', v.doctor_note, 'doctor_marks', v.doctor_marks);
end $$;
revoke execute on function public.report_review(uuid, boolean, text, jsonb) from public, anon;
grant execute on function public.report_review(uuid, boolean, text, jsonb) to authenticated;

-- Changes to the tick show in the change log too.
drop trigger if exists audit_test_reports on public.test_reports;
create trigger audit_test_reports after insert or delete or update of reviewed_at, doctor_note, doctor_marks, test_name on public.test_reports
  for each row execute function public.audit_row();

-- The patient's page shows "ডাক্তার দেখেছেন ✓" (never the AI draft or the doctor's note).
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
        'investigations', r.investigations, 'medicines', r.medicines, 'next_visit', r.next_visit, 'print_en', r.print_en,
        'case', case when c.id is null then null else json_build_object('code', c.code, 'title', c.title) end
      ) order by r.visit_date desc, r.created_at desc)
      from public.prescriptions r left join public.cases c on c.id = r.case_id
      where r.patient_id = p_patient), '[]'::json),
    'reports', coalesce((
      select json_agg(json_build_object('id', t.id, 'test_name', t.test_name, 'file_path', t.file_path, 'mime', t.mime,
                                        'source', t.source, 'note', t.note, 'created_at', t.created_at, 'prescription_id', t.prescription_id,
                                        'reviewed', t.reviewed_at is not null)
                      order by t.created_at desc)
      from public.test_reports t where t.patient_id = p_patient), '[]'::json)
  );
$$;
revoke execute on function public.portal_data(uuid) from public, anon, authenticated;
grant execute on function public.portal_data(uuid) to service_role;
