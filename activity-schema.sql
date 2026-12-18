create schema if not exists cr_internal;
revoke all on schema cr_internal from public,anon,authenticated;
create table if not exists public.cr_admin_activity(
 id uuid primary key default gen_random_uuid(),
 occurred_at timestamptz not null default clock_timestamp(),
 actor_id uuid,
 actor_role text not null,
 table_name text not null,
 operation text not null check(operation in ('INSERT','UPDATE','DELETE')),
 record_key jsonb not null,
 changed_fields text[] not null,
 previous_attendance_status text,
 new_attendance_status text
);
alter table public.cr_admin_activity enable row level security;
revoke all on public.cr_admin_activity from public,anon,authenticated;
grant select on public.cr_admin_activity to authenticated;
create policy cr_activity_owner_read on public.cr_admin_activity for select to authenticated using ((select auth.uid())='7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid);
create index if not exists cr_activity_recent_idx on public.cr_admin_activity(occurred_at desc,id);
create or replace function cr_internal.log_admin_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare before_row jsonb:='{}'; after_row jsonb:='{}'; chosen jsonb; fields text[]; keys jsonb; actor text;
begin
 if tg_op in ('UPDATE','DELETE') then before_row:=to_jsonb(old);end if;
 if tg_op in ('UPDATE','INSERT') then after_row:=to_jsonb(new);end if;
 if before_row=after_row then return null;end if;
 chosen:=case when tg_op='DELETE' then before_row else after_row end;
 select coalesce(array_agg(k order by k),'{}'::text[]) into fields from (select jsonb_object_keys(before_row||after_row) k) q where before_row->k is distinct from after_row->k;
 select coalesce(jsonb_object_agg(k,chosen->k),'{}'::jsonb) into keys from unnest(array['id','semester_no','student_id','subject_id','session_id','professor_id']::text[]) k where chosen ? k;
 actor:=coalesce(nullif(auth.jwt()->>'role',''),'database');
 insert into public.cr_admin_activity(actor_id,actor_role,table_name,operation,record_key,changed_fields,previous_attendance_status,new_attendance_status)
 values(auth.uid(),actor,tg_table_name,tg_op,keys,fields,case when tg_table_name='attendance' then before_row->>'status' end,case when tg_table_name='attendance' then after_row->>'status' end);
 return null;
end; $$;
revoke all on function cr_internal.log_admin_activity() from public,anon,authenticated;
create trigger cr_activity_log after insert or update or delete on public.students for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.subjects for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.sessions for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.attendance for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.presentations for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_semesters for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_semester_students for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_semester_subjects for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_schedule for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_announcements for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_study_materials for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_tasks for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_task_questions for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_task_submissions for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_support_requests for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_professors for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_professor_subjects for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_attendance_corrections for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_student_access for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_presentation_requirements for each row execute function cr_internal.log_admin_activity();
