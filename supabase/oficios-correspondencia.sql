-- Private, independent series per ASADA, prefix and year. Existing records unchanged.
create table public.asada_office_series (
 asada_id uuid not null references public.asadas(id),
 prefix text not null check (prefix ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and length(prefix)<=24),
 year integer not null check (year between 2000 and 2200),
 last_number integer not null check (last_number between 1 and 999999),
 primary key(asada_id,prefix,year)
);
create table public.asada_office_letters (
 id uuid primary key,
 asada_id uuid not null references public.asadas(id),
 prefix text not null check (prefix ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$' and length(prefix)<=24),
 year integer not null check (year between 2000 and 2200),
 sequence integer not null check (sequence between 1 and 999999),
 office_number text generated always as (prefix||'-'||lpad(sequence::text,greatest(2,length(sequence::text)),'0')||'-'||year::text) stored,
 letter_date date not null,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=60000),
 attachments jsonb not null default '[]'::jsonb check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=8),
 version integer not null default 1 check(version>=1),
 created_by uuid not null,
 updated_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(asada_id,prefix,year,sequence),
 check(extract(year from letter_date)::int=year)
);
create index asada_office_letters_scope on public.asada_office_letters(asada_id,letter_date desc,id);
alter table public.asada_office_series enable row level security;
alter table public.asada_office_letters enable row level security;
revoke all on public.asada_office_series,public.asada_office_letters from public,anon,authenticated;
grant select,insert,update on public.asada_office_series,public.asada_office_letters to service_role;
create function public.create_asada_office(p_id uuid,p_asada uuid,p_prefix text,p_year integer,p_start integer,p_date date,p_payload jsonb,p_actor uuid)
returns public.asada_office_letters language plpgsql security invoker set search_path='' as $$
declare existing public.asada_office_letters; n integer; outrow public.asada_office_letters;
begin
 if p_start not between 1 and 999999 or p_year<>extract(year from p_date)::int then raise exception 'Número inicial o año inválido'; end if;
 -- Same request is idempotent. Separate series rows serialize different requests.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_id::text,0));
 select * into existing from public.asada_office_letters where id=p_id;
 if found then
  if existing.asada_id<>p_asada or existing.prefix<>p_prefix or existing.year<>p_year or existing.letter_date<>p_date or existing.payload<>p_payload then raise exception 'Solicitud repetida con datos distintos'; end if;
  return existing;
 end if;
 insert into public.asada_office_series(asada_id,prefix,year,last_number) values(p_asada,p_prefix,p_year,p_start)
 on conflict(asada_id,prefix,year) do update set last_number=public.asada_office_series.last_number+1
 returning last_number into n;
 insert into public.asada_office_letters(id,asada_id,prefix,year,sequence,letter_date,payload,created_by,updated_by)
 values(p_id,p_asada,p_prefix,p_year,n,p_date,p_payload,p_actor,p_actor) returning * into outrow;
 return outrow;
end; $$;
revoke all on function public.create_asada_office(uuid,uuid,text,integer,integer,date,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.create_asada_office(uuid,uuid,text,integer,integer,date,jsonb,uuid) to service_role;
