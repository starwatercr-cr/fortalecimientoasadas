create table if not exists public.platform_registration_requests (
 id uuid primary key default gen_random_uuid(),
 asada_name text not null check (char_length(asada_name) between 3 and 160),
 legal_id text not null check (legal_id ~ '^[0-9]{10}$'),
 contact_name text not null check (char_length(contact_name) between 3 and 120),
 phone text not null,
 role text not null check (role in ('Administración', 'Junta Directiva')),
 email text not null,
 status text not null default 'pending' check (status in ('pending', 'processing', 'approved', 'rejected')),
 created_at timestamptz not null default now(),
 decided_at timestamptz,
 decided_by uuid,
 asada_id uuid references public.asadas(id)
);

create unique index if not exists platform_registration_pending_legal
 on public.platform_registration_requests (legal_id) where status in ('pending', 'processing');
create unique index if not exists platform_registration_pending_email
 on public.platform_registration_requests (lower(email)) where status in ('pending', 'processing');
create index if not exists platform_registration_status_created
 on public.platform_registration_requests (status, created_at desc);

alter table public.platform_registration_requests enable row level security;
revoke all on public.platform_registration_requests from public, anon, authenticated;
grant all on public.platform_registration_requests to service_role;
