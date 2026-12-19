/* Owner-only recent history. Database trigger writes; browser is read-only. */
(()=>{
 const status=$('activityStatus'),list=$('activityList'),more=$('activityMore'),refresh=$('activityRefresh'),filter=$('activityFilter');
 const pageSize=50;let generation=0,busy=false,cursor=null;
 const names={students:'Students',subjects:'Subjects',sessions:'Classes',attendance:'Attendance',presentations:'Presentations',cr_semesters:'Semester management',cr_semester_students:'Semester students',cr_semester_subjects:'Semester subjects',cr_schedule:'Class Schedule',cr_announcements:'Announcements',cr_study_materials:'Study Materials',cr_tasks:'Academic Tasks',cr_task_questions:'Task questions',cr_task_submissions:'Task submissions',cr_support_requests:'Support Inbox',cr_professors:'Professor Profiles',cr_professor_subjects:'Professor subject links',cr_attendance_corrections:'Correction Requests',cr_student_access:'Student Access',cr_presentation_requirements:'Presentation requirements',cr_presentation_groups:'Group Presentation Recording',cr_presentation_supplements:'Presentation supplements',cr_combined_presentation_totals:'Combined presentations',cr_late_reviews:'Late submission reviews'};
 const reset=()=>{generation++;busy=false;cursor=null;list.replaceChildren();status.replaceChildren();more.hidden=true;refresh.disabled=false;filter.disabled=false};
 const older=window.clearPrivateSetup;window.clearPrivateSetup=()=>{older();reset()};
 $('logout').addEventListener('click',reset,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 for(const [k,v] of Object.entries(names))filter.add(crLabel(new Option('',k),v));
 function card(r){
  const box=document.createElement('article');box.className='resource-item';
  const strong=document.createElement('strong');strong.append(crText(names[r.table_name]||r.table_name),document.createTextNode(' · '),crText(({INSERT:'Added',UPDATE:'Updated',DELETE:'Deleted'})[r.operation]||r.operation));
  const when=document.createElement('p');when.className='muted';when.textContent=new Date(r.occurred_at).toLocaleString(crLocale(),{timeZone:'Europe/Moscow'})+' · ';when.append(crText(r.actor_id?'Signed-in administrator':r.actor_role==='service_role'?'Server / bot':'Database operation'));
  const k=r.record_key||{},student=reportRoster.find(s=>s.id===k.student_id||(r.table_name==='students'&&s.id===k.id)),subject=reportSubjects.find(s=>s.id===k.subject_id||(r.table_name==='subjects'&&s.id===k.id));
  const identity=document.createElement('p');identity.textContent=[student?.name,subject?.name,k.id||k.session_id].filter(Boolean).join(' · ');
  const changes=document.createElement('p');changes.append(crText('Changed fields'),document.createTextNode(': '+(r.changed_fields||[]).join(', ')));
  box.append(strong,when,identity,changes);
  if(r.previous_attendance_status||r.new_attendance_status){const p=document.createElement('p');p.append(crText(r.previous_attendance_status||'Not recorded'),document.createTextNode(' → '),crText(r.new_attendance_status||'Not recorded'));box.append(p)}
  if(r.reversal_of)box.append(crLabel(document.createElement('p'),'Attendance undo recorded.'));
  if(r.table_name==='attendance'&&r.operation==='UPDATE'&&r.new_attendance_revision&&!r.reversal_of&&r.previous_attendance_status&&r.previous_attendance_status!==r.new_attendance_status){const b=crLabel(document.createElement('button'),'Undo attendance change');b.type='button';b.onclick=async()=>{if(busy||!token||!confirm(crT('Undo this attendance change? Newer changes cannot be overwritten.')))return;const gen=generation,auth=token;b.disabled=true;busy=true;try{const id=await request('/rest/v1/rpc/cr_undo_activity_attendance',{method:'POST',body:JSON.stringify({p_event:r.id})});if(!active(gen,auth))return;if(typeof id!=='string')throw Error('Undo not confirmed.');clearAnalytics();refreshToday();busy=false;await load();}catch(e){if(active(gen,auth)){crLabel(status,e.message);b.disabled=false;}}finally{if(active(gen,auth))busy=false;}};box.append(b);}
  return box;
 }
 async function load(append=false){
  if(busy)return;if(!append)reset();if(!token||navigator.onLine===false){crLabel(status,'Sign in online to view activity.');return}
  const gen=generation,auth=token;busy=true;more.disabled=refresh.disabled=filter.disabled=true;crLabel(status,'Loading activity…');
  try{
   let path='/rest/v1/cr_admin_activity?select=id,occurred_at,actor_id,actor_role,table_name,operation,record_key,changed_fields,previous_attendance_status,new_attendance_status,new_attendance_revision,reversal_of&order=occurred_at.desc,id.desc&limit='+pageSize;
   if(Object.hasOwn(names,filter.value))path+='&table_name=eq.'+encodeURIComponent(filter.value);
   if(append&&cursor)path+='&or='+encodeURIComponent('(occurred_at.lt.'+cursor.occurred_at+',and(occurred_at.eq.'+cursor.occurred_at+',id.lt.'+cursor.id+'))');
   const data=await request(path);if(!active(gen,auth))return;if(!Array.isArray(data))throw Error('Activity history unavailable.');
   for(const r of data)list.append(card(r));cursor=data.at(-1)||cursor;more.hidden=data.length<pageSize;crLabel(status,list.children.length?'Activity history loaded.':'No activity recorded yet.');
  }catch(e){if(active(gen,auth))crLabel(status,e.message)}finally{if(active(gen,auth)){busy=false;more.disabled=refresh.disabled=filter.disabled=false}}
 }
 refresh.onclick=()=>load();filter.onchange=()=>load();more.onclick=()=>load(true);
 $('activityDetails').addEventListener('toggle',()=>{if($('activityDetails').open&&!list.children.length&&!busy)load()});
})();