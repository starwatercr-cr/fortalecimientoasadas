alter table public.client_requests
  add column if not exists archived_at timestamptz;
