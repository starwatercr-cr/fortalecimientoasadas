create table public.commercial_catalog (
  code text primary key check (code ~ '^[A-Z0-9][A-Z0-9._/-]{0,39}$'),
  name text not null check (char_length(btrim(name)) between 1 and 130),
  type text not null check (type in ('Producto', 'Servicio')),
  description text not null default '' check (char_length(description) <= 250),
  unit text not null check (unit in ('unidad', 'metro', 'servicio', 'jornada', 'kit', 'lote', 'hora', 'otro')),
  price numeric(12, 2) not null check (price between 0.01 and 1000000000),
  tax smallint not null check (tax in (0, 13)),
  revision integer not null default 1 check (revision >= 1)
);

alter table public.commercial_catalog enable row level security;
revoke all on table public.commercial_catalog from public, anon, authenticated, service_role;
grant select, insert, update on table public.commercial_catalog to service_role;
notify pgrst, 'reload schema';
