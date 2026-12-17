/* Admin-only read-only student dashboard preview. No student access or sending. */
(()=>{
 const root=$('previewContent'),status=$('previewStatus'),tabs=$('previewTabs'),select=$('previewStudent');
 let view='performance',generation=0,reportCache=null,previewDate=moscowDay();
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
   const data=await records(c);if(!valid(c))return;
   const total=calc(data.attendance),kpi=node('div',undefined,'preview-kpis');
   for(const [name,value] of [['Attendance',total.percent],['Presentations recorded',data.presentations.length]]){const box=node('div');box.append(node('strong',String(value)),node('small',name));kpi.append(box)}root.append(kpi);
   root.append(node('p','Present and Late count as attended. Excused and Medical Leave are excluded. Presentation requirements have not been entered.','muted'));
   root.append(card('Record Correction Request',['Report an incorrect attendance status or presentation record.','Request submission will be enabled after verified student access is launched.']));
   for(const s of reportSubjects){const ids=new Set(data.sessions.filter(x=>x.subject_id===s.id).map(x=>x.id)),a=data.attendance.filter(x=>ids.has(x.session_id)),p=data.presentations.filter(x=>ids.has(x.session_id)),stats=calc(a);root.append(card(s.name,['Attendance: '+stats.percent,'Attended '+stats.attended+' · Absent '+stats.absent+' · Excluded '+stats.excluded,'Presentations: '+p.length+' · Requirement not set']));
     const history=node('details'),head=node('summary','Class history');history.append(head);const relevant=data.sessions.filter(x=>ids.has(x.id));if(!relevant.length)history.append(node('p','No recorded sessions.','muted'));else for(const x of relevant){const att=a.find(q=>q.session_id===x.id);const topics=p.filter(q=>q.session_id===x.id).map(q=>q.topic).filter(Boolean);history.append(node('p',x.class_date+' · Class '+x.session_number+' · '+(att?.status||'Attendance not recorded')+' · '+(topics.length?topics.join('; '):'No presentations recorded')))}root.lastChild.append(history);
   }
   if(!reportSubjects.length)empty('No tracked subjects.');
   say('Saved records only · selected student.');
 }
 function schedule(){
   if(!Array.isArray(scheduleRows)){empty('Schedule is unavailable. Sign in online to load it.');return;}
   const tools=node('div',undefined,'row'),date=node('input');date.type='date';date.value=previewDate;date.setAttribute('aria-label','Class date');date.onchange=()=>{previewDate=date.value;render()};tools.append(date,button('Next class',()=>{const n=scheduleRows.filter(s=>s.class_date>=moscowDay()).sort((a,b)=>(a.class_date+a.start_time).localeCompare(b.class_date+b.start_time))[0];if(n){previewDate=n.class_date;render()}else say('No upcoming class in the imported schedule.') }));root.append(tools);
   const list=scheduleRows.filter(x=>x.class_date===previewDate).sort((a,b)=>a.start_time.localeCompare(b.start_time));
   if(!list.length)empty('No classes in the imported schedule for this date.');
   for(const x of list){const c=card(x.subject_en,[x.start_time.slice(0,5)+' – '+x.end_time.slice(0,5)+' · '+x.class_type,x.location,x.teacher]);const a=link(x.webinar_url,'Open webinar');if(a)c.append(a);root.append(c);}
   say('Group schedule · imported classes only · Moscow time. Some classes may be missing.');
 }
 function teachers(){const items=allSubjects();if(!items.length)empty('No subjects available.');for(const s of items)root.append(card(s.name,[...s.teachers].length?[...s.teachers,'Professor profile/contact information not yet added.']:['Professor information not supplied.']));say('Group subjects and teachers · full professor profiles pending.');}
 async function notices(c){const rows=await readAll('/rest/v1/cr_announcements?select=id,title,body,priority,audience,subject_names,student_ids,created_at&semester_no=eq.3&state=eq.ready&order=created_at.desc,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const visible=rows.filter(x=>x.audience==='all'||x.audience==='students'&&x.student_ids.includes(c.student)||x.audience==='subjects'&&x.subject_names.some(s=>names.has(norm(s))));
   for(const x of visible){const cc=card(x.title,[x.priority,new Date(x.created_at).toLocaleDateString('en-GB',{timeZone:'Europe/Moscow'})],x.body);if(x.priority!=='General')cc.append(node('small','Read confirmation will be enabled after student access is launched.'));root.append(cc);}if(!visible.length)empty('No ready notices for this preview.');say('Private preview. Subject targeting uses the group subject list; no notice has been sent.');
 }
 async function download(m,c){try{if(!valid(c))return;const path=m.object_path.split('/').map(encodeURIComponent).join('/');const response=await fetch(base+'/storage/v1/object/authenticated/cr-study-materials/'+path,{headers:{apikey:key,Authorization:'Bearer '+c.auth},cache:'no-store'});if(!response.ok)throw Error('Private file could not be downloaded.');const blob=await response.blob();if(!valid(c))return;const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=m.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(valid(c))say(e.message)}}
 async function materials(c){const rows=await readAll('/rest/v1/cr_study_materials?select=id,subject_name,title,description,kind,external_url,object_path,file_name&semester_no=eq.3&state=eq.ready&order=subject_name,title,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const list=rows.filter(m=>names.has(norm(m.subject_name)));if(!list.length)empty('No ready study materials.');for(const m of list){const cc=card(m.title,[m.subject_name],m.description);if(m.kind==='file')cc.append(button('Download file',()=>download(m,c)));else{const a=link(m.external_url,'Open resource');if(a)cc.append(a);}root.append(cc)}say('Private read-only preview. Student upload and approval are pending.');}
 function csvEscape(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
 async function exportReport(c){try{const d=await records(c);if(!valid(c))return;const name=reportRoster.find(x=>x.id===c.student)?.name||'Student';const out=[['Personal report',name],['Semester',3],['Subject','Date','Session','Attendance','Presentations']];for(const s of d.sessions){const subject=reportSubjects.find(x=>x.id===s.subject_id)?.name||'Subject',a=d.attendance.find(x=>x.session_id===s.id),p=d.presentations.filter(x=>x.session_id===s.id);out.push([subject,s.class_date,s.session_number,a?.status||'Not recorded',p.map(x=>x.topic).join('; ')]);}const url=URL.createObjectURL(new Blob(['\ufeff'+out.map(r=>r.map(csvEscape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=url;a.download='semester-3-personal-report.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(valid(c))say(e.message);}}
 function more(c){const report=card('Personal Academic Report',['Download the selected student’s recorded academic data.']);report.append(button('Download CSV',()=>exportReport(c)));root.append(report,card('Contact CR',['Planned · student account linking is not enabled.']));say('Private admin preview. No student requests or messages are sent.');}
 async function render(){generation++;root.replaceChildren();say('');for(const b of tabs.querySelectorAll('button'))b.classList.toggle('active',b.dataset.preview===view);
   if(!authOk()){say('Connect and sign in online to preview student data.');return;}if(!select.value){empty('Choose a student to preview.');return;}const c=context();try{if(view==='performance'){say('Loading selected student records…');await performance(c);}else if(view==='schedule')schedule();else if(view==='teachers')teachers();else if(view==='notices'){say('Loading ready notices…');await notices(c);}else if(view==='materials'){say('Loading ready materials…');await materials(c);}else more(c);}catch(e){if(valid(c))say(e.message);}
 }
 $('quickStudentPreview').onclick=()=>showTab('StudentPreview');tabs.onclick=e=>{const v=e.target.dataset.preview;if(v){view=v;render();}};select.onchange=()=>{reportCache=null;render()};
 window.openStudentPreview=()=>{const prior=select.value;select.replaceChildren(new Option('Choose student',''),...reportRoster.map(s=>new Option(s.name,s.id)));if(reportRoster.some(s=>s.id===prior))select.value=prior;reportCache=null;render();};
 window.clearStudentPreview=()=>{generation++;reportCache=null;view='performance';select.replaceChildren();root.replaceChildren();say('');};
 window.addEventListener('offline',()=>{if(!$('studentPreview').hidden){generation++;reportCache=null;root.replaceChildren();say('Connect and sign in online to preview student data.');}});
})();
