-- Projects retain the existing tenant, permissions, versioning and audit trigger.
-- Allow more room for the guided methodology and up to 40 budget lines only.
alter table public.panel_records
 drop constraint panel_records_payload_check,
 add constraint panel_records_payload_check
 check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <=
   case when kind = 'project' then 60000 else 10000 end);
