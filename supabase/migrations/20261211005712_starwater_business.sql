-- Registros privados de Star Water; nunca pertenecen al expediente de una ASADA.
create table public.starwater_engagements (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('venta','asesoria','estudio','plataforma','otro')),
 client text not null check (char_length(client) between 1 and 160),
 description text not null default '' check (char_length(description) <= 500),
 reference text not null default '' check (char_length(reference) <= 100),
 amount_cents bigint not null check (amount_cents >= 0 and amount_cents <= 1000000000000),
 currency text not null check (currency in ('CRC','USD')),
 status text not null default 'pendiente' check (status in ('cotizado','pendiente','finalizado','cancelado')),
 due_date date,
 source_proposal_id uuid unique references public.technical_study_proposals(id) on delete set null,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.starwater_cash (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('ingreso','gasto')),
 category text not null check (category in ('venta','asesoria','estudio','plataforma','operacion','administracion','personal','inversion','otro')),
 description text not null check (char_length(description) between 1 and 500),
 transaction_date date not null,
 amount_cents bigint not null check (amount_cents > 0 and amount_cents <= 1000000000000),
 currency text not null check (currency in ('CRC','USD')),
 engagement_id uuid references public.starwater_engagements(id) on delete restrict,
 voided_at timestamptz,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 check (kind = 'ingreso' or engagement_id is null)
);
create table public.starwater_inventory (
 id uuid primary key default gen_random_uuid(),
 sku text not null unique check (char_length(sku) between 1 and 80),
 name text not null check (char_length(name) between 1 and 160),
 stock integer not null default 0 check (stock >= 0),
 min_stock integer not null default 0 check (min_stock >= 0),
 created_at timestamptz not null default now()
);
create table public.starwater_stock_moves (
 id uuid primary key default gen_random_uuid(),
 item_id uuid not null references public.starwater_inventory(id) on delete restrict,
 direction text not null check (direction in ('entrada','salida')),
 quantity integer not null check (quantity > 0 and quantity <= 1000000),
 note text not null default '' check (char_length(note) <= 300),
 created_by uuid not null,
 created_at timestamptz not null default now()
);
create table public.starwater_notes (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 1 and 500),
 due_date date,
 done boolean not null default false,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index starwater_cash_date_idx on public.starwater_cash(transaction_date desc,created_at desc);
create index starwater_cash_engagement_idx on public.starwater_cash(engagement_id) where voided_at is null;
create index starwater_notes_due_idx on public.starwater_notes(done,due_date);
create index starwater_engagements_due_idx on public.starwater_engagements(status,due_date);
create index starwater_stock_moves_item_idx on public.starwater_stock_moves(item_id,created_at desc);
alter table public.starwater_engagements enable row level security;
alter table public.starwater_cash enable row level security;
alter table public.starwater_inventory enable row level security;
alter table public.starwater_stock_moves enable row level security;
alter table public.starwater_notes enable row level security;
revoke all on public.starwater_engagements, public.starwater_cash, public.starwater_inventory, public.starwater_stock_moves, public.starwater_notes from public, anon, authenticated, service_role;
grant select, insert, update on public.starwater_engagements, public.starwater_cash, public.starwater_inventory, public.starwater_notes to service_role;
grant select, insert on public.starwater_stock_moves to service_role;

create function public.starwater_move_stock(p_item uuid, p_direction text, p_quantity integer, p_note text, p_actor uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare current_stock integer; next_stock integer;
begin
 if p_direction not in ('entrada','salida') or p_quantity is null or p_quantity < 1 or p_quantity > 1000000 or char_length(coalesce(p_note,'')) > 300 then
  raise exception 'Movimiento de inventario inválido';
 end if;
 select stock into current_stock from public.starwater_inventory where id = p_item for update;
 if not found then raise exception 'Producto no disponible'; end if;
 next_stock := current_stock + case when p_direction = 'entrada' then p_quantity else -p_quantity end;
 if next_stock < 0 then raise exception 'La salida supera las existencias'; end if;
 update public.starwater_inventory set stock = next_stock where id = p_item;
 insert into public.starwater_stock_moves(item_id,direction,quantity,note,created_by)
 values (p_item,p_direction,p_quantity,coalesce(p_note,''),p_actor);
 return next_stock;
end $$;
revoke all on function public.starwater_move_stock(uuid,text,integer,text,uuid) from public, anon, authenticated;
grant execute on function public.starwater_move_stock(uuid,text,integer,text,uuid) to service_role;
