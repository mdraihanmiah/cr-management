create or replace function public.cr_recover_missing_classes(p_data jsonb,p_sessions uuid[] default null,p_commit boolean default false)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.sessions%rowtype; a public.attendance%rowtype; p public.presentations%rowtype; g public.cr_presentation_groups%rowtype;
 sid uuid; candidates jsonb:='[]'; conflicts integer:=0; existing integer:=0; restored integer:=0; marks integer:=0; presentations_count integer:=0; groups_count integer:=0; member_list uuid[];
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501';end if;
 if p_commit is null or octet_length(p_data::text)>10000000 or p_data->>'group' is distinct from '251-623' or jsonb_typeof(p_data->'sessions') is distinct from 'array' or jsonb_typeof(p_data->'attendance') is distinct from 'array' or jsonb_typeof(p_data->'presentations') is distinct from 'array' or jsonb_typeof(p_data->'groups') is distinct from 'array' then raise exception 'Invalid recovery data';end if;
 if p_sessions is null then
  if p_commit then raise exception 'Select classes for recovery';end if;
  for s in select * from jsonb_populate_recordset(null::public.sessions,p_data->'sessions') loop
   if s.semester_no<>3 then continue;end if;
   if exists(select 1 from public.sessions x where x.id=s.id) then existing:=existing+1;
   elsif exists(select 1 from public.sessions x where x.semester_no=3 and x.subject_id=s.subject_id and x.class_date=s.class_date and x.session_number=s.session_number) then conflicts:=conflicts+1;
   elsif exists(select 1 from public.cr_semester_subjects where semester_no=3 and subject_id=s.subject_id) then candidates:=candidates||jsonb_build_array(to_jsonb(s));
   else conflicts:=conflicts+1;end if;
  end loop;
  return jsonb_build_object('committed',false,'eligible',candidates,'existing',existing,'conflicts',conflicts);
 end if;
 if cardinality(p_sessions) not between 1 and 100 or (select count(distinct x) from unnest(p_sessions) x)<>cardinality(p_sessions) then raise exception 'Invalid recovery selection';end if;
 foreach sid in array p_sessions loop
  if (select count(*) from jsonb_populate_recordset(null::public.sessions,p_data->'sessions') x where x.id=sid)<>1 then raise exception 'Missing or duplicate backup class';end if;
  select * into s from jsonb_populate_recordset(null::public.sessions,p_data->'sessions') x where x.id=sid;
  if s.semester_no is distinct from 3 or s.subject_id is null or s.class_date is null or s.class_date>(now() at time zone 'Europe/Moscow')::date or s.session_number is null or s.session_number<1 or not exists(select 1 from public.cr_semester_subjects where semester_no=3 and subject_id=s.subject_id) then raise exception 'Invalid recovery class';end if;
  if exists(select 1 from public.sessions x where x.id=sid or (x.semester_no=3 and x.subject_id=s.subject_id and x.class_date=s.class_date and x.session_number=s.session_number)) then raise exception 'Existing class conflict; nothing restored';end if;
  if (select count(*) from jsonb_populate_recordset(null::public.sessions,p_data->'sessions') x where x.id=any(p_sessions) and x.subject_id=s.subject_id and x.class_date=s.class_date and x.session_number=s.session_number)>1 then raise exception 'Duplicate selected class key';end if;
  if p_commit then insert into public.sessions(id,subject_id,class_date,session_number,semester_no) values(s.id,s.subject_id,s.class_date,s.session_number,3);end if;
  for a in select * from jsonb_populate_recordset(null::public.attendance,p_data->'attendance') x where x.session_id=sid loop
   if a.id is null or a.student_id is null or a.status is null or a.status not in ('Present','Absent','Late','Excused','Medical Leave') or not exists(select 1 from public.cr_semester_students where semester_no=3 and student_id=a.student_id) or exists(select 1 from public.attendance x where x.id=a.id) or (select count(*) from jsonb_populate_recordset(null::public.attendance,p_data->'attendance') x where x.session_id=sid and x.student_id=a.student_id)<>1 then raise exception 'Invalid or conflicting backup attendance';end if;
   if p_commit then insert into public.attendance(id,session_id,student_id,status) values(a.id,sid,a.student_id,a.status);end if;marks:=marks+1;
  end loop;
  for g in select * from jsonb_populate_recordset(null::public.cr_presentation_groups,p_data->'groups') x where x.session_id=sid loop
   select array_agg(x.student_id order by x.student_id) into member_list from jsonb_populate_recordset(null::public.presentations,p_data->'presentations') x where x.group_id=g.id and x.session_id=sid and x.topic=g.topic;
   if g.id is null or g.topic is null or g.created_at is null or cardinality(g.member_ids) not between 2 and 200 or member_list is distinct from g.member_ids or exists(select 1 from public.cr_presentation_groups x where x.id=g.id) then raise exception 'Invalid or conflicting backup group';end if;
   if p_commit then insert into public.cr_presentation_groups(id,session_id,topic,member_ids,created_at) values(g.id,sid,g.topic,g.member_ids,g.created_at);end if;groups_count:=groups_count+1;
  end loop;
  for p in select * from jsonb_populate_recordset(null::public.presentations,p_data->'presentations') x where x.session_id=sid loop
   if p.id is null or p.student_id is null or p.topic is null or btrim(p.topic)='' or not exists(select 1 from public.cr_semester_students where semester_no=3 and student_id=p.student_id) or exists(select 1 from public.presentations x where x.id=p.id) or (p.group_id is not null and not exists(select 1 from jsonb_populate_recordset(null::public.cr_presentation_groups,p_data->'groups') x where x.id=p.group_id and x.session_id=sid and x.topic=p.topic and p.student_id=any(x.member_ids))) then raise exception 'Invalid or conflicting backup presentation';end if;
   if p_commit then insert into public.presentations(id,session_id,student_id,topic,group_id) values(p.id,sid,p.student_id,p.topic,p.group_id);end if;presentations_count:=presentations_count+1;
  end loop;restored:=restored+1;
 end loop;
 return jsonb_build_object('committed',p_commit,'sessions',restored,'attendance',marks,'presentations',presentations_count,'groups',groups_count);
end; $$;
revoke all on function public.cr_recover_missing_classes(jsonb,uuid[],boolean) from public,anon,authenticated;
grant execute on function public.cr_recover_missing_classes(jsonb,uuid[],boolean) to authenticated;