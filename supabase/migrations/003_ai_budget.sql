set search_path to app_private;
create table ai_budget_days(day date primary key,reserved_usd numeric not null default 0);
create table ai_attempts(owner uuid references profiles,id uuid,day date not null,status text not null check(status in ('pending','failed','done')),created_at timestamptz default now(),primary key(owner,id));
create index ai_pending_by_owner on ai_attempts(owner,status,created_at);
alter table ai_requests add column reflection text not null default '';
alter table ai_budget_days enable row level security;
alter table ai_attempts enable row level security;
reset search_path;
