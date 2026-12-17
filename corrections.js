/* CR-only attendance correction workflow; no public student access. */
(()=>{
 const states=['Present','Absent','Late','Excused','Medical Leave'];
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a};
 const btn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
 const rpc=async(name,payload)=>{const id=await request('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(payload)});if(typeof id!=='string')throw Error(crT('Request not confirmed. Refresh first.'));return id};
 const when=v=>v?new Date(v).toLocaleString(typeof crLocale==='function'?crLocale():'en-GB',{timeZone:'Europe/Moscow'}):'—';
 const subjectName=(s)=>reportSubjects.find(x=>x.id===s?.subject_id)?.name||'Subject';
 const sessionLabel=s=>s?subjectName(s)+' · '+s.class_date+' · Class '+s.session_number:'Recorded class';
 window.renderAttendanceCorrection=async(root,c,data,valid)=>{
   const panel=el('details',undefined,'preview-card');panel.append(el('summary',crT('Record Correction Request')));
   const select=el('select');select.setAttribute('aria-label',crT('Choose attendance record'));
   select.append(new Option(crT('Choose attendance record'),''));
   for(const a of data.attendance){const s=data.sessions.find(x=>x.id===a.session_id);select.append(new Option(sessionLabel(s)+' · '+crT(a.status),a.session_id))}
   const current=el('small',crT('Select an existing recorded class'));
   const desired=el('select');desired.setAttribute('aria-label',crT('Requested status'));
   const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.placeholder=crT('Briefly explain the correction');reason.setAttribute('aria-label',crT('Correction reason'));
   select.onchange=()=>{const a=data.attendance.find(x=>x.session_id===select.value);current.textContent=a?crT('Current record: ')+crT(a.status):crT('Select an existing recorded class');desired.replaceChildren(new Option(crT('Requested status'),''),...states.filter(x=>x!==a?.status).map(x=>new Option(crT(x),x)))};
   select.onchange();
   const status=el('p','','muted');status.setAttribute('role','status');
   const history=el('div',undefined,'resource-list');
   async function load(){
     const rows=await readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at.desc,id');
     if(!valid())return;history.replaceChildren();if(!rows.length)history.append(el('small',crT('No correction requests yet.')));
     for(const r of rows){const a=el('article',undefined,'resource-item');a.append(el('strong',crT(r.decision)+' · '+crT(r.old_status)+' → '+crT(r.requested_status)),el('small',sessionLabel(data.sessions.find(s=>s.id===r.session_id))),el('p',r.reason),el('small',crT('Requested: ')+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small',crT('Reversal of an approved correction')));if(r.decision_note)a.append(el('p','CR: '+r.decision_note));history.append(a)}
   }
   const save=btn(crT('Save correction request'),async()=>{
     if(!valid()||save.disabled||navigator.onLine===false)return;
     if(!select.value||!desired.value||!reason.value.trim()){status.textContent=crT('Select the class, requested status and reason.');return}
     save.disabled=true;
     try{await rpc('request_cr_attendance_correction',{p_session:select.value,p_student:c.student,p_requested:desired.value,p_reason:reason.value.trim()});if(valid()){reason.value='';status.textContent=crT('Pending admin review. Attendance unchanged.');await load()}}catch(e){if(valid())status.textContent=crT(e.message)}finally{if(valid())save.disabled=false}
   });
   panel.append(el('small',crT('Private admin preview · record a real request on behalf of this student.')),select,current,desired,reason,save,status,el('strong',crT('Correction history')),history,el('small',crT('Group presentation corrections are not yet enabled.')));root.append(panel);
   try{await load()}catch(e){if(valid())status.textContent=crT(e.message)}
 };
 let gen=0;const root=$('correctionList'),status=$('correctionStatus'),filter=$('correctionFilter');
 window.clearCorrectionInbox=()=>{gen++;root.replaceChildren();status.textContent=''};
 window.openCorrectionInbox=async()=>{
   const n=++gen,auth=token;root.replaceChildren();status.textContent='';
   const valid=()=>gen===n&&!!token&&token===auth&&navigator.onLine!==false&&!$('correctionInbox').hidden;
   if(!token||navigator.onLine===false){status.textContent=crT('Sign in online to review corrections.');return}
   status.textContent=crT('Loading requests…');
   try{
     const [rows,sessions]=await Promise.all([readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&order=created_at.desc,id'),readAll('/rest/v1/sessions?select=id,subject_id,class_date,session_number&semester_no=eq.3&order=class_date,id')]);if(!valid())return;
     status.textContent=rows.filter(x=>x.decision==='Pending').length+' pending · '+rows.length+' total';
     const undone=new Set(rows.filter(x=>x.undo_of).map(x=>x.undo_of));
     const shown=rows.filter(x=>filter.value==='All'||x.decision==='Pending');
     if(!shown.length)root.append(el('p',crT('No correction requests in this view.'),'muted'));
     for(const r of shown){const a=el('article',undefined,'resource-item'),name=reportRoster.find(x=>x.id===r.student_id)?.name||'Student';
       a.append(el('strong',name+' · '+crT(r.decision)),el('small',sessionLabel(sessions.find(s=>s.id===r.session_id))),el('strong',crT(r.old_status)+' → '+crT(r.requested_status)),el('p',r.reason),el('small',crT('Requested: ')+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small',crT('Approved reversal')));else if(undone.has(r.id))a.append(el('small',crT('Reversed · history retained')));
       if(r.decision_note)a.append(el('p','CR: '+r.decision_note));
       if(r.decision==='Pending'){const note=el('textarea');note.maxLength=1500;note.rows=2;note.placeholder=crT('Review note (required for rejection)');note.setAttribute('aria-label',crT('Review note'));const row=el('div',undefined,'row');
         const decide=decision=>async()=>{if(!valid())return;if(decision==='Rejected'&&!note.value.trim()){status.textContent=crT('Enter the rejection reason.');return}if(!confirm(crT(decision==='Approved'?'Approve and update official attendance?':'Reject this request?')))return;
           for(const b of row.querySelectorAll('button'))b.disabled=true;try{await rpc('decide_cr_attendance_correction',{p_request:r.id,p_decision:decision,p_note:note.value.trim()});if(valid())await openCorrectionInbox()}catch(e){if(valid()){status.textContent=crT(e.message);for(const b of row.querySelectorAll('button'))b.disabled=false}}
         };row.append(btn(crT('Approve & update'),decide('Approved')),btn(crT('Reject'),decide('Rejected')));a.append(note,row)
       }else if(r.decision==='Approved'&&r.approved_revision&&!r.undo_of&&!undone.has(r.id)){
         const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.placeholder=crT('Reason for undo');reason.setAttribute('aria-label',crT('Reason for undo'));
         const undo=btn(crT('Undo correction'),async()=>{if(!valid()||undo.disabled)return;if(!reason.value.trim()){status.textContent=crT('Enter the reason for undo.');return}if(!confirm(crT('Reverse this approval? The original request stays in history. Newer edits will not be overwritten.')))return;
          undo.disabled=true;try{await rpc('undo_cr_attendance_correction',{p_request:r.id,p_note:reason.value.trim()});if(valid())await openCorrectionInbox()}catch(e){if(valid()){status.textContent=crT(e.message);undo.disabled=false}}
         });a.append(el('small',crT('Undo is allowed only if attendance is unchanged since approval.')),reason,undo);
       }
       root.append(a)
     }
   }catch(e){if(valid())status.textContent=crT(e.message)}
 };
 $('quickCorrections').onclick=()=>showTab('Corrections');$('correctionRefresh').onclick=()=>openCorrectionInbox();filter.onchange=()=>openCorrectionInbox();
 window.addEventListener('offline',()=>{clearCorrectionInbox();status.textContent=crT('Connect online to review corrections.')});
})();
