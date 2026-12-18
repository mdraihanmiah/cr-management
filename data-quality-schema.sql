create or replace function public.cr_backlog_health()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501';end if;
 return jsonb_build_object(
 'students',(select count(*) from public.cr_semester_students where semester_no=3 and is_active),
 'subjects',(select count(*) from public.cr_semester_subjects where semester_no=3),
 'sessions',(select count(*) from public.sessions where semester_no=3),
 'attendance',(select count(*) from public.attendance a join public.sessions s on s.id=a.session_id where s.semester_no=3),
 'presentations',(select count(*) from public.presentations p join public.sessions s on s.id=p.session_id where s.semester_no=3),
 'group_presentations',(select count(*) from public.cr_presentation_groups g join public.sessions s on s.id=g.session_id where s.semester_no=3),
 'unknown_requirements',(select coalesce(jsonb_agg(ss.subject_id order by ss.subject_id),'[]'::jsonb) from public.cr_semester_subjects ss where ss.semester_no=3 and not exists(select 1 from public.cr_presentation_requirements r where r.semester_no=3 and r.subject_id=ss.subject_id)),
 'missing_marks',(select coalesce(jsonb_agg(to_jsonb(q) order by q.class_date,q.session_number,q.subject_id),'[]'::jsonb) from (
 select s.id,s.class_date,s.session_number,s.subject_id,count(st.student_id) as missing
 from public.sessions s join public.cr_semester_students st on st.semester_no=s.semester_no and (st.joined_on is null or st.joined_on<=s.class_date) and (st.left_on is null or st.left_on>=s.class_date) and (st.is_active or st.left_on is not null)
 where s.semester_no=3 and not exists(select 1 from public.attendance a where a.session_id=s.id and a.student_id=st.student_id)
 group by s.id,s.class_date,s.session_number,s.subject_id) q),
 'group_mismatch',(select count(*) from public.cr_presentation_groups g join public.sessions s on s.id=g.session_id where s.semester_no=3 and (select coalesce(array_agg(p.student_id order by p.student_id),'{}'::uuid[]) from public.presentations p where p.group_id=g.id and p.topic=g.topic)=g.member_ids is not true),
 'unassigned_attendance',(select count(*) from public.attendance a join public.sessions s on s.id=a.session_id where s.semester_no=3 and not exists(select 1 from public.cr_semester_students st where st.semester_no=3 and st.student_id=a.student_id)),
 'unassigned_presentations',(select count(*) from public.presentations a join public.sessions s on s.id=a.session_id where s.semester_no=3 and not exists(select 1 from public.cr_semester_students st where st.semester_no=3 and st.student_id=a.student_id))
 );
end; $$;
revoke all on function public.cr_backlog_health() from public,anon,authenticated;
grant execute on function public.cr_backlog_health() to authenticated;