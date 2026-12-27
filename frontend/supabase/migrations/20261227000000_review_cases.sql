-- Assessment results a person chose to share with a clinician, and the clinician's decisions.
-- No name, contact or location is stored. Access rules live in src/modules/case-review/service.ts,
-- so only the service role can reach these tables.

create table if not exists public.review_cases (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  owner_id uuid not null references auth.users (id) on delete cascade,
  synthetic boolean not null default false,
  consented_at timestamptz not null,
  consent_version text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists review_cases_owner_idx on public.review_cases (owner_id, created_at desc);
create index if not exists review_cases_created_idx on public.review_cases (created_at desc) where not synthetic;

create table if not exists public.review_case_decisions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.review_cases (id) on delete cascade,
  reviewer_id uuid not null references auth.users (id),
  reviewer_role text not null,
  decision jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists review_case_decisions_case_idx on public.review_case_decisions (case_id, created_at desc);

alter table public.review_cases enable row level security;
alter table public.review_case_decisions enable row level security;
revoke all on public.review_cases, public.review_case_decisions from anon, authenticated;

-- A saved result and a recorded decision are never edited. Corrections are new decisions.
revoke all on public.review_cases, public.review_case_decisions from service_role;
grant select, insert, delete on public.review_cases to service_role;
grant select, insert on public.review_case_decisions to service_role;
