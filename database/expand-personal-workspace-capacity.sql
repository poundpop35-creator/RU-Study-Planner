-- Applied to the production database: allow JSONB overhead above the 12 MB client limit.
-- Keep existing data and revision checks intact.
alter table public.ru_study_personal_spaces
  drop constraint ru_study_personal_spaces_payload_check,
  add constraint ru_study_personal_spaces_payload_check
  check (payload is null or (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 16777216));
