-- Sprint 1, story 10, task 119. ISO weekdays run from Monday (1) to Sunday (7).
create table public.prayers (
    id bigint generated always as identity primary key,
    name text not null check (length(trim(name)) > 0),
    starts_at time without time zone not null,
    weekdays smallint[] not null check (
        cardinality(weekdays) between 1 and 7
        and array_ndims(weekdays) = 1
        and array_position(weekdays, null) is null
        and weekdays <@ array[1,2,3,4,5,6,7]::smallint[]
    ),
    location text
);

-- Requests go through the course FastAPI server using its service role.
alter table public.prayers enable row level security;
revoke all on public.prayers from anon, authenticated;
grant select, insert, update, delete on public.prayers to service_role;
