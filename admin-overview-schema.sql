create or replace function public.cr_admin_overview()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501';end if;
 return jsonb_build_object('quality',public.cr_backlog_health(),'as_of',statement_timestamp(),
 'pending_corrections',(select count(*) from public.cr_attendance_corrections where semester_no=3 and decision='Pending'),
 'last_activity',(select max(occurred_at) from public.cr_admin_activity),
 'subjects',(select coalesce(jsonb_agg(to_jsonb(q) order by q.name),'[]'::jsonb) from (
 select s.id,s.name,
 (select count(*) from public.sessions x where x.semester_no=3 and x.subject_id=s.id) classes,
 (select count(*) from public.attendance a join public.sessions x on x.id=a.session_id where x.semester_no=3 and x.subject_id=s.id) attendance,
 (select count(*) from public.presentations p join public.sessions x on x.id=p.session_id where x.semester_no=3 and x.subject_id=s.id) dated_presentations,
 (select coalesce(sum(presented_undated),0) from public.cr_presentation_supplements p where p.semester_no=3 and p.subject_id=s.id) undated,
 (select coalesce(sum(approved_later),0) from public.cr_presentation_supplements p where p.semester_no=3 and p.subject_id=s.id) late_approved,
 (select coalesce(sum(submitted_later-approved_later-rejected_later),0) from public.cr_presentation_supplements p where p.semester_no=3 and p.subject_id=s.id) pending_review,
 (select required_count from public.cr_presentation_requirements r where r.semester_no=3 and r.subject_id=s.id) required
 from public.cr_semester_subjects ss join public.subjects s on s.id=ss.subject_id where ss.semester_no=3) q));
end; $$;
revoke all on function public.cr_admin_overview() from public,anon,authenticated;
grant execute on function public.cr_admin_overview() to authenticated;