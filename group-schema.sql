create table public.cr_presentation_groups(
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.sessions(id),
 topic text not null check(length(btrim(topic)) between 1 and 500),
 member_ids uuid[] not null check(cardinality(member_ids) between 2 and 200),
 created_at timestamptz not null default now(),
 unique(session_id,topic,member_ids),
 unique(id,session_id)
);
alter table public.cr_presentation_groups enable row level security;
revoke all on public.cr_presentation_groups from public,anon,authenticated;
grant select,insert on public.cr_presentation_groups to authenticated;
create policy cr_groups_owner_select on public.cr_presentation_groups for select to authenticated using ((select auth.uid())='7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid);
create policy cr_groups_owner_insert on public.cr_presentation_groups for insert to authenticated with check ((select auth.uid())='7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid);
alter table public.presentations add column group_id uuid;
alter table public.presentations add constraint cr_group_session_fkey foreign key(group_id,session_id) references public.cr_presentation_groups(id,session_id);
create unique index cr_group_member_unique on public.presentations(group_id,student_id) where group_id is not null;
create trigger cr_activity_log after insert or update or delete on public.cr_presentation_groups for each row execute function cr_internal.log_admin_activity();
create or replace function public.cr_record_group_presentation(p_subject uuid,p_date date,p_number integer,p_topic text,p_members uuid[])
returns uuid language plpgsql security invoker set search_path = '' as $$
declare sid uuid; gid uuid; sorted uuid[]; topic_text text; st uuid;
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501';end if;
 if p_subject is null or p_date is null or p_date>(now() at time zone 'Europe/Moscow')::date or p_number is null or p_number not between 1 and 50 or coalesce(cardinality(p_members),0) not between 2 and 200 then raise exception 'Invalid group presentation';end if;
 if not exists(select 1 from public.cr_semesters where semester_no=3 and status='active') or not exists(select 1 from public.cr_semester_subjects where semester_no=3 and subject_id=p_subject) then raise exception 'Subject not assigned to active semester';end if;
 select array_agg(distinct m order by m) into sorted from unnest(p_members) m;
 if cardinality(sorted)<>cardinality(p_members) or array_position(sorted,null) is not null then raise exception 'Duplicate or missing group member';end if;
 foreach st in array sorted loop
  if not exists(select 1 from public.cr_semester_students where semester_no=3 and student_id=st and (joined_on is null or joined_on<=p_date) and (left_on is null or left_on>=p_date) and (is_active or left_on is not null)) then raise exception 'Unknown student or not enrolled on class date';end if;
 end loop;
 topic_text:=coalesce(nullif(btrim(p_topic),''),'Topic not provided');
 if length(topic_text)>500 then raise exception 'Invalid presentation topic';end if;
 insert into public.sessions(semester_no,subject_id,class_date,session_number) values(3,p_subject,p_date,p_number) on conflict(semester_no,subject_id,class_date,session_number) do update set session_number=excluded.session_number returning id into sid;
 if exists(select 1 from public.cr_presentation_groups where session_id=sid and topic=topic_text and member_ids=sorted) then raise exception 'This group presentation already exists';end if;
 if exists(select 1 from public.presentations where session_id=sid and student_id=any(sorted) and topic=topic_text) then raise exception 'A selected member already has this topic in the class. Review existing records first.';end if;
 insert into public.cr_presentation_groups(session_id,topic,member_ids) values(sid,topic_text,sorted) returning id into gid;
 insert into public.presentations(session_id,student_id,topic,group_id) select sid,m,topic_text,gid from unnest(sorted) m;
 return gid;
end; $$;
revoke all on function public.cr_record_group_presentation(uuid,date,integer,text,uuid[]) from public,anon,authenticated;
grant execute on function public.cr_record_group_presentation(uuid,date,integer,text,uuid[]) to authenticated;
CREATE OR REPLACE FUNCTION public.save_cr_semester_session(p_semester smallint, p_subject uuid, p_date date, p_number integer, p_mode text, p_rows jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare sid uuid; r jsonb; t text; remaining text[]; idx integer;
begin
if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Access denied'; end if;
if p_mode is null or p_mode not in ('attendance','presentation','both') or p_number is null or p_number<1 or p_date is null or p_subject is null or jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Invalid session'; end if;
if not exists(select 1 from public.cr_semesters where semester_no=p_semester and status='active') then raise exception 'Semester is not active'; end if;
if not exists(select 1 from public.cr_semester_subjects where semester_no=p_semester and subject_id=p_subject) then raise exception 'Subject not assigned to semester'; end if;
if jsonb_array_length(p_rows) <> (select count(*) from public.cr_semester_students where semester_no=p_semester and is_active) or (select count(distinct x->>'id') from jsonb_array_elements(p_rows) x) <> jsonb_array_length(p_rows) then raise exception 'Incomplete student list'; end if;
insert into public.sessions(semester_no,subject_id,class_date,session_number) values(p_semester,p_subject,p_date,p_number) on conflict(semester_no,subject_id,class_date,session_number) do update set session_number=excluded.session_number returning id into sid;
for r in select value from jsonb_array_elements(p_rows) loop
if not exists(select 1 from public.cr_semester_students where semester_no=p_semester and student_id=(r->>'id')::uuid and is_active) then raise exception 'Unknown student'; end if;
if p_mode in ('attendance','both') then
if r->>'status' is null or r->>'status' not in ('Present','Absent','Late','Excused','Medical Leave') then raise exception 'Incomplete attendance'; end if;
insert into public.attendance(session_id,student_id,status) values(sid,(r->>'id')::uuid,r->>'status') on conflict(session_id,student_id) do update set status=excluded.status;
end if;
if p_mode in ('presentation','both') then
if jsonb_typeof(r->'topics') is distinct from 'array' then raise exception 'Invalid topics'; end if;
select coalesce(array_agg(value),'{}'::text[]) into remaining from jsonb_array_elements_text(r->'topics');
if exists(select 1 from unnest(remaining) v where v is null or btrim(v)='') then raise exception 'Empty topic'; end if;
for t in select topic from public.presentations where session_id=sid and student_id=(r->>'id')::uuid and group_id is not null loop
 idx:=array_position(remaining,t);
 if idx is null then raise exception 'Group presentation must be managed separately'; end if;
 remaining:=coalesce(remaining[1:idx-1],'{}'::text[])||coalesce(remaining[idx+1:array_length(remaining,1)],'{}'::text[]);
end loop;
delete from public.presentations where session_id=sid and student_id=(r->>'id')::uuid and group_id is null;
foreach t in array remaining loop
insert into public.presentations(session_id,student_id,topic) values(sid,(r->>'id')::uuid,t);
end loop;
end if;
end loop;
return sid;
end; $function$
;