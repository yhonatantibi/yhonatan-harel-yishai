begin;

create table public.torah_lessons (
    id bigint generated always as identity primary key,
    created_by integer references public.users(id) on delete set null,
    title text not null check (length(trim(title)) between 1 and 120),
    speaker text not null check (length(trim(speaker)) between 1 and 120),
    schedule_type text not null check (schedule_type in ('weekly','one_time')),
    weekdays smallint[] not null default '{}',
    one_time_date date,
    starts_at time without time zone not null,
    location text not null default '',
    image_url text not null default '',
    is_active boolean not null default true,
    check (length(location) <= 200),
    check (length(image_url) <= 2048 and (image_url = '' or image_url like 'https://%')),
    check ((schedule_type = 'weekly' and one_time_date is null
        and cardinality(weekdays) between 1 and 7
        and array_ndims(weekdays) = 1
        and array_position(weekdays, null) is null
        and weekdays <@ array[1,2,3,4,5,6,7]::smallint[])
      or (schedule_type = 'one_time' and one_time_date is not null and cardinality(weekdays) = 0))
);
create index torah_lessons_owner on public.torah_lessons(created_by);
alter table public.torah_lessons enable row level security;
revoke all on public.torah_lessons from anon, authenticated, public;
grant select,insert,update,delete on public.torah_lessons to service_role;

-- Use the existing events table: the status transition is the publication.
-- A private receipt token (hashed at rest) allows the requester to check the decision.
alter table public.events
    add column requester_name text,
    add column request_token_hash text unique,
    add column rejection_reason text,
    add column requested_at timestamptz,
    add column decided_at timestamptz,
    add column decided_by integer references public.users(id) on delete set null;
alter table public.events add constraint event_request_metadata check (
    (request_token_hash is null and requester_name is null)
    or (kind = 'community' and request_token_hash is not null and requester_name is not null
        and length(trim(requester_name)) between 1 and 120
        and request_token_hash ~ '^[0-9a-f]{64}$' and requested_at is not null)
);
alter table public.events add constraint event_rejection_reason check (
    (rejection_reason is null or (status = 'rejected' and length(trim(rejection_reason)) between 1 and 500))
    and (request_token_hash is null or status <> 'rejected' or rejection_reason is not null)
);
create index community_requests_queue on public.events(status,requested_at) where kind = 'community';
revoke all on public.events from anon, authenticated, public;
commit;
