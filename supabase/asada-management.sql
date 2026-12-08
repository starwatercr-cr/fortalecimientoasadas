-- Seguimiento central de Star Water: solo el servidor, con service_role, puede acceder.
create table if not exists public.asada_management_items (
  asada_id uuid not null references public.asadas(id),
  item_id text not null check (item_id ~ '^DX-[0-9]{3}$'),
  priority text check (priority in ('Crítica','Alta','Media','Baja')),
  status text not null default 'Por revisar' check (status in ('Por revisar','En revisión','Verificado','Requiere acción','No aplica')),
  finding text not null default '' check (length(finding)<=2000),
  next_action text not null default '' check (length(next_action)<=2000),
  assignee text not null default '' check (length(assignee)<=160),
  due_date date,
  evidence text not null default '' check (length(evidence)<=1000),
  version integer not null default 1 check (version>0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key(asada_id,item_id)
);
create index if not exists asada_management_due on public.asada_management_items(asada_id,due_date) where due_date is not null;
create table if not exists public.asada_management_visits (
  id uuid primary key default gen_random_uuid(),
  asada_id uuid not null references public.asadas(id),
  date date not null,
  mode text not null check (mode in ('Presencial','Remoto')),
  summary text not null check (length(summary) between 1 and 3000),
  agreements text not null default '' check (length(agreements)<=3000),
  next_date date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists asada_management_visits_scope on public.asada_management_visits(asada_id,date desc,created_at desc);
alter table public.asada_management_items enable row level security;
alter table public.asada_management_visits enable row level security;
revoke all on public.asada_management_items,public.asada_management_visits from public,anon,authenticated;
grant all on public.asada_management_items,public.asada_management_visits to service_role;
