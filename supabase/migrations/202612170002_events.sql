create table public.events (
    id bigint generated always as identity primary key,
    name text not null check (length(trim(name)) > 0),
    description text not null default '',
    event_date date not null,
    starts_at time without time zone not null,
    kind text not null check (kind in ('institutional', 'community')),
    status text not null check (status in ('pending', 'approved', 'rejected'))
);
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select, insert, update, delete on public.events to service_role;
