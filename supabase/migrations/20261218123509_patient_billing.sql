-- Patient billing: bills (fee, discount), installments (by visit or by date) and payments. Staff only.
create sequence if not exists public.bill_code_seq start 5001;
create sequence if not exists public.payment_code_seq start 7001;

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('BL-' || nextval('public.bill_code_seq')),
  patient_id uuid not null references public.patients(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  title text not null check (length(trim(title)) between 1 and 200),
  amount numeric(12,2) not null check (amount >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  note text default '',
  status text not null default 'open' check (status in ('open', 'cancelled')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists bills_patient_idx on public.bills(patient_id);

create table if not exists public.installments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  seq int not null check (seq between 1 and 60),
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  due_label text default '',
  unique (bill_id, seq)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('MR-' || nextval('public.payment_code_seq')),
  patient_id uuid not null references public.patients(id) on delete cascade,
  bill_id uuid references public.bills(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  method text not null default 'cash' check (method in ('cash', 'bkash', 'nagad', 'rocket', 'card', 'bank', 'other')),
  paid_at date not null default ((now() at time zone 'Asia/Dhaka')::date),
  note text default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
create index if not exists payments_patient_idx on public.payments(patient_id);
create index if not exists payments_bill_idx on public.payments(bill_id);

alter table public.bills enable row level security;
alter table public.installments enable row level security;
alter table public.payments enable row level security;
revoke all on public.bills, public.installments, public.payments from anon;
grant select, insert, update, delete on public.bills, public.installments, public.payments to authenticated;
grant usage on sequence public.bill_code_seq, public.payment_code_seq to authenticated;

drop policy if exists "staff manage bills" on public.bills;
create policy "staff manage bills" on public.bills for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage installments" on public.installments;
create policy "staff manage installments" on public.installments for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage payments" on public.payments;
create policy "staff manage payments" on public.payments for all to authenticated using (public.is_staff()) with check (public.is_staff());
