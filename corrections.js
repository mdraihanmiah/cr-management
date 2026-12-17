/* CR-only attendance correction workflow; no public student access. */
(()=>{
 const states=['Present','Absent','Late','Excused','Medical Leave'];
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a};
 const btn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
 const rpc=async(name,payload)=>{const id=await request('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(payload)});if(typeof id!=='string')throw Error('Request not confirmed. Refresh first.');return id};
 const when=v=>v?new Date(v).toLocaleString(typeof crLocale==='function'?crLocale():'en-GB',{timeZone:'Europe/Moscow'}):'—';
 const subjectName=(s)=>reportSubjects.find(x=>x.id===s?.subject_id)?.name||'Subject';
 const sessionLabel=s=>s?subjectName(s)+' · '+s.class_date+' · Class '+s.session_number:'Recorded class';
 window.renderAttendanceCorrection=async(root,c,data,valid)=>{
   const panel=el('details',undefined,'preview-card');panel.append(el('summary','Record Correction Request'));
   const select=el('select');select.setAttribute('aria-label','Choose attendance record');
   select.append(new Option('Choose attendance record',''));
   for(const a of data.attendance){const s=data.sessions.find(x=>x.id===a.session_id);select.append(new Option(sessionLabel(s)+' · '+a.status,a.session_id))}
   const current=el('small','Select an existing recorded class');
   const desired=el('select');desired.setAttribute('aria-label','Requested status');
   const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.placeholder='Briefly explain the correction';reason.setAttribute('aria-label','Correction reason');
   select.onchange=()=>{const a=data.attendance.find(x=>x.session_id===select.value);current.textContent=a?'Current record: '+a.status:'Select an existing recorded class';desired.replaceChildren(new Option('Requested status',''),...states.filter(x=>x!==a?.status).map(x=>new Option(x,x)))};
   select.onchange();
   const status=el('p','','muted');status.setAttribute('role','status');
   const history=el('div',undefined,'resource-list');
   async function load(){
     const rows=await readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at.desc,id');
     if(!valid())return;history.replaceChildren();if(!rows.length)history.append(el('small','No correction requests yet.'));
     for(const r of rows){const a=el('article',undefined,'resource-item');a.append(el('strong',r.decision+' · '+r.old_status+' → '+r.requested_status),el('small',sessionLabel(data.sessions.find(s=>s.id===r.session_id))),el('p',r.reason),el('small','Requested: '+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small','Reversal of an approved correction'));if(r.decision_note)a.append(el('p','CR: '+r.decision_note));history.append(a)}
   }
   const save=btn('Save correction request',async()=>{
     if(!valid()||save.disabled||navigator.onLine===false)return;
     if(!select.value||!desired.value||!reason.value.trim()){status.textContent='Select the class, requested status and reason.';return}
     save.disabled=true;
     try{await rpc('request_cr_attendance_correction',{p_session:select.value,p_student:c.student,p_requested:desired.value,p_reason:reason.value.trim()});if(valid()){reason.value='';status.textContent='Pending admin review. Attendance unchanged.';await load()}}catch(e){if(valid())status.textContent=e.message}finally{if(valid())save.disabled=false}
   });
   panel.append(el('small','Private admin preview · record a real request on behalf of this student.'),select,current,desired,reason,save,status,el('strong','Correction history'),history,el('small','Group presentation corrections are not yet enabled.'));root.append(panel);
   try{await load()}catch(e){if(valid())status.textContent=e.message}
 };
 let gen=0;const root=$('correctionList'),status=$('correctionStatus'),filter=$('correctionFilter');
 window.clearCorrectionInbox=()=>{gen++;root.replaceChildren();status.textContent=''};
 window.openCorrectionInbox=async()=>{
   const n=++gen,auth=token;root.replaceChildren();status.textContent='';
   const valid=()=>gen===n&&!!token&&token===auth&&navigator.onLine!==false&&!$('correctionInbox').hidden;
   if(!token||navigator.onLine===false){status.textContent='Sign in online to review corrections.';return}
   status.textContent='Loading requests…';
   try{
     const [rows,sessions]=await Promise.all([readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&order=created_at.desc,id'),readAll('/rest/v1/sessions?select=id,subject_id,class_date,session_number&semester_no=eq.3&order=class_date,id')]);if(!valid())return;
     status.textContent=rows.filter(x=>x.decision==='Pending').length+' pending · '+rows.length+' total';
     const undone=new Set(rows.filter(x=>x.undo_of).map(x=>x.undo_of));
     const shown=rows.filter(x=>filter.value==='All'||x.decision==='Pending');
     if(!shown.length)root.append(el('p','No correction requests in this view.','muted'));
     for(const r of shown){const a=el('article',undefined,'resource-item'),name=reportRoster.find(x=>x.id===r.student_id)?.name||'Student';
       a.append(el('strong',name+' · '+r.decision),el('small',sessionLabel(sessions.find(s=>s.id===r.session_id))),el('strong',r.old_status+' → '+r.requested_status),el('p',r.reason),el('small','Requested: '+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small','Approved reversal'));else if(undone.has(r.id))a.append(el('small','Reversed · history retained'));
       if(r.decision_note)a.append(el('p','CR: '+r.decision_note));
       if(r.decision==='Pending'){const note=el('textarea');note.maxLength=1500;note.rows=2;note.placeholder='Review note (required for rejection)';note.setAttribute('aria-label','Review note');const row=el('div',undefined,'row');
         const decide=decision=>async()=>{if(!valid())return;if(decision==='Rejected'&&!note.value.trim()){status.textContent='Enter the rejection reason.';return}if(!confirm(decision==='Approved'?'Approve and update official attendance?':'Reject this request?'))return;
           for(const b of row.querySelectorAll('button'))b.disabled=true;try{await rpc('decide_cr_attendance_correction',{p_request:r.id,p_decision:decision,p_note:note.value.trim()});if(valid())await openCorrectionInbox()}catch(e){if(valid()){status.textContent=e.message;for(const b of row.querySelectorAll('button'))b.disabled=false}}
         };row.append(btn('Approve & update',decide('Approved')),btn('Reject',decide('Rejected')));a.append(note,row)
       }else if(r.decision==='Approved'&&r.approved_revision&&!r.undo_of&&!undone.has(r.id)){
         const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.placeholder='Reason for undo';reason.setAttribute('aria-label','Reason for undo');
         const undo=btn('Undo correction',async()=>{if(!valid()||undo.disabled)return;if(!reason.value.trim()){status.textContent='Enter the reason for undo.';return}if(!confirm('Reverse this approval? The original request stays in history. Newer edits will not be overwritten.'))return;
          undo.disabled=true;try{await rpc('undo_cr_attendance_correction',{p_request:r.id,p_note:reason.value.trim()});if(valid())await openCorrectionInbox()}catch(e){if(valid()){status.textContent=e.message;undo.disabled=false}}
         });a.append(el('small','Undo is allowed only if attendance is unchanged since approval.'),reason,undo);
       }
       root.append(a)
     }
   }catch(e){if(valid())status.textContent=e.message}
 };
 $('quickCorrections').onclick=()=>showTab('Corrections');$('correctionRefresh').onclick=()=>openCorrectionInbox();filter.onchange=()=>openCorrectionInbox();
 window.addEventListener('offline',()=>{clearCorrectionInbox();status.textContent='Connect online to review corrections.'});
})();
