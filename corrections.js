/* CR-only attendance correction workflow; no public student access. */
(()=>{
 const states=['Present','Absent','Late','Excused','Medical Leave'];
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a};
 const btn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
 const rpc=async(name,payload)=>{const id=await request('/rest/v1/rpc/'+name,{method:'POST',body:JSON.stringify(payload)});if(typeof id!=='string')throw Error(crT('Request not confirmed. Refresh first.'));return id};
 const when=v=>v?new Date(v).toLocaleString(typeof crLocale==='function'?crLocale():'en-GB',{timeZone:'Europe/Moscow'}):'—';
 const subjectName=(s)=>reportSubjects.find(x=>x.id===s?.subject_id)?.name||'Subject';
 const sessionLabel=s=>s?subjectName(s)+' · '+s.class_date+' · Class '+s.session_number:'Recorded class';
const uiPaths={info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v5m0-8h.01",check:"M21 11a9 9 0 1 1-5-7M8 11l4 4 9-9",history:"M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v6l4 2",inbox:"M4 4h16l2 10v5H2v-5L4 4zm-2 10h6l2 3h4l2-3h6",performance:"M3 3v18h18M8 16v-5m5 5V6m5 10v-8",tasks:"M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10",notices:"M3 11v4a2 2 0 0 0 2 2h3l3 5h3l-2-5 8 3V4L8 9H5a2 2 0 0 0-2 2zm5-2v8m12-6h2",schedule:"M5 5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2-3v6m10-6v6M3 11h18M7 15h2m4 0h2m-8 4h2",correction:"M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M15 5l4 4M10 15l1-5L19 2l4 4-8 8-5 1z",contact:"M21 11a9 9 0 0 1-9 9 9 9 0 0 1-4-.9L3 21l1.9-5A9 9 0 1 1 21 11z",subjects:"M3 3h5v18H3zM10 3h5v18h-5zM16 5l4-1 3 16-4 1zM4 7h3m4 0h3",pdf:"M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7",send:"M22 2 7 12l-5-3L22 2zm0 0-7 20-3-7L22 2M7 12l5 3",refresh:"M20 7a9 9 0 1 0 1 10M20 2v5h-5"};
function uiIcon(kind){if(!document.createElementNS)return el("span",undefined,"pd-ui-icon");const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","pd-ui-icon");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",uiPaths[kind]||uiPaths.performance);svg.append(p);return svg}

function enhanceCorrectionClassPicker(box,sel,eligible,data,valid){
 const dialog=el("dialog",undefined,"pd-class-dialog");
 if(typeof dialog.showModal!=="function")return;
 const trigger=el("button",undefined,"pd-class-trigger"),label=el("span",rtl("Select a class","Выберите занятие")),arrow=el("span","⌄","pd-class-trigger-arrow");
 trigger.type="button";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls","pdRecordedClassDialog");arrow.setAttribute("aria-hidden","true");trigger.append(label,arrow);
 dialog.id="pdRecordedClassDialog";dialog.setAttribute("aria-labelledby","pdRecordedClassTitle");
 const header=el("div",undefined,"pd-class-header"),title=el("strong",rtl("Select a Recorded Class","Выберите проведённое занятие")),close=el("button","×","pd-class-close");
 title.id="pdRecordedClassTitle";close.type="button";close.setAttribute("aria-label",rtl("Close class picker","Закрыть список занятий"));header.append(uiIcon("schedule"),title,close);
 const searchWrap=el("label",undefined,"pd-class-search-wrap"),search=el("input",undefined,"pd-class-search");search.type="search";search.placeholder=rtl("Search class…","Найти занятие…");search.setAttribute("aria-label",rtl("Search recorded classes","Поиск проведённых занятий"));search.autocomplete="off";searchWrap.append(el("span","⌕","pd-class-search-icon"),search);
 const list=el("div",undefined,"pd-class-list"),count=el("p",undefined,"pd-class-count");count.setAttribute("role","status");count.setAttribute("aria-live","polite");dialog.append(header,searchWrap,list,count);
 const timeRange=(session,subject)=>{
  const fmt=v=>typeof v==="string"&&/^\d{2}:\d{2}/.test(v)?v.slice(0,5):null;
  const direct=[fmt(session.start_time),fmt(session.end_time)];if(direct.every(Boolean))return direct.join(" – ");
  const norm=v=>String(v||"").trim().toLocaleLowerCase();
  const actual=(typeof scheduleRows!=='undefined'&&scheduleRows||[]).filter(r=>r.class_date===session.class_date&&[r.subject_en,r.subject_ru].some(n=>norm(n)&&norm(n)===norm(subject)));
  const recorded=data.sessions.filter(r=>r.class_date===session.class_date&&r.subject_id===session.subject_id);
  if(actual.length===1&&recorded.length===1){const range=[fmt(actual[0].start_time),fmt(actual[0].end_time)];if(range.every(Boolean))return range.join(" – ")}
  return "";
 };
 const statusStyle={Present:['pd-present'],Absent:['pd-absent'],Late:['pd-late'],Excused:['pd-excused'],'Medical Leave':['pd-medical'],'Not recorded':['pd-unrecorded']};
 const records=eligible.map(session=>{const subject=subjectName(session)||rtl("Subject","Предмет"),attendance=data.attendance.find(a=>a.session_id===session.id)?.status,meta=session.class_date+" · "+rtl("Class","Занятие")+" "+session.session_number,time=timeRange(session,subject);return {session,subject,attendance,meta,time,search:[subject,session.class_date,session.class_date,meta,attendance,crT(attendance),time].join(" ").toLocaleLowerCase()}});
 function draw(){
  list.replaceChildren();const words=search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean),found=records.filter(r=>words.every(w=>r.search.includes(w)));
  for(const r of found){const item=el("button",undefined,"pd-class-option"),copy=el("span",undefined,"pd-class-copy"),meta=el("span",undefined,"pd-class-meta"),conf=statusStyle[r.attendance]||statusStyle["Not recorded"],tag=el("span",undefined,"pd-class-status "+conf[0]);item.type="button";item.setAttribute("aria-pressed",String(sel.value===r.session.id));meta.append(uiIcon("schedule"),el("span",r.meta));copy.append(el("strong",r.subject),meta);if(r.time){const clock=el("span",undefined,"pd-class-meta");clock.append(el("span","◷","pd-class-clock"),el("span",r.time));copy.append(clock)}tag.append(el("i"),el("span",crT(r.attendance)));item.append(copy,tag);item.onclick=()=>{if(!valid())return;sel.value=r.session.id;sel.onchange();label.textContent=r.subject+" · "+r.meta;dialog.close();};list.append(item)}
  count.textContent=found.length?rtl(found.length+" recorded classes",found.length+" занятий"):rtl("No matching classes","Занятия не найдены");if(!found.length)list.append(el("p",rtl("No classes match your search.","Нет занятий по вашему запросу."),"pd-class-empty"));
 }
 search.oninput=draw;close.onclick=()=>dialog.close();dialog.onclose=()=>{trigger.setAttribute("aria-expanded","false");trigger.focus?.({preventScroll:true})};
 dialog.onclick=e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}};
 trigger.onclick=()=>{if(!valid())return;search.value="";draw();dialog.showModal();trigger.setAttribute("aria-expanded","true");close.focus?.({preventScroll:true})};
 sel.hidden=true;box.append(trigger,dialog);
}

 window.renderAttendanceCorrection=async(root,c,data,valid)=>{
   const panel=el('details',undefined,'preview-card pd-correction-panel pd-action-panel pd-action-correction');
   const summary=el('summary'),copy=el('span',undefined,'pd-action-copy');copy.append(el('strong',rtl('Record Correction Request','Запрос на исправление посещаемости')),el('small',rtl('Submit attendance correction for class record','Отправить запрос на исправление посещаемости')));summary.append(uiIcon('correction'),copy);panel.append(summary);
   const body=el('div',undefined,'pd-correction-body');panel.append(body);
   const titled=(tag,kind,text,cls)=>{const a=el(tag,undefined,cls);a.append(uiIcon(kind),el('span',text));return a};
   body.append(titled('div','info',rtl('CR Review Required','Требуется проверка старостой'),'pd-correction-review'),el('p',rtl('Choose a recorded class, select the correct status, and explain the mistake. CR must approve before attendance changes.','Выберите занятие, правильный статус и укажите причину. Изменения вступят в силу после проверки старостой.'),'pd-correction-intro'),el('small',rtl('Private admin preview · submits a real request on this student’s behalf.','Закрытый предпросмотр · реальный запрос от имени студента.'),'pd-admin-preview-note'));
   const select=el('select');select.id='adminCorrectionClass';select.setAttribute('aria-label',rtl('Recorded Class','Проведённое занятие'));
   const current=el('small',rtl('Select a class first','Сначала выберите занятие'),'pd-correction-current');current.setAttribute('role','status');
   const desired=el('select');desired.id='adminCorrectionStatus';
   const reason=el('textarea');reason.id='adminCorrectionReason';reason.rows=3;reason.maxLength=1500;reason.required=true;reason.placeholder=rtl('Explain the attendance mistake (e.g., technical error, arrived late, excused delay)…','Объясните ошибку посещаемости (например, техническая ошибка, опоздание, уважительная причина)…');
   const form=el('div',undefined,'pd-correction-form'),classField=el('div',undefined,'pd-correction-field'),classLabel=titled('label','schedule',rtl('Recorded Class','Проведённое занятие'),'pd-correction-label');classLabel.htmlFor=select.id;classField.append(classLabel,select);
   function eligible(){return data.sessions.filter(s=>data.attendance.some(a=>a.session_id===s.id&&states.includes(a.status)))}
   select.append(new Option(rtl('Select a class','Выберите занятие'),''));
   for(const a of data.attendance){if(!states.includes(a.status))continue;const s=data.sessions.find(x=>x.id===a.session_id);if(s)select.append(new Option(sessionLabel(s)+' · '+crT(a.status),a.session_id))}
   select.onchange=()=>{const a=data.attendance.find(x=>x.session_id===select.value);current.textContent=a?rtl('Current status: ','Текущий статус: ')+crT(a.status):rtl('Select a class first','Сначала выберите занятие');desired.replaceChildren(new Option(rtl('Select correct status','Выберите правильный статус'),''),...(a?states.filter(x=>x!==a.status).map(x=>new Option(crT(x),x)):[]));desired.value=a?.status==='Absent'?'Present':'';desired.disabled=!a};
   select.onchange();enhanceCorrectionClassPicker(classField,select,eligible(),data,valid);const trigger=classField.querySelector('.pd-class-trigger');if(trigger){trigger.id='adminCorrectionClassTrigger';classLabel.htmlFor=trigger.id}classField.append(current);form.append(classField);
   const field=(kind,text,input)=>{const a=el('div',undefined,'pd-correction-field'),l=titled('label',kind,text,'pd-correction-label');l.htmlFor=input.id;a.append(l,input);return a};
   form.append(field('check',rtl('Requested Status','Запрашиваемый статус'),desired),field('correction',rtl('Reason / Explanation (required)','Причина / пояснение (обязательно)'),reason));
   const status=el('p','','pd-meta');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
   const history=el('div',undefined,'pd-correction-history'),heading=titled('h3','history',rtl('Correction history','История запросов'),'pd-correction-history-title'),items=el('div',undefined,'pd-correction-items');history.append(heading,items);
   let pending=new Set();
   async function load(){
     const rows=await readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at.desc,id');
     if(!valid())return;pending=new Set(rows.filter(r=>r.decision==='Pending').map(r=>r.session_id));heading.lastChild.textContent=rtl('Correction history','История запросов')+' · '+rows.filter(r=>r.decision==='Pending').length+' '+crT('Pending');items.replaceChildren();if(!rows.length)items.append(titled('div','inbox',rtl('No correction requests yet.','Запросов пока нет.'),'pd-correction-empty'));
     for(const r of rows){const a=el('article',undefined,'resource-item');a.append(el('strong',crT(r.decision)+' · '+crT(r.old_status)+' → '+crT(r.requested_status)),el('small',sessionLabel(data.sessions.find(s=>s.id===r.session_id))),el('p',r.reason),el('small',crT('Requested: ')+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small',crT('Reversal of an approved correction')));if(r.decision_note)a.append(el('p','CR: '+r.decision_note));items.append(a)}
   }
   const save=btn('',async()=>{
     if(!valid()||save.disabled||navigator.onLine===false)return;
     const a=data.attendance.find(x=>x.session_id===select.value);
     if(!a||!states.includes(desired.value)||a.status===desired.value||!reason.value.trim()){status.textContent=crT('Select the class, requested status and reason.');return}
     if(pending.has(select.value)){status.textContent=rtl('A correction for this class is already pending.','Запрос для этого занятия уже ожидает проверки.');return}
     save.disabled=true;
     try{await rpc('request_cr_attendance_correction',{p_session:select.value,p_student:c.student,p_requested:desired.value,p_reason:reason.value.trim()});if(valid()){reason.value='';pending.add(select.value);status.textContent=crT('Pending admin review. Attendance unchanged.');await load()}}catch(e){if(valid())status.textContent=crT(e.message)}finally{if(valid())save.disabled=false}
   });save.className='pd-correction-send';save.append(uiIcon('send'),el('span',rtl('Send correction request','Отправить запрос на исправление')));form.append(save,status);body.append(form,history);root.append(panel);
   try{await load()}catch(e){if(valid())status.textContent=crT(e.message)}
 };
 let gen=0,refreshing=false,fingerprint='',lastAuth='',reviewBusy=false;const root=$('correctionList'),status=$('correctionStatus'),filter=$('correctionFilter'),badge=$('correctionPendingCount');
 const rtl=(en,ru)=>typeof crLocale==='function'&&String(crLocale()).startsWith('ru')?ru:en;
 const accessible=()=>!!token&&navigator.onLine!==false&&!$('workspace').hidden;
 const visible=()=>accessible()&&!$('correctionInbox').hidden;
 const setBadge=n=>{if(badge)badge.textContent=n===null?rtl('Connect online to check requests','Подключитесь для проверки запросов'):n+' '+rtl('pending requests','ожидающих запросов')};
 window.clearCorrectionInbox=()=>{gen++;refreshing=false;reviewBusy=false;fingerprint='';lastAuth='';root.replaceChildren();status.textContent='';setBadge(null)};
 async function updateCount(){
   const auth=token;if(!accessible()){setBadge(null);return}
   try{const rows=await readAll('/rest/v1/cr_attendance_corrections?select=id&semester_no=eq.3&decision=eq.Pending&order=id');if(auth===token&&accessible())setBadge(rows.length)}catch{if(auth===token)setBadge(null)}
 }
 window.openCorrectionInbox=async(force=true)=>{
   if(refreshing||reviewBusy)return;
   if(!visible()){status.textContent=crT('Sign in online to review corrections.');return}
   const auth=token,n=++gen;refreshing=true;
   if(lastAuth!==auth){root.replaceChildren();fingerprint='';lastAuth=auth}
   const valid=()=>gen===n&&!!token&&token===auth&&visible();
   if(!root.childElementCount)status.textContent=crT('Loading requests…');
   try{
     const [rows,sessions]=await Promise.all([readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3&order=created_at.desc,id'),readAll('/rest/v1/sessions?select=id,subject_id,class_date,session_number&semester_no=eq.3&order=class_date,id')]);if(!valid())return;
     const pending=rows.filter(x=>x.decision==='Pending').length;setBadge(pending);
     status.textContent=pending+' '+rtl('pending','ожидают')+' · '+rows.length+' '+rtl('total','всего')+' · '+rtl('Updated: ','Обновлено: ')+when(new Date());
     const next=JSON.stringify([filter.value,rows,sessions]);if(!force&&fingerprint===next)return;
     // Keep the CR's unsaved review notes during refresh.
     const drafts=new Map([...root.querySelectorAll('textarea[data-correction-id]')].map(e=>[e.dataset.correctionId,e.value]));
     if(!force&&root.contains(document.activeElement))return;
     fingerprint=next;root.replaceChildren();
     const undone=new Set(rows.filter(x=>x.undo_of).map(x=>x.undo_of));
     const shown=rows.filter(x=>filter.value==='All'||x.decision==='Pending');
     if(!shown.length)root.append(el('p',crT('No correction requests in this view.'),'muted'));
     for(const r of shown){const a=el('article',undefined,'resource-item pd-admin-review-card'),name=reportRoster.find(x=>x.id===r.student_id)?.name||'Student';
       const heading=el('div',undefined,'pd-admin-review-heading');heading.append(el('strong',name),el('span',crT(r.decision),'pd-admin-decision pd-decision-'+r.decision.toLowerCase()));a.append(heading,el('small',sessionLabel(sessions.find(s=>s.id===r.session_id))),el('strong',crT(r.old_status)+' → '+crT(r.requested_status),'pd-admin-transition'),el('p',r.reason),el('small',crT('Requested: ')+when(r.created_at)+(r.decided_at?' · Reviewed: '+when(r.decided_at):'')));if(r.undo_of)a.append(el('small',crT('Approved reversal')));else if(undone.has(r.id))a.append(el('small',crT('Reversed · history retained')));
       if(r.decision_note)a.append(el('p','CR: '+r.decision_note));
       if(r.decision==='Pending'){const note=el('textarea');note.maxLength=1500;note.rows=2;note.dataset.correctionId=r.id;note.value=drafts.get(r.id)||'';note.placeholder=crT('Review note (required for rejection)');note.setAttribute('aria-label',crT('Review note'));const row=el('div',undefined,'row');
         const decide=decision=>async()=>{if(auth!==token||!visible()||reviewBusy)return;if(decision==='Rejected'&&!note.value.trim()){status.textContent=crT('Enter the rejection reason.');return}if(!confirm(crT(decision==='Approved'?'Approve and update official attendance?':'Reject this request?')))return;
           gen++;refreshing=false;reviewBusy=true;for(const b of row.querySelectorAll('button'))b.disabled=true;try{await rpc('decide_cr_attendance_correction',{p_request:r.id,p_decision:decision,p_note:note.value.trim()});reviewBusy=false;if(auth===token&&visible())await openCorrectionInbox()}catch(e){if(auth===token&&visible()){status.textContent=crT(e.message);for(const b of row.querySelectorAll('button'))b.disabled=false}}finally{reviewBusy=false}
         };const approve=btn(crT('Approve & update'),decide('Approved')),reject=btn(crT('Reject'),decide('Rejected'));approve.className='pd-admin-approve';reject.className='pd-admin-reject';row.append(approve,reject);a.append(note,row)
       }else if(r.decision==='Approved'&&r.approved_revision&&!r.undo_of&&!undone.has(r.id)){
         const reason=el('textarea');reason.rows=2;reason.maxLength=1500;reason.placeholder=crT('Reason for undo');reason.setAttribute('aria-label',crT('Reason for undo'));
         const undo=btn(crT('Undo correction'),async()=>{if(auth!==token||!visible()||undo.disabled||reviewBusy)return;if(!reason.value.trim()){status.textContent=crT('Enter the reason for undo.');return}if(!confirm(crT('Reverse this approval? The original request stays in history. Newer edits will not be overwritten.')))return;
          gen++;refreshing=false;reviewBusy=true;undo.disabled=true;try{await rpc('undo_cr_attendance_correction',{p_request:r.id,p_note:reason.value.trim()});reviewBusy=false;if(auth===token&&visible())await openCorrectionInbox()}catch(e){if(auth===token&&visible()){status.textContent=crT(e.message);undo.disabled=false}}finally{reviewBusy=false}
         });a.append(el('small',crT('Undo is allowed only if attendance is unchanged since approval.')),reason,undo);
       }
       root.append(a)
     }
   }catch(e){if(valid())status.textContent=rtl('Refresh failed. Showing last loaded requests. ','Ошибка обновления. Показаны последние запросы. ')+crT(e.message)}finally{if(gen===n)refreshing=false}
 };
 $('quickCorrections').onclick=()=>showTab('Corrections');$('correctionRefresh').onclick=()=>openCorrectionInbox();filter.onchange=()=>openCorrectionInbox();
 const oldShow=window.showTab;window.showTab=tab=>{const out=oldShow(tab);if(tab==='Home')updateCount();return out};
 const auto=()=>{if(!accessible()||document.hidden)return;if(visible())openCorrectionInbox(false);else if(!$('homePanel').hidden)updateCount()};
 window.addEventListener('focus',auto);window.addEventListener('online',auto);document.addEventListener('visibilitychange',auto);setInterval(auto,30000);
 window.addEventListener('offline',()=>{clearCorrectionInbox();status.textContent=crT('Connect online to review corrections.')});
})();
