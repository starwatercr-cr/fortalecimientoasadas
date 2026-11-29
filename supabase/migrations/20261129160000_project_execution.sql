create table public.project_execution_records (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.panel_records(id),
 kind text not null check(kind in ('baseline','commitment','payment','adjustment','funding','pledge','milestone','progress','vendor')),
 date date not null, parent_id uuid,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=12000),
 version integer not null default 1 check(version>0), archived boolean not null default false,
 created_by uuid not null references auth.users(id), updated_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(id,project_id),
 foreign key(parent_id,project_id) references public.project_execution_records(id,project_id),
 check(parent_id is null or kind='payment')
);
create unique index project_execution_baseline_one on public.project_execution_records(project_id) where kind='baseline' and not archived;
create index project_execution_scope_idx on public.project_execution_records(project_id,date,kind) where not archived;
create table public.project_execution_files (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.panel_records(id), record_id uuid not null,
 path text not null unique, filename text not null, type text not null check(type in ('application/pdf','image/jpeg','image/png')),
 size integer not null check(size between 1 and 5242880), created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
 foreign key(record_id,project_id) references public.project_execution_records(id,project_id)
);
create index project_execution_files_idx on public.project_execution_files(project_id,record_id);
create table public.project_execution_changes (
 id bigint generated always as identity primary key, record_id uuid not null references public.project_execution_records(id),
 project_id uuid not null references public.panel_records(id), actor uuid not null references auth.users(id), changed_at timestamptz not null default now(),
 action text not null check(action in ('crear','editar','archivar')), previous jsonb, current_data jsonb not null
);
create index project_execution_changes_idx on public.project_execution_changes(project_id,changed_at desc);
alter table public.project_execution_records enable row level security;
alter table public.project_execution_files enable row level security;
alter table public.project_execution_changes enable row level security;
revoke all on public.project_execution_records,public.project_execution_files,public.project_execution_changes from public,anon,authenticated;
grant select,insert,update on public.project_execution_records to service_role;
grant select,insert on public.project_execution_files,public.project_execution_changes to service_role;
grant usage,select on sequence public.project_execution_changes_id_seq to service_role;
create function public.log_project_execution_change() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' then
  if new.project_id<>old.project_id or new.kind<>old.kind or new.parent_id is distinct from old.parent_id or new.created_by<>old.created_by then raise exception 'Record identity is immutable'; end if;
  if new.version<>old.version+1 then raise exception 'Invalid record version'; end if;
 end if;
 if new.parent_id is not null and not exists(select 1 from public.project_execution_records p where p.id=new.parent_id and p.project_id=new.project_id and p.kind='commitment' and not p.archived) then raise exception 'Invalid commitment reference'; end if;
 insert into public.project_execution_changes(record_id,project_id,actor,action,previous,current_data)
 values(new.id,new.project_id,new.updated_by,case when TG_OP='INSERT' then 'crear' when new.archived then 'archivar' else 'editar' end,case when TG_OP='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));return new;
end $$;
revoke all on function public.log_project_execution_change() from public,anon,authenticated;
grant execute on function public.log_project_execution_change() to service_role;
create trigger project_execution_change after insert or update on public.project_execution_records for each row execute function public.log_project_execution_change();
