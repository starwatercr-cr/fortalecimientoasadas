alter table public.administration_contracts
  add column form_data jsonb check (jsonb_typeof(form_data) = 'object'),
  add column previous_id uuid references public.administration_contracts(id);

create index administration_contracts_previous_id_idx
  on public.administration_contracts (previous_id) where previous_id is not null;

notify pgrst, 'reload schema';
