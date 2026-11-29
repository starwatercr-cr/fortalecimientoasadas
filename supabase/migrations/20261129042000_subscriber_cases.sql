create table public.subscriber_cases (
 id uuid primary key default gen_random_uuid(),
 asada_id uuid not null references public.asadas(id),
 case_year integer not null check(case_year between 1900 and 2200),
 case_no integer not null check(case_no>0),
 received_date date not null,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=60000),
 version integer not null default 1 check(version>0),
 attachments jsonb not null default '[]'::jsonb check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=8),
 created_by uuid not null,
 updated_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(asada_id,case_year,case_no),check(extract(year from received_date)=case_year)
);
alter table public.subscriber_cases enable row level security;
revoke all on public.subscriber_cases from public,anon,authenticated;
grant select,insert,update on public.subscriber_cases to service_role;
create index subscriber_cases_date_idx on public.subscriber_cases(asada_id,received_date desc,case_no desc);
create function public.number_subscriber_case() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.asada_id::text||':'||new.case_year::text,0));
 select coalesce(max(case_no),0)+1 into new.case_no from public.subscriber_cases where asada_id=new.asada_id and case_year=new.case_year;
 return new;
end $$;
revoke all on function public.number_subscriber_case() from public,anon,authenticated;
grant execute on function public.number_subscriber_case() to service_role;
create trigger subscriber_cases_number before insert on public.subscriber_cases for each row execute function public.number_subscriber_case();
create table public.subscriber_case_invites (
 id uuid primary key default gen_random_uuid(),
 asada_id uuid not null references public.asadas(id),
 token_hash text not null unique,
 created_by uuid not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 used_at timestamptz,
 revoked_at timestamptz,
 case_id uuid references public.subscriber_cases(id)
);
alter table public.subscriber_case_invites enable row level security;
revoke all on public.subscriber_case_invites from public,anon,authenticated;
grant select,insert,update on public.subscriber_case_invites to service_role;
create index subscriber_case_invites_asada_idx on public.subscriber_case_invites(asada_id,created_at desc);
create function public.submit_subscriber_case(p_hash text,p_payload jsonb,p_date date)
returns table(id uuid,case_year integer,case_no integer)
language plpgsql security invoker set search_path='' as $$
declare inv public.subscriber_case_invites%rowtype; c public.subscriber_cases%rowtype;
begin
 update public.subscriber_case_invites i set used_at=now()
 where i.token_hash=p_hash and i.used_at is null and i.revoked_at is null and i.expires_at>now()
 and exists(select 1 from public.asadas a where a.id=i.asada_id and a.active)
 returning i.* into inv;
 if not found then return; end if;
 insert into public.subscriber_cases(asada_id,case_year,received_date,payload,created_by,updated_by)
 values(inv.asada_id,extract(year from p_date)::integer,p_date,p_payload,inv.created_by,inv.created_by) returning * into c;
 update public.subscriber_case_invites i set case_id=c.id where i.id=inv.id;
 return query select c.id,c.case_year,c.case_no;
end $$;
revoke all on function public.submit_subscriber_case(text,jsonb,date) from public,anon,authenticated;
grant execute on function public.submit_subscriber_case(text,jsonb,date) to service_role;
