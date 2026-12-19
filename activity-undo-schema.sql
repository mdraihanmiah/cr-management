alter table public.cr_admin_activity add column previous_attendance_revision uuid, add column new_attendance_revision uuid, add column reversal_of uuid references public.cr_admin_activity(id);
create unique index cr_activity_reverse_once on public.cr_admin_activity(reversal_of) where reversal_of is not null;
create or replace function cr_internal.log_admin_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare before_row jsonb:='{}'; after_row jsonb:='{}'; chosen jsonb; fields text[]; keys jsonb; actor text;
begin
 if tg_op in ('UPDATE','DELETE') then before_row:=to_jsonb(old);end if;
 if tg_op in ('UPDATE','INSERT') then after_row:=to_jsonb(new);end if;
 if before_row=after_row then return null;end if;
 chosen:=case when tg_op='DELETE' then before_row else after_row end;
 select coalesce(array_agg(k order by k),'{}'::text[]) into fields from (select jsonb_object_keys(before_row||after_row) k) q where before_row->k is distinct from after_row->k;
 select coalesce(jsonb_object_agg(k,chosen->k),'{}'::jsonb) into keys from unnest(array['id','semester_no','student_id','subject_id','session_id','professor_id','teacher']::text[]) k where chosen ? k;
 actor:=coalesce(nullif(auth.jwt()->>'role',''),'database');
 insert into public.cr_admin_activity(actor_id,actor_role,table_name,operation,record_key,changed_fields,previous_attendance_status,new_attendance_status,previous_attendance_revision,new_attendance_revision,reversal_of)
 values(auth.uid(),actor,tg_table_name,tg_op,keys,fields,case when tg_table_name='attendance' then before_row->>'status' end,case when tg_table_name='attendance' then after_row->>'status' end,case when tg_table_name='attendance' then (before_row->>'revision')::uuid end,case when tg_table_name='attendance' then (after_row->>'revision')::uuid end,case when tg_table_name='attendance' and tg_op='UPDATE' then nullif(current_setting('cr.audit_reversal_of',true),'')::uuid end);
 return null;
end; $$;

create trigger cr_activity_log after insert or update or delete on public.cr_presentation_supplements for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_combined_presentation_totals for each row execute function cr_internal.log_admin_activity();
create trigger cr_activity_log after insert or update or delete on public.cr_late_reviews for each row execute function cr_internal.log_admin_activity();
create or replace function public.cr_undo_activity_attendance(p_event uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare e public.cr_admin_activity%rowtype; a public.attendance%rowtype; result uuid;
begin
 if auth.uid() is distinct from '7044bf9a-3a1f-4818-928d-126b8a893a6d'::uuid then raise exception 'Owner access required' using errcode='42501';end if;
 select * into e from public.cr_admin_activity where id=p_event;
 if not found or e.table_name<>'attendance' or e.operation<>'UPDATE' or e.reversal_of is not null or e.new_attendance_revision is null or e.previous_attendance_status is null or e.previous_attendance_status=e.new_attendance_status then raise exception 'Activity is not eligible for undo';end if;
 select * into a from public.attendance where id=(e.record_key->>'id')::uuid for update;
 if not found or a.revision is distinct from e.new_attendance_revision or a.status is distinct from e.new_attendance_status or exists(select 1 from public.cr_admin_activity where reversal_of=e.id) then raise exception 'Record has changed or undo was already used';end if;
 if exists(select 1 from public.cr_attendance_corrections where session_id=a.session_id and student_id=a.student_id and (approved_revision=a.revision or decision='Pending')) then raise exception 'Use Correction Requests for this attendance record';end if;
 perform set_config('cr.audit_reversal_of',e.id::text,true);
 update public.attendance set status=e.previous_attendance_status where id=a.id;
 perform set_config('cr.audit_reversal_of','',true);
 select id into result from public.cr_admin_activity where reversal_of=e.id;
 if result is null then raise exception 'Reversal history not recorded';end if;
 return result;
end; $$;
revoke all on function public.cr_undo_activity_attendance(uuid) from public,anon,authenticated;
grant execute on function public.cr_undo_activity_attendance(uuid) to authenticated;