begin;
alter table public.users add column staff_role text check (staff_role in ('gabbai','rabbi'));
alter table public.users enable row level security;
revoke all on public.users from anon, authenticated, public;
create table public.staff_sessions (
    token_hash text primary key, user_id integer not null references public.users(id) on delete cascade,
    expires_at timestamptz not null
);
create index staff_sessions_expiry on public.staff_sessions(expires_at);
create table public.board_settings (
    id integer primary key check (id = 1),
    name text, logo text, latitude double precision check (latitude between -90 and 90),
    longitude double precision check (longitude between -180 and 180), timezone text,
    ticker text not null default '', urgent text not null default ''
);
insert into public.board_settings(id) values (1);
alter table public.staff_sessions enable row level security;
alter table public.board_settings enable row level security;
revoke all on public.staff_sessions, public.board_settings from anon, authenticated, public;
grant select,insert,delete on public.staff_sessions to service_role;
grant select,update on public.board_settings to service_role;
commit;
