create or replace function public.cr_import_backlog(p_sessions jsonb,p_commit boolean default false)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s jsonb; r jsonb; t jsonb; subj uuid; dt date; num integer; st uuid; sid uuid; mark text; total_sessions integer:=0; marks integer:=0; pres integer:=0; k text; seen text[]:='{}'; row_seen uuid[]; has_data boolean; 
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_commit is null or jsonb_typeof(p_sessions) is distinct from 'array' or jsonb_array_length(p_sessions) not between 1 and 100 or octet_length(p_sessions::text)>2000000 then raise exception 'Invalid import batch'; end if;
 if not exists(select 1 from public.cr_semesters where semester_no=3 and status='active') then raise exception 'Semester is not active'; end if;
 for s in select value from jsonb_array_elements(p_sessions) loop
  subj:=(s->>'subject_id')::uuid; dt:=(s->>'class_date')::date; num:=(s->>'session_number')::integer;
  if subj is null or dt is null or dt>(now() at time zone 'Europe/Moscow')::date or num is null or num not between 1 and 50 or jsonb_typeof(s->'rows') is distinct from 'array' or jsonb_array_length(s->'rows') not between 1 and 200 then raise exception 'Invalid class or date'; end if;
  if not exists(select 1 from public.cr_semester_subjects where semester_no=3 and subject_id=subj) then raise exception 'Subject not assigned to semester'; end if;
  k:=subj::text||'/'||dt::text||'/'||num::text;
  if k=any(seen) then raise exception 'Duplicate class in import'; end if;
  seen:=array_append(seen,k);
  if exists(select 1 from public.sessions where semester_no=3 and subject_id=subj and class_date=dt and session_number=num) then raise exception 'Class already exists: % / %. Open existing records instead.',dt,num; end if;
  has_data:=false;row_seen:='{}';
  for r in select value from jsonb_array_elements(s->'rows') loop
   st:=(r->>'id')::uuid;mark:=nullif(r->>'status','');
   if st is null or st=any(row_seen) then raise exception 'Duplicate or missing student in class';end if;
   row_seen:=array_append(row_seen,st);
   if not exists(select 1 from public.cr_semester_students where semester_no=3 and student_id=st and (joined_on is null or joined_on<=dt) and (left_on is null or left_on>=dt) and (is_active or left_on is not null)) then raise exception 'Unknown student or not enrolled on class date'; end if;
   if mark is not null and mark not in ('Present','Absent','Late','Excused','Medical Leave') then raise exception 'Invalid attendance status'; end if;
   if jsonb_typeof(r->'topics') is distinct from 'array' or jsonb_array_length(r->'topics')>30 then raise exception 'Invalid presentation list'; end if;
   if mark is not null then marks:=marks+1;has_data:=true;end if;
   if (select count(distinct value) from jsonb_array_elements(r->'topics'))<>jsonb_array_length(r->'topics') then raise exception 'Duplicate presentation topic for student';end if;
   for t in select value from jsonb_array_elements(r->'topics') loop
    if jsonb_typeof(t) is distinct from 'string' or btrim(t#>>'{}')='' or char_length(t#>>'{}')>500 then raise exception 'Invalid presentation topic';end if;
    pres:=pres+1;has_data:=true;
   end loop;
   if mark is null and jsonb_array_length(r->'topics')=0 then raise exception 'Empty student record';end if;
  end loop;
  if not has_data then raise exception 'Empty class';end if;
  total_sessions:=total_sessions+1;
 end loop;
 if p_commit then
  for s in select value from jsonb_array_elements(p_sessions) loop
   insert into public.sessions(semester_no,subject_id,class_date,session_number) values(3,(s->>'subject_id')::uuid,(s->>'class_date')::date,(s->>'session_number')::integer) returning id into sid;
   for r in select value from jsonb_array_elements(s->'rows') loop
    st:=(r->>'id')::uuid;mark:=nullif(r->>'status','');
    if mark is not null then insert into public.attendance(session_id,student_id,status) values(sid,st,mark);end if;
    for t in select value from jsonb_array_elements(r->'topics') loop
     insert into public.presentations(session_id,student_id,topic) values(sid,st,t#>>'{}');
    end loop;
   end loop;
  end loop;
 end if;
 return jsonb_build_object('committed',p_commit,'sessions',total_sessions,'attendance',marks,'presentations',pres);
end; $$;
revoke all on function public.cr_import_backlog(jsonb,boolean) from public,anon,authenticated;
grant execute on function public.cr_import_backlog(jsonb,boolean) to authenticated;