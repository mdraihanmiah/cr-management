/* Private admin-only late presentation manager. All writes are atomic, revision checked RPCs. */
const CRLate=(()=>{
 const refs=(text)=>{const a=text.split('\n').map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean);if(!a.length||a.some(s=>s.length>120)||new Set(a.map(s=>s.toLowerCase())).size!==a.length)throw Error('Use unique work references, one per line (1–120 characters).');return a};
 function entries({subject,students,works,day,batch,topic,professor,attachment}){
  const r=refs(works);if(!subject||!students.length||!day||!batch||new Set(students).size!==students.length||r.length*students.length>100)throw Error('Select subject, students and date; maximum 100 entries.');
  if(attachment&&r.length!==1)throw Error('Attach a PDF to one work at a time.');
  return r.flatMap(work_ref=>students.map(student_id=>({semester_no:3,subject_id:subject,student_id,work_ref,submitted_on:day,batch_id:batch,topic,professor_required:professor,attachment_id:attachment||null})));
 }
 return {refs,entries};
})();
if(typeof module!=='undefined')module.exports=CRLate;
if(typeof document!=='undefined')(()=>{
 const panel=$('lateManager'),mount=$('lateManagerContent'),status=$('lateManagerStatus'),load=$('lateManagerLoad');let gen=0,busy=false;
 const ru=(a,b)=>crLocale()==='ru-RU'?b:a;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const label=(p,t,n)=>{const l=el('label',t);l.append(n);p.append(l);return n};
 const inp=(type,value='')=>{const n=el('input');n.type=type;n.value=value;return n};
 const check=(p,t,initial=false)=>{const c=inp('checkbox');c.checked=initial;const l=el('label');l.append(c,document.createTextNode(' '+t));p.append(l);return c};
 const button=(p,t,handler)=>{const b=el('button',t);b.type='button';b.onclick=handler;p.append(b);return b};
 const reset=()=>{gen++;busy=false;mount.replaceChildren();status.textContent='';load.disabled=false};
 $('logout').addEventListener('click',reset,true);$('reportSubject').addEventListener('change',reset);$('crLanguage').addEventListener('change',reset);
 const date=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const valid=(g,a,s)=>gen===g&&token===a&&!!a&&$('reportSubject').value===s&&!$('workspace').hidden;
 async function render(){
  if(!token||navigator.onLine===false||busy)return;reset();const g=gen,a=token,s=$('reportSubject').value;if(!s)return;
  busy=true;load.disabled=true;status.textContent=ru('Loading…','Загрузка…');
  try{
   const base='/rest/v1/',q='?semester_no=eq.3&subject_id=eq.'+encodeURIComponent(s);
   const [items,req,supp,materials]=await Promise.all([readAll(base+'cr_late_items'+q+'&select=*&order=created_at.desc,id'),request(base+'cr_presentation_requirements'+q+'&select=required_count,due_on'),readAll(base+'cr_presentation_supplements'+q+'&select=student_id,submitted_later,approved_later,rejected_later'),readAll(base+'cr_study_materials?semester_no=eq.3&select=id,subject_name,title,file_name,object_path&order=created_at.desc')]);
   if(!valid(g,a,s))return;
   const subjectName=reportSubjects.find(x=>x.id===s)?.name||'', names=new Map(reportRoster.map(x=>[x.id,x.name]));
   const pdf=materials.filter(x=>x.subject_name===subjectName&&x.object_path&&/\.pdf$/i.test(x.file_name||''));
   let mutation=false;
   async function run(action,entries){
    if(mutation||!valid(g,a,s))return;mutation=true;status.textContent=ru('Saving…','Сохранение…');for(const b of mount.querySelectorAll('button'))b.disabled=true;
    try{const result=await request(base+'rpc/cr_late_item_mutate',{method:'POST',body:JSON.stringify({p_action:action,p_entries:entries})});if(!valid(g,a,s))return; if(result!==entries.length)throw Error('Unexpected result. Reload before retrying.');$('loadAnalytics').click();await render();}
    catch(e){if(valid(g,a,s))status.textContent=e.message}
    finally{if(valid(g,a,s)){mutation=false;for(const b of mount.querySelectorAll('button'))b.disabled=false;}}
   }
   const head=el('div','', 'resource-item');
   const count=k=>items.filter(x=>x.decision===k).length;
   head.append(el('strong',ru('Itemized submissions','Отдельные работы')),el('p',ru('Pending','Ожидают')+': '+count('Pending')+' · '+ru('Approved','Одобрены')+': '+count('Approved')+' · '+ru('Rejected','Отклонены')+': '+count('Rejected')));
   const recorded=supp.reduce((n,x)=>n+x.submitted_later,0),legacy=recorded-items.length;
   head.append(el('p',ru('Legacy submissions (already counted, do not re-enter): ','Старые работы (уже учтены, не вводить повторно): ')+legacy,'muted'));
   mount.append(head);
   const create=el('div','','resource-item');create.append(el('h3',ru('Record new submissions','Добавить новые работы')));
   const roster=el('div');create.append(roster);roster.append(el('p',ru('Select one or more students','Выберите одного или нескольких студентов')));
   const choices=reportRoster.map(x=>({id:x.id,c:check(roster,x.name)}));
   const works=label(create,ru('Unique work references (one per line; e.g. Presentation 4)','Уникальные номера работ (по одному на строку)'),el('textarea'));works.rows=3;
   const topic=label(create,ru('Topic (optional)','Тема (необязательно)'),inp('text'));topic.maxLength=300;
   const day=label(create,ru('Actual submission date','Фактическая дата сдачи'),inp('date',date()));day.max=date();
   create.append(el('p',ru('Subject deadline: ','Срок по предмету: ')+(req[0]?.due_on||ru('Not configured','Не задан')),'muted'));
   if(req.length===1){const due=label(create,ru('Update subject deadline (optional)','Изменить срок по предмету'),inp('date',req[0].due_on||''));button(create,ru('Save deadline','Сохранить срок'),async()=>{if(mutation||!valid(g,a,s))return;mutation=true;try{const result=await request(base+'cr_presentation_requirements'+q+'&required_count=eq.'+req[0].required_count+'&due_on='+ (req[0].due_on?'eq.'+req[0].due_on:'is.null'),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({due_on:due.value||null,updated_at:new Date().toISOString()})});if(result.length!==1)throw Error('Deadline changed. Reload first.');if(valid(g,a,s))await render()}catch(e){if(valid(g,a,s))status.textContent=e.message}finally{mutation=false}})}
   const prof=check(create,ru('Professor approval required','Требуется одобрение преподавателя'));
   const attachment=label(create,ru('Private PDF from Study Materials (optional)','Частный PDF из материалов (необязательно)'),el('select'));attachment.append(new Option(ru('No attachment','Без файла'),''),...pdf.map(x=>new Option(x.title,x.id)));
   const warning=check(create,ru('These works are new and not already recorded in dated or legacy totals.','Эти работы новые и не учтены в прежних или датированных записях.'));
   button(create,ru('Save as pending','Сохранить на проверку'),()=>{try{if(!warning.checked)throw Error(ru('Confirm these are not already counted.','Подтвердите, что работы ещё не учтены.'));const entries=CRLate.entries({subject:s,students:choices.filter(x=>x.c.checked).map(x=>x.id),works:works.value,day:day.value,batch:crypto.randomUUID(),topic:topic.value,professor:prof.checked,attachment:attachment.value});run('create',entries)}catch(e){status.textContent=e.message}});mount.append(create);
   const review=el('div','','resource-item');review.append(el('h3',ru('Review submissions','Проверить работы')));
   const decision=label(review,ru('Action','Действие'),el('select'));decision.append(...[['approve',ru('Approve','Одобрить')],['reject',ru('Reject','Отклонить')],['undo',ru('Undo decision','Отменить решение')],['resubmit',ru('Resubmit rejected work','Повторная сдача')]].map(x=>new Option(x[1],x[0])));
   const confirmed=check(review,ru('Professor approval received','Получено одобрение преподавателя'));
   const late=label(review,ru('Late label on approval','Отметка опоздания при одобрении'),el('select'));late.append(new Option(ru('Keep detected label','Оставить текущую'),''),new Option(ru('Show Late','Показать опоздание'),'yes'),new Option(ru('No Late label','Без отметки'),'no'));
   const reason=label(review,ru('Reason (required for rejection/undo)','Причина (обязательна для отказа/отмены)'),el('textarea'));reason.maxLength=1500;
   const newday=label(review,ru('Resubmission date','Дата повторной сдачи'),inp('date',date()));newday.max=date();
   const selected=[];for(const x of items){const line=el('div','','resource-item'),c=check(line,(names.get(x.student_id)||ru('Student','Студент'))+' · '+x.work_ref+' · '+({Pending:ru('Pending','Ожидает'),Approved:ru('Approved','Одобрено'),Rejected:ru('Rejected','Отклонено')}[x.decision]));line.append(el('p',x.submitted_on+' · '+(x.topic||'—')+(x.deadline_on?' · '+ru('Deadline','Срок')+': '+x.deadline_on:'')+(x.late_label?' · '+ru('Late','Опоздание'):'')+(x.professor_required?' · '+ru('Professor required','Нужно одобрение'):'')+(x.professor_confirmed?' · '+ru('Professor confirmed','Одобрение получено'):'')+(x.attachment_id?' · PDF':''),'muted'));
    if(x.reason)line.append(el('p',x.reason,'muted'));
    button(line,ru('View history','История'),async()=>{try{const h=await readAll(base+'cr_late_item_history?item_id=eq.'+x.id+'&select=action,created_at,before_item,after_item&order=id.desc');if(!valid(g,a,s))return;let out=line.querySelector('.late-history');if(!out){out=el('div','','late-history');line.append(out)}out.replaceChildren(...h.map(k=>el('p',new Date(k.created_at).toLocaleString(crLocale())+' · '+k.action+' · '+(k.before_item?.decision||'—')+' → '+k.after_item.decision+' · '+k.after_item.submitted_on+(k.after_item.reason?' · '+k.after_item.reason:''),'muted')))}catch(e){if(valid(g,a,s))status.textContent=e.message}});
    review.append(line);selected.push({x,c});
   }
   button(review,ru('Apply to selected submissions','Применить к выбранным работам'),()=>{const action=decision.value,chosen=selected.filter(y=>y.c.checked).map(y=>y.x);if(!chosen.length){status.textContent=ru('Select submissions first.','Сначала выберите работы.');return}if(!confirm(ru('Apply action to '+chosen.length+' work(s)?','Применить к '+chosen.length+' работам?')))return;const entries=chosen.map(x=>({id:x.id,version:x.version,reason:reason.value,professor_confirmed:confirmed.checked,submitted_on:newday.value,...(late.value?{late_label:late.value==='yes'}:{})}));run(action,entries)});
   mount.append(review);status.textContent=ru('Loaded. Review changes before saving.','Загружено. Проверьте изменения перед сохранением.');
  }catch(e){if(valid(g,a,s))status.textContent=e.message}
  finally{if(valid(g,a,s)){busy=false;load.disabled=false}}
 }
 load.onclick=render;
})();
