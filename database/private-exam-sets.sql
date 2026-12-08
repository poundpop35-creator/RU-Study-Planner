create table if not exists public.ru_study_private_exam_sets (
 course text not null,
 set_key text not null,
 bank_key_hash text not null check (bank_key_hash ~ '^[a-f0-9]{64}$'),
 label text not null,
 items jsonb not null check (jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 200),
 primary key(course,set_key)
);
alter table public.ru_study_private_exam_sets enable row level security;
revoke all on public.ru_study_private_exam_sets from public,anon,authenticated;
grant select,insert,update on public.ru_study_private_exam_sets to service_role;