-- Independent exam attempts; existing answer and notebook records are untouched.
create table if not exists public.ru_study_exam_attempts (
 space_id uuid not null references public.ru_study_personal_spaces(id) on delete cascade,
 course text not null check (length(course) between 1 and 32),
 set_key text not null check (length(set_key) between 1 and 150),
 revision bigint not null default 1 check (revision > 0),
 state jsonb not null check (jsonb_typeof(state) = 'object'),
 updated_at timestamptz not null default now(),
 primary key (space_id, course, set_key)
);
alter table public.ru_study_exam_attempts enable row level security;
revoke all on public.ru_study_exam_attempts from public, anon, authenticated;
grant select, insert, update on public.ru_study_exam_attempts to service_role;
