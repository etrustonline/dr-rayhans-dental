-- The site now books with age and address; the old 7-argument version let anyone skip them.
drop function if exists public.book_appointment(text, text, text, date, text, text, text);

create index if not exists bills_case_idx on public.bills(case_id);

-- Keep the per-minute reminder job's history small (7 days).
select cron.unschedule(jobid) from cron.job where jobname = 'cleanup-cron-history';
select cron.schedule('cleanup-cron-history', '17 3 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$);
