-- Los equipos cotizables comparten código y nombre con el control de existencias.
alter table public.starwater_inventory
  add constraint starwater_inventory_catalog_code_fkey
  foreign key (sku) references public.commercial_catalog(code) on update restrict on delete restrict;

create function public.starwater_sync_catalog_inventory()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if new.type = 'Producto' then
  insert into public.starwater_inventory(sku,name)
  values (new.code,new.name)
  on conflict (sku) do update set name=excluded.name;
 end if;
 return new;
end $$;

create trigger starwater_catalog_inventory
after insert or update of name,type on public.commercial_catalog
for each row execute function public.starwater_sync_catalog_inventory();

insert into public.starwater_inventory(sku,name)
select code,name from public.commercial_catalog where type='Producto'
on conflict (sku) do update set name=excluded.name;

notify pgrst, 'reload schema';
