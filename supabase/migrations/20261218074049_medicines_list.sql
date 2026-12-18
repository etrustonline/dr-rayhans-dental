-- Medicine list the doctor manages (search, favourites, default doses). Staff only.
create table if not exists public.medicines (
  id uuid primary key default gen_random_uuid(),
  form text not null default '',
  brand text not null default '',
  generic text not null default '',
  strength text not null default '',
  company text not null default '',
  favorite boolean not null default false,
  hidden boolean not null default false,
  dose text not null default '',
  timing text not null default '',
  duration text not null default '',
  source text not null default 'custom' check (source in ('base', 'medex', 'custom')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists medicines_brand_idx on public.medicines (lower(brand));
create index if not exists medicines_generic_idx on public.medicines (lower(generic));
alter table public.medicines enable row level security;
revoke all on public.medicines from anon;
grant select, insert, update, delete on public.medicines to authenticated;
create policy "staff manage medicines" on public.medicines for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
