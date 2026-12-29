-- Execute after creating the base users table and applying all migrations.
-- Intended only for a disposable PostgreSQL database. All data is rolled back.
begin;
insert into public.users(email,password_hash,staff_role) values
 ('sprint3-rabbi@example.invalid','test','rabbi'),('sprint3-gabbai@example.invalid','test','gabbai');
set local role service_role;
insert into public.torah_lessons(created_by,title,speaker,schedule_type,weekdays,starts_at)
select id,'Weekly','Rabbi','weekly',array[3]::smallint[],'08:00' from public.users where email='sprint3-rabbi@example.invalid';
insert into public.torah_lessons(created_by,title,speaker,schedule_type,one_time_date,starts_at)
select id,'One-time','Rabbi','one_time','2026-12-30','08:30' from public.users where email='sprint3-rabbi@example.invalid';
insert into public.torah_lessons(created_by,title,speaker,schedule_type,weekdays,starts_at,is_active)
select id,'Inactive','Rabbi','weekly',array[3]::smallint[],'10:00',false from public.users where email='sprint3-rabbi@example.invalid';
do $$
begin
 if (select count(*) from public.torah_lessons where is_active and
       ((schedule_type='weekly' and weekdays @> array[3]::smallint[])
       or (schedule_type='one_time' and one_time_date='2026-12-30'))) <> 2 then
   raise exception 'incorrect lesson date or activity filtering';
 end if;
 begin
   insert into public.torah_lessons(title,speaker,schedule_type,starts_at)
   values ('Invalid','Rabbi','weekly','10:00');
   raise exception 'invalid weekly schedule accepted';
 exception when check_violation then null;
 end;
end $$;
insert into public.events(name,event_date,starts_at,kind,status,requester_name,request_token_hash,requested_at)
values ('Pending sample','2026-12-31','09:00','community','pending','Member',repeat('a',64),now()),
       ('Rejected sample','2026-12-31','10:00','community','pending','Member',repeat('b',64),now());
do $$
begin
 if exists(select 1 from public.events where status='approved' and name like '%sample') then
    raise exception 'pending unexpectedly published';
 end if;
 begin
   update public.events set status='rejected' where name='Rejected sample';
   raise exception 'missing rejection reason accepted';
 exception when check_violation then null;
 end;
 update public.events set status='approved' where name='Pending sample' and status='pending';
 update public.events set status='rejected', rejection_reason='No space' where name='Rejected sample' and status='pending';
 if (select count(*) from public.events where status='approved' and name like '%sample') <> 1 then
    raise exception 'publication filter failed';
 end if;
 if exists(select 1 from public.events where status='approved' and name='Rejected sample') then
    raise exception 'private rejected request published';
 end if;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform * from public.events; raise exception 'anon may access events directly';
 exception when insufficient_privilege then null; end;
 begin perform * from public.torah_lessons; raise exception 'anon may access lessons directly';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
