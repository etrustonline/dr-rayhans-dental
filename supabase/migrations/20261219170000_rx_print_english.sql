-- Prescriptions print in Bangla. The English lines under "পরামর্শ" and "যা করা হয়েছে" are kept
-- in the record but printed only when the doctor ticks "ইংরেজিও ছাপুন" for that prescription.
alter table public.prescriptions add column if not exists print_en boolean not null default false;

-- The patient's own page shows the same sheet, so it needs the choice too.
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
                                        'source', t.source, 'note', t.note, 'created_at', t.created_at, 'prescription_id', t.prescription_id)
                      order by t.created_at desc)
      from public.test_reports t where t.patient_id = p_patient), '[]'::json)
  );
$$;
revoke execute on function public.portal_data(uuid) from public, anon, authenticated;
grant execute on function public.portal_data(uuid) to service_role;
