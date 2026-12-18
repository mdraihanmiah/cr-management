/* Read-only data quality check. Does not infer absence, change marks, or open access. */
(()=>{
 const status=$('healthStatus'),results=$('healthResults'),button=$('healthRefresh'),details=$('healthDetails');
 let generation=0,busy=false;
 const reset=()=>{generation++;busy=false;results.replaceChildren();status.replaceChildren();button.disabled=false};
 const prior=window.clearPrivateSetup;window.clearPrivateSetup=()=>{prior();reset()};
 $('logout').addEventListener('click',reset,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 const el=(tag,source)=>crLabel(document.createElement(tag),source);
 async function load(){
  if(busy)return;reset();if(!token||navigator.onLine===false){crLabel(status,'Sign in online to check data quality.');return}
  const gen=generation,auth=token;busy=true;button.disabled=true;crLabel(status,'Checking saved records…');
  try{
   const h=await request('/rest/v1/rpc/cr_backlog_health',{method:'POST',body:'{}'});
   if(!active(gen,auth))return;
   if(!h||!Array.isArray(h.missing_marks)||!Array.isArray(h.unknown_requirements))throw Error('Data quality check not confirmed.');
   const metrics=[['Students',h.students],['Subjects',h.subjects],['Classes',h.sessions],['Attendance records',h.attendance],['Presentations',h.presentations],['Group presentations',h.group_presentations],['Group record mismatches',h.group_mismatch],['Unassigned attendance records',h.unassigned_attendance],['Unassigned presentation records',h.unassigned_presentations]];
   for(const [label,value] of metrics){const p=document.createElement('p');p.append(crText(label),document.createTextNode(': '+String(value)));results.append(p)}
   results.append(el('h3','Classes with unrecorded attendance'));
   if(!h.missing_marks.length)results.append(el('p','No missing marks in saved classes.'));
   for(const s of h.missing_marks){const p=document.createElement('p');p.textContent=(reportSubjects.find(x=>x.id===s.subject_id)?.name||s.subject_id)+' · '+s.class_date+' / '+s.session_number+' — '+s.missing+' ';p.append(crText('unrecorded marks'));results.append(p)}
   results.append(el('h3','Presentation requirements not configured'));
   if(!h.unknown_requirements.length)results.append(el('p','All tracked subject requirements configured.'));
   for(const id of h.unknown_requirements){const p=document.createElement('p');p.textContent=reportSubjects.find(x=>x.id===id)?.name||id;results.append(p)}
   crLabel(status,'Data quality check complete. No records changed.');
  }catch(e){if(active(gen,auth))crLabel(status,e.message)}finally{if(active(gen,auth)){busy=false;button.disabled=false}}
 }
 button.onclick=load;details.addEventListener('toggle',()=>{if(details.open)load()});
})();