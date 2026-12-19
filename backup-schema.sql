create or replace function public.cr_export_backup()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501'; end if;
 return jsonb_build_object('format','cr-workspace-db-v4','group','251-623','created_at',statement_timestamp(),'tables',jsonb_build_object('students',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.students t),
'subjects',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.subjects t),
'sessions',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.sessions t),
'attendance',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.attendance t),
'presentations',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.presentations t),
'cr_semesters',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_semesters t),
'cr_semester_students',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_semester_students t),
'cr_semester_subjects',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_semester_subjects t),
'cr_schedule',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_schedule t),
'cr_announcements',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_announcements t),
'cr_study_materials',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_study_materials t),
'cr_tasks',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_tasks t),
'cr_task_questions',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_task_questions t),
'cr_task_submissions',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_task_submissions t),
'cr_support_requests',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_support_requests t),
'cr_professors',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_professors t),
'cr_professor_subjects',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_professor_subjects t),
'cr_attendance_corrections',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_attendance_corrections t),
'cr_student_access',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_student_access t),
'cr_presentation_requirements',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_presentation_requirements t), 'cr_admin_activity',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_admin_activity t), 'cr_presentation_groups',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from public.cr_presentation_groups t), 'cr_presentation_supplements',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.cr_presentation_supplements t),'cr_combined_presentation_totals',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.cr_combined_presentation_totals t),'cr_late_reviews',(select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from public.cr_late_reviews t)));
end; $$;
revoke all on function public.cr_export_backup() from public, anon, authenticated;
grant execute on function public.cr_export_backup() to authenticated;