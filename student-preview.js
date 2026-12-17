/* Admin-only read-only student dashboard preview. No student access or sending. */
(()=>{
 const root=$('previewContent'),status=$('previewStatus'),tabs=$('previewTabs'),select=$('previewStudent');
 const initialTab=new URLSearchParams(location.search).get('tab');
 let view=['performance','tasks','notices'].includes(initialTab)?initialTab:'performance',generation=0,reportCache=null,previewDate=moscowDay();
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const authOk=()=>!!token&&navigator.onLine!==false;
 const context=()=>({gen:generation,auth:token,student:select.value});
 const valid=c=>c.gen===generation&&c.auth===token&&!!token&&c.student===select.value;
 const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b};
 const card=(title,lines=[],body='')=>{const c=node('article',undefined,'preview-card');c.append(node('strong',title));for(const line of lines)if(line)c.append(node('small',line));if(body)c.append(node('p',body));return c};
 const say=s=>{status.textContent=s};
 const empty=s=>root.append(node('p',s,'muted'));
 const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
 const link=(x,label)=>{const href=safeUrl(x);if(!href)return null;const a=node('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
 const norm=s=>String(s||'').trim().toLowerCase();
 const allSubjects=()=>{const map=new Map();for(const s of reportSubjects)map.set(norm(s.name),{name:s.name,teachers:new Set(s.teacher?[s.teacher]:[]),tracked:true,id:s.id});for(const s of scheduleRows||[]){const k=norm(s.subject_en);if(!k)continue;if(!map.has(k))map.set(k,{name:s.subject_en,teachers:new Set(),tracked:false});if(s.teacher)map.get(k).teachers.add(s.teacher)}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));};
 const calc=rows=>{const attended=rows.filter(a=>a.status==='Present'||a.status==='Late').length,absent=rows.filter(a=>a.status==='Absent').length,excluded=rows.filter(a=>a.status==='Excused'||a.status==='Medical Leave').length,eligible=attended+absent;return {attended,absent,excluded,eligible,percent:eligible?Math.round(attended/eligible*100)+'%':'Not recorded'}};
 async function records(c){
   if(reportCache?.student===c.student)return reportCache;
   const sessions=await readAll('/rest/v1/sessions?select=id,subject_id,class_date,session_number&semester_no=eq.3&order=class_date,session_number,id');
   const attendance=[],presentations=[];
   for(let i=0;i<sessions.length;i+=40){const ids=sessions.slice(i,i+40).map(x=>x.id).join(',');const [a,p]=await Promise.all([readAll('/rest/v1/attendance?select=id,session_id,status&student_id=eq.'+encodeURIComponent(c.student)+'&session_id=in.('+ids+')&order=id'),readAll('/rest/v1/presentations?select=id,session_id,topic&student_id=eq.'+encodeURIComponent(c.student)+'&session_id=in.('+ids+')&order=id')]);attendance.push(...a);presentations.push(...p);}
   const data={student:c.student,sessions,attendance,presentations};if(valid(c))reportCache=data;return data;
 }
 async function performance(c){
   const [data,requirements]=await Promise.all([records(c),readAll('/rest/v1/cr_presentation_requirements?select=subject_id,required_count,due_on&semester_no=eq.3&order=subject_id')]);if(!valid(c))return;
   const total=calc(data.attendance),kpi=node('div',undefined,'preview-kpis');
   for(const [name,value] of [['Attendance',total.percent],['Presentations recorded',data.presentations.length]]){const box=node('div');box.append(node('strong',String(value)),node('small',name));kpi.append(box)}root.append(kpi);
   root.append(node('p','Present and Late count as attended. Excused and Medical Leave are excluded. Requirements are shown only when confirmed by the CR.','muted'));
   if(typeof renderAttendanceCorrection==='function')await renderAttendanceCorrection(root,c,data,()=>valid(c));if(!valid(c))return;
   for(const s of reportSubjects){const ids=new Set(data.sessions.filter(x=>x.subject_id===s.id).map(x=>x.id)),a=data.attendance.filter(x=>ids.has(x.session_id)),p=data.presentations.filter(x=>ids.has(x.session_id)),stats=calc(a),req=requirements.find(r=>r.subject_id===s.id),detail=req?' / '+req.required_count+' · '+Math.max(0,req.required_count-p.length)+' pending'+(req.due_on?' · Due '+req.due_on:''):' · Requirement not set';root.append(card(s.name,['Attendance: '+stats.percent,'Attended '+stats.attended+' · Absent '+stats.absent+' · Excluded '+stats.excluded,'Presentations: '+p.length+detail]));
     const history=node('details'),head=node('summary','Class history');history.append(head);const relevant=data.sessions.filter(x=>ids.has(x.id));if(!relevant.length)history.append(node('p','No recorded sessions.','muted'));else for(const x of relevant){const att=a.find(q=>q.session_id===x.id);const topics=p.filter(q=>q.session_id===x.id).map(q=>q.topic).filter(Boolean);history.append(node('p',x.class_date+' · Class '+x.session_number+' · '+(att?.status||'Attendance not recorded')+' · '+(topics.length?topics.join('; '):'No presentations recorded')))}root.lastChild.append(history);
   }
   if(!reportSubjects.length)empty('No tracked subjects.');
   const rep=node('details',undefined,'preview-card');rep.append(node('summary','Personal Academic Report'),button('Download CSV',()=>exportReport(c)));root.append(rep);say('Saved records only · selected student.');
 }
 function schedule(profiles=[]){
   if(!Array.isArray(scheduleRows)){empty('Schedule is unavailable. Sign in online to load it.');return;}
   const tools=node('div',undefined,'row'),date=node('input');date.type='date';date.value=previewDate;date.setAttribute('aria-label','Class date');date.onchange=()=>{previewDate=date.value;render()};tools.append(date,button('Next class',()=>{const n=scheduleRows.filter(s=>s.class_date>=moscowDay()).sort((a,b)=>(a.class_date+a.start_time).localeCompare(b.class_date+b.start_time))[0];if(n){previewDate=n.class_date;render()}else say('No upcoming class in the imported schedule.') }));root.append(tools);
   const list=scheduleRows.filter(x=>x.class_date===previewDate).sort((a,b)=>a.start_time.localeCompare(b.start_time));
   if(!list.length)empty('No classes in the imported schedule for this date.');
   for(const x of list){const c=card(x.subject_en,[x.start_time.slice(0,5)+' – '+x.end_time.slice(0,5)+' · '+x.class_type,x.location]);const matched=profiles.filter(p=>String(x.teacher||'').split(',').map(s=>s.trim()).includes(p.full_name));if(matched.length){for(const p of matched)c.append(button(p.display_name||p.full_name,()=>{const outer=$('professorDirectory');const detail=$('professor-'+p.id);if(outer&&detail){outer.open=true;detail.open=true;detail.scrollIntoView({behavior:'smooth',block:'nearest'});}}));}else if(x.teacher)c.append(node('small',x.teacher));const a=link(x.webinar_url,'Open webinar');if(a)c.append(a);root.append(c);}
   say('Group schedule · imported classes only · Moscow time. Some classes may be missing.');
 }
 function teachers(target=root){const items=allSubjects();if(!items.length)target.append(node('p','No subjects available.','muted'));for(const s of items)target.append(card(s.name,[...s.teachers].length?[...s.teachers,'Professor profile/contact information not yet added.']:['Professor information not supplied.']));if(target===root)say('Group subjects and teachers · full professor profiles pending.');}
 async function notices(c){const rows=await readAll('/rest/v1/cr_announcements?select=id,title,body,priority,audience,subject_names,student_ids,created_at&semester_no=eq.3&state=eq.ready&order=created_at.desc,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const visible=rows.filter(x=>x.audience==='all'||x.audience==='students'&&x.student_ids.includes(c.student)||x.audience==='subjects'&&x.subject_names.some(s=>names.has(norm(s))));
   for(const x of visible){const cc=card(x.title,[x.priority,new Date(x.created_at).toLocaleDateString('en-GB',{timeZone:'Europe/Moscow'})],x.body);if(x.priority!=='General')cc.append(node('small','Read confirmation will be enabled after student access is launched.'));root.append(cc);}if(!visible.length)empty('No ready notices for this preview.');say('Private preview. Subject targeting uses the group subject list; no notice has been sent.');
 }
 async function download(m,c){try{if(!valid(c))return;const path=m.object_path.split('/').map(encodeURIComponent).join('/');const response=await fetch(base+'/storage/v1/object/authenticated/cr-study-materials/'+path,{headers:{apikey:key,Authorization:'Bearer '+c.auth},cache:'no-store'});if(!response.ok)throw Error('Private file could not be downloaded.');const blob=await response.blob();if(!valid(c))return;const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=m.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(valid(c))say(e.message)}}
 async function materials(c,target=root){const rows=await readAll('/rest/v1/cr_study_materials?select=id,subject_name,title,description,kind,external_url,object_path,file_name&semester_no=eq.3&state=eq.ready&order=subject_name,title,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const list=rows.filter(m=>names.has(norm(m.subject_name)));if(!list.length)target.append(node('p','No ready study materials.','muted'));for(const m of list){const cc=card(m.title,[m.subject_name],m.description);if(m.kind==='file')cc.append(button('Download file',()=>download(m,c)));else{const a=link(m.external_url,'Open resource');if(a)cc.append(a);}target.append(cc)}if(target===root)say('Private read-only preview. Student upload and approval are pending.');}

 async function tasks(c){
   const [ts,qs,ss,ms]=await Promise.all([
     readAll('/rest/v1/cr_tasks?select=*&semester_no=eq.3&order=due_on.asc.nullslast,created_at,id'),
     readAll('/rest/v1/cr_task_questions?select=*&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at,id'),
     readAll('/rest/v1/cr_task_submissions?select=*&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at,id'),
     readAll('/rest/v1/cr_study_materials?select=id,subject_name,title,description,kind,external_url,object_path,file_name&semester_no=eq.3&state=eq.ready&order=title,id')]);
   if(!valid(c))return;
   const field=(label,el,box)=>{const l=node('label',label);l.append(el);box.append(l);return el};
   const input=(type='text',max=200)=>{const x=node('input');x.type=type;if(type==='text')x.maxLength=max;return x};
   const area=(max=3000)=>{const x=node('textarea');x.maxLength=max;x.rows=3;return x};
   const pick=(values)=>{const x=node('select');for(const [v,l] of values)x.append(new Option(l,v));return x};
   const write=async(table,body,button,filter='')=>{
     if(!valid(c)||button.disabled)return;
     button.disabled=true;
     try{
       const result=await request('/rest/v1/'+table+filter,{method:filter?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
       if(!Array.isArray(result)||result.length!==1)throw Error('Save not confirmed. Refresh and check before retrying.');
       if(valid(c))await render();
     }catch(e){if(valid(c)){say(e.message);button.disabled=false}}
   };
   const d=node('details',undefined,'preview-card');d.append(node('summary','CR Admin · Add academic task'));
   const subject=field('Subject',pick(allSubjects().map(s=>[s.name,s.name])),d),kind=field('Task type',pick(['Presentation','Assignment','Homework','Exam','Project','Other'].map(s=>[s,s])),d),title=field('Topic / task title',input(),d),instructions=field('Instructions',area(6000),d),due=field('Deadline (optional)',input('date'),d),resSelect=field('Study resources (optional)',pick(ms.map(m=>[m.id,m.title+' · '+m.subject_name])),d),resNotes=field('Chapter / pages (optional)',area(2000),d);
   resSelect.multiple=true;resSelect.size=4;for(const opt of resSelect.options)opt.selected=false;
   const create=button('Create task for group',()=>{if(!subject.value||!title.value.trim()){say('Choose a subject and enter a title.');return}if(!confirm('Create this task for the whole group?'))return;return write('cr_tasks',{semester_no:3,subject_name:subject.value,kind:kind.value,title:title.value.trim(),instructions:instructions.value.trim(),due_on:due.value||null,material_ids:[...resSelect.selectedOptions].map(x=>x.value),resource_notes:resNotes.value.trim()},create)});
   d.append(create);root.append(d);
   const statuses=ts.map(t=>{const s=ss.find(x=>x.task_id===t.id);return {t,s,state:s?.decision==='Approved'?'Completed':s?.decision==='Pending'?'Awaiting approval':s?.decision==='Rejected'?'Rejected':t.due_on&&t.due_on<moscowDay()?'Overdue':'Pending'}});
   const counts=node('div',undefined,'preview-kpis');
   for(const name of ['Pending','Overdue','Awaiting approval','Completed']){const k=node('div');k.append(node('strong',String(statuses.filter(x=>x.state===name).length)),node('small',name));counts.append(k)}root.append(counts);
   if(!ts.length)empty('No academic tasks have been added yet.');
   for(const {t,s,state} of statuses){
     const cc=card(t.title,[t.subject_name+' · '+t.kind,state,t.due_on?'Deadline: '+t.due_on:'No deadline specified'],t.instructions);
     if(t.resource_notes)cc.append(node('p',t.resource_notes));
     for(const m of ms.filter(x=>t.material_ids.includes(x.id))){if(m.kind==='file')cc.append(button('Download '+m.title,()=>download(m,c)));else{const a=link(m.external_url,m.title);if(a)cc.append(a)}}
     if(s){cc.append(node('small','Submitted: '+s.submitted_on+(s.decision==='Approved'&&s.late_label?' · Late':'')));if(s.note)cc.append(node('p',s.note));
       if(s.decision==='Pending'){
         const late=!!s.deadline_on&&s.submitted_on>s.deadline_on;
         const decide=(decision,label,b)=>{if(!confirm('Confirm '+decision.toLowerCase()+'?'))return;return write('cr_task_submissions',{decision,late_label:label,decided_at:new Date().toISOString()},b,'?id=eq.'+s.id+'&decision=eq.Pending')};
         const row=node('div',undefined,'row');
         if(late){const mark=button('Approve · Late',()=>decide('Approved',true,mark));row.append(mark)}
         const approve=button(late?'Approve · No Late label':'Approve',()=>decide('Approved',false,approve)),reject=button('Reject',()=>decide('Rejected',null,reject));row.append(approve,reject);cc.append(row);
       }
     }else{
       const sub=node('details');sub.append(node('summary','CR Admin · Record submission'));
       const date=field('Actual submission date',input('date'),sub);date.value=moscowDay();date.max=moscowDay();const note=field('Note / evidence reference (optional)',area(),sub);
       const b=button('Save for review',()=>{if(!date.value||date.value>moscowDay()){say('Enter a valid actual submission date.');return}return write('cr_task_submissions',{task_id:t.id,semester_no:3,student_id:c.student,submitted_on:date.value,deadline_on:t.due_on,note:note.value.trim()},b)});sub.append(b);cc.append(sub);
     }
     const clar=node('details');clar.append(node('summary','Task Clarification'));
     for(const q of qs.filter(x=>x.task_id===t.id)){
       clar.append(node('p',q.question),node('small',q.reply?'CR reply: '+q.reply:'Awaiting CR reply'));
       if(!q.reply){const a=field('CR reply',area(),clar),b=button('Save reply',()=>{if(!a.value.trim()){say('Enter your reply.');return}return write('cr_task_questions',{reply:a.value.trim(),replied_at:new Date().toISOString()},b,'?id=eq.'+q.id+'&reply=is.null')});clar.append(b)}
     }
     const question=field('Record a question on behalf of selected student (admin only)',area(),clar),ask=button('Save question',()=>{if(!question.value.trim()){say('Enter a question.');return}return write('cr_task_questions',{task_id:t.id,semester_no:3,student_id:c.student,question:question.value.trim()},ask)});clar.append(ask);cc.append(clar);root.append(cc);
   }
   say('Private admin preview · task records only. Student access and notifications remain off. Automatic task-to-presentation linking is not yet enabled.');
 }
 function csvEscape(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
 async function exportReport(c){try{const d=await records(c);if(!valid(c))return;const name=reportRoster.find(x=>x.id===c.student)?.name||'Student';const out=[['Personal report',name],['Semester',3],['Subject','Date','Session','Attendance','Presentations']];for(const s of d.sessions){const subject=reportSubjects.find(x=>x.id===s.subject_id)?.name||'Subject',a=d.attendance.find(x=>x.session_id===s.id),p=d.presentations.filter(x=>x.session_id===s.id);out.push([subject,s.class_date,s.session_number,a?.status||'Not recorded',p.map(x=>x.topic).join('; ')]);}const url=URL.createObjectURL(new Blob(['\ufeff'+out.map(r=>r.map(csvEscape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=url;a.download='semester-3-personal-report.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(valid(c))say(e.message);}}
 function more(c){const report=card('Personal Academic Report',['Download the selected student’s recorded academic data.']);report.append(button('Download CSV',()=>exportReport(c)));root.append(report,card('Contact CR',['Planned · student account linking is not enabled.']));say('Private admin preview. No student requests or messages are sent.');}
 async function render(){generation++;root.replaceChildren();say('');for(const b of tabs.querySelectorAll('button'))b.classList.toggle('active',b.dataset.preview===view);
   if(!authOk()){say('Connect and sign in online to preview student data.');return;}if(!select.value){empty('Choose a student to preview.');return;}const c=context();try{if(view==='performance'){say('Loading selected student records…');await performance(c);}else if(view==='tasks'){say('Loading tasks…');await tasks(c);if(valid(c)){const lib=node('details',undefined,'preview-card');lib.append(node('summary','Study Materials Library'));root.append(lib);await materials(c,lib);}}else if(view==='schedule'){let profiles=[];try{profiles=await loadProfessorDirectory()}catch(e){if(valid(c))say('Professor profiles unavailable.')}if(!valid(c))return;schedule(profiles);const info=node('details',undefined,'preview-card');info.id='professorDirectory';info.append(node('summary','My Subjects & Teachers'));if(profiles.length)renderProfessorDirectory(info,profiles);else teachers(info);root.append(info);}else if(view==='notices'){say('Loading ready notices…');await notices(c);}else more(c);if(valid(c)&&typeof renderContextSupport==='function')await renderContextSupport(root,c,view,()=>valid(c));}catch(e){if(valid(c))say(e.message);}
 }
 $('quickStudentPreview').onclick=()=>showTab('StudentPreview');tabs.onclick=e=>{const v=e.target.dataset.preview;if(v){view=v;render();}};select.onchange=()=>{reportCache=null;render()};
 window.openStudentPreview=()=>{const prior=select.value;select.replaceChildren(new Option('Choose student',''),...reportRoster.map(s=>new Option(s.name,s.id)));if(reportRoster.some(s=>s.id===prior))select.value=prior;reportCache=null;render();};
 window.clearStudentPreview=()=>{generation++;reportCache=null;view='performance';select.replaceChildren();root.replaceChildren();say('');};
 window.addEventListener('offline',()=>{if(!$('studentPreview').hidden){generation++;reportCache=null;root.replaceChildren();say('Connect and sign in online to preview student data.');}});
})();

