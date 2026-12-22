/* Admin-only read-only student dashboard preview. PDF delivery is restricted to the owner. */
(()=>{
 const root=$('previewContent'),status=$('previewStatus'),tabs=$('previewTabs'),select=$('previewStudent');
 const initialTab=new URLSearchParams(location.search).get('tab');
 let assistantRequested=initialTab==='assistant';
 let view=['performance','tasks','notices','schedule'].includes(initialTab)?initialTab:'performance',generation=0,reportCache=null,previewDate=moscowDay();
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const authOk=()=>!!token&&navigator.onLine!==false;
 const context=()=>({gen:generation,auth:token,student:select.value});
 const valid=c=>c.gen===generation&&c.auth===token&&!!token&&navigator.onLine!==false&&!$('studentPreview').hidden&&c.student===select.value;
 const button=(label,fn)=>{const b=node('button',label);b.type='button';b.onclick=fn;return b};
 const card=(title,lines=[],body='')=>{const c=node('article',undefined,'preview-card');c.append(node('strong',title));for(const line of lines)if(line)c.append(node('small',line));if(body)c.append(node('p',body));return c};
 const say=s=>{status.textContent=crT(s)};
 const empty=s=>root.append(node('p',crT(s),'muted'));
 const safeUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
 const link=(x,label)=>{const href=safeUrl(x);if(!href)return null;const a=node('a',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a};
 const norm=s=>String(s||'').trim().toLowerCase();
 const allSubjects=()=>{const map=new Map();for(const s of reportSubjects)map.set(norm(s.name),{name:s.name,teachers:new Set(s.teacher?[s.teacher]:[]),tracked:true,id:s.id});for(const s of scheduleRows||[]){const k=norm(s.subject_en);if(!k)continue;if(!map.has(k))map.set(k,{name:s.subject_en,teachers:new Set(),tracked:false});if(s.teacher)map.get(k).teachers.add(s.teacher)}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));};
 const calc=rows=>{const attended=rows.filter(a=>a.status==='Present'||a.status==='Late').length,absent=rows.filter(a=>a.status==='Absent').length,excluded=rows.filter(a=>a.status==='Excused'||a.status==='Medical Leave').length,eligible=attended+absent;return {attended,absent,excluded,eligible,percent:eligible?Math.round(attended/eligible*100)+'%':'Not recorded'}};
 async function records(c){
   const sessions=await readAll('/rest/v1/sessions?select=id,subject_id,class_date,session_number&semester_no=eq.3&order=class_date,session_number,id');
   const attendance=[],presentations=[];
   for(let i=0;i<sessions.length;i+=40){const ids=sessions.slice(i,i+40).map(x=>x.id).join(',');const [a,p]=await Promise.all([readAll('/rest/v1/attendance?select=id,session_id,student_id,status&student_id=eq.'+encodeURIComponent(c.student)+'&session_id=in.('+ids+')&order=id'),readAll('/rest/v1/presentations?select=id,session_id,student_id,topic&student_id=eq.'+encodeURIComponent(c.student)+'&session_id=in.('+ids+')&order=id')]);attendance.push(...a);presentations.push(...p);}
   return {student:c.student,sessions,attendance,presentations};
 }
 async function loadAcademicReport(c){
   const f='&student_id=eq.'+encodeURIComponent(c.student);
   const [data,requirements,corrections,tasks,submissions,supplements,combined]=await Promise.all([
     records(c),readAll('/rest/v1/cr_presentation_requirements?select=subject_id,required_count,due_on&semester_no=eq.3&order=subject_id'),
     readAll('/rest/v1/cr_attendance_corrections?select=*&semester_no=eq.3'+f+'&order=created_at.desc,id'),
     readAll('/rest/v1/cr_tasks?select=id,title,subject_name,due_on&semester_no=eq.3&order=due_on.asc.nullslast,id'),
     readAll('/rest/v1/cr_task_submissions?select=task_id,student_id,decision,created_at&semester_no=eq.3'+f+'&order=created_at.desc,id'),
     readAll('/rest/v1/cr_presentation_supplements?select=student_id,subject_id,presented_undated,submitted_later,approved_later,rejected_later&semester_no=eq.3'+f+'&order=subject_id'),
     readAll('/rest/v1/cr_combined_presentation_totals?select=student_id,teacher,confirmed_count,required_count&semester_no=eq.3'+f+'&order=teacher')
   ]);
   if(!valid(c))return null;
   const student=reportRoster.find(x=>x.id===c.student);
   // Student-facing performance hides Law Studies, without changing admin records or schedule.
   const subjects=reportSubjects.filter(s=>norm(s.name)!=='law studies');
   const subjectIds=new Set(subjects.map(s=>s.id));
   const sessions=data.sessions.filter(s=>subjectIds.has(s.subject_id));
   const sessionIds=new Set(sessions.map(s=>s.id));
   const visibleData={...data,sessions,attendance:data.attendance.filter(a=>sessionIds.has(a.session_id)),presentations:data.presentations.filter(a=>sessionIds.has(a.session_id))};
   return {data:visibleData,combined,report:crAcademicReport.build({student,subjects,sessions,attendance:visibleData.attendance,presentations:visibleData.presentations,requirements:requirements.filter(r=>subjectIds.has(r.subject_id)),corrections:corrections.filter(r=>sessionIds.has(r.session_id)),tasks,submissions,supplements:supplements.filter(r=>subjectIds.has(r.subject_id)),combined,asOf:moscowDay()})};
 }
 const percent=n=>crT(crAcademicReport.pct(n));
 const metric=(container,label,value)=>{const box=node('div');box.append(node('strong',crT(String(value))),node('small',crT(label)));container.append(box)};
 const taskCounts=report=>['Pending','Overdue','Awaiting approval','Rejected','Completed'].map(name=>[name,report.tasks.filter(t=>t.state===name).length]);
 const tr=(en,ru)=>crLocale()==='ru-RU'?ru:en;
 const statusStyle={'Present':['pd-present','✓','#8ce9b8'],'Absent':['pd-absent','×','#f6a4ae'],'Late':['pd-late','◷','#f7c66d'],'Excused':['pd-excused','–','#9bcaff'],'Medical Leave':['pd-medical','+','#c0aff8'],'Not recorded':['','·','#a8bbc7']};
 const fullDate=date=>{const parts=String(date).split('-');return parts.length===3?parts[2]+'.'+parts[1]:date};
 const badge=(d,duplicate)=>{const label=d.attendance||'Not recorded',conf=statusStyle[label]||statusStyle['Not recorded'];const x=node('span',fullDate(d.date)+(duplicate?' · '+d.number:'')+' '+conf[1],'pd-badge '+conf[0]);x.title=d.date+' · '+crT('Class')+' '+d.number+' · '+crT(label);x.setAttribute('aria-label',x.title);return x};
 const pdStat=(label,value,extra)=>{const x=node('div',undefined,'pd-stat');x.append(node('small',label),node('strong',String(value)));if(extra)x.append(node('small',extra));return x};
 function modernReport(root,report,combined=[]){
  const total=report.attendance,pres=report.presentation,kpi=node('div',undefined,'pd-overview'),hero=node('div',undefined,'pd-hero'),left=node('div'),ring=node('div',undefined,'pd-ring');
  left.append(node('h3',tr('Overall Attendance','Общая посещаемость')),node('div',total.percent===null?'—':total.percent+'%','pd-hero-value'),node('small',total.attended+' / '+total.eligible+' '+tr('counted classes','учтённых занятий')));
  ring.style.setProperty('--pd-percent',(total.percent??0)+'%');ring.setAttribute('aria-hidden','true');hero.append(left,ring);kpi.append(hero,
   pdStat(tr('Confirmed by subject','Подтверждено по предметам'),pres.given,tr('Presentations · separately recorded','Презентации · отдельный учёт')),
   pdStat(tr('Tracked subjects','Предметы на учёте'),pres.totalSubjects,tr('Requirements set: ','Требования заданы: ')+pres.knownSubjects+'/'+pres.totalSubjects));root.append(kpi);
  if(combined.length){const combine=node('div',undefined,'preview-card');combine.append(node('strong',tr('Combined presentation requirements','Общие требования к презентациям')));for(const r of combined)combine.append(node('p',r.teacher+' · '+r.confirmed_count+' / '+r.required_count));combine.append(node('small',tr('Separate teacher totals; not added to individual subject counts.','Отдельные итоги преподавателя; не прибавляются к предметам.')));root.append(combine);}
  root.append(node('h3',tr('Subject performance','Успеваемость по предметам'),'pd-section-heading'));
  const list=node('div',undefined,'resource-list');
  for(const course of report.courseReports){
   const detail=node('details',undefined,'pd-course'),summary=node('summary'),title=node('span',undefined,'pd-course-name');
   title.append(node('span',course.name),node('span','⌄','pd-arrow'));summary.append(title);
   const meta=node('span',undefined,'pd-course-meta');meta.append(node('span',course.attended+'/'+course.eligible+' · '+tr('Attendance','Посещаемость')),node('strong',course.percent===null?'—':course.percent+'%'));summary.append(meta);
   const progress=node('span',undefined,'pd-progress'),fill=node('span');fill.style.width=(course.percent??0)+'%';if(course.percent!==null&&course.percent<80)fill.style.background='#f0c277';progress.append(fill);summary.append(progress);
   const presentation=node('span',undefined,'pd-meta pd-presentation-line');presentation.append(node('span',tr('Presentations: ','Презентации: ')+course.given+' / '+(course.required===null?'—':course.required)));if(course.awaiting)presentation.append(node('span',course.awaiting+tr(' awaiting review',' на проверке'),'pd-review'));
   const dates=node('span',undefined,'pd-badges'),counts=new Map();for(const d of course.classes)counts.set(d.date,(counts.get(d.date)||0)+1);for(const d of course.classes)dates.append(badge(d,counts.get(d.date)>1));if(!course.classes.length)dates.append(node('span',tr('No saved classes','Нет сохранённых занятий'),'pd-meta'));summary.append(dates,presentation);detail.append(summary);
   const history=node('div',undefined,'pd-history');if(course.teacher)history.append(node('small',course.teacher));
   history.append(node('p',crT('Present ')+course.present+crT(' · Late ')+course.late+crT(' · Absent ')+course.absent+crT(' · Excused ')+course.excused+crT(' · Medical Leave ')+course.medical),node('small',tr('Dated: ','С датой: ')+course.dated+tr(' · Undated: ',' · Без даты: ')+course.undated+tr(' · Approved later: ',' · Одобрено позже: ')+course.approved),node('small',course.required===null?tr('Presentation requirement not set.','Требование не задано.'):course.pending+tr(' presentations pending',' презентаций осталось')+(course.dueOn?' · '+course.dueOn:'')));
   for(const d of course.classes)history.append(card(d.date+' · '+crT('Class')+' '+d.number,[crT(d.attendance||'Attendance not recorded'),d.topics.length+' '+crT('Presentations')],d.topics.join('; ')));detail.append(history);const item=node('div',undefined,'pd-course-wrap'),request=node('button',tr('✎ Request correction','✎ Запросить исправление'),'pd-correction-link');request.type='button';request.onclick=()=>{const box=root.querySelector('.pd-correction-panel');if(box){box.open=true;box.scrollIntoView?.({behavior:'smooth',block:'start'});box.querySelector('summary')?.focus?.()}};item.append(detail,request);list.append(item);
  }
  root.append(list);
  const legendCard=node('div',undefined,'pd-legend-card'),legend=node('div',undefined,'pd-legend');for(const [label,conf] of Object.entries(statusStyle)){const x=node('span',undefined,'pd-legend-chip '+(conf[0]||'pd-unrecorded')),dot=node('i');dot.style.color=conf[2];x.append(dot,document.createTextNode(crT(label)));legend.append(x);}legendCard.append(legend);
  legendCard.append(node('small',tr('Present and Late count as attended. Excused, Medical Leave and unmarked classes are excluded.','Присутствие и опоздание засчитываются. Уважительные причины, больничные и неотмеченные занятия исключены.'),'pd-meta pd-legend-note'));root.append(legendCard);
 }

 // Read-only, opt-in admin experiment. No network, storage, or student-route changes.
 function digitalTwin(c,report){
  const panel=node('details',undefined,'pd-course');
  const summary=node('summary'),title=node('span',undefined,'pd-course-name');
  title.append(node('span',tr('Academic Digital Twin · Admin Beta','Цифровой двойник · Бета для администратора')),node('span','⌄','pd-arrow'));
  summary.append(title,node('span',tr('Private preview · tap to test; tap again to close','Закрытый тест · нажмите для открытия или закрытия'),'pd-meta'));
  const body=node('div',undefined,'pd-history');
  panel.append(summary,body);
  panel.addEventListener('toggle',()=>{
   body.replaceChildren();
   if(!panel.open||!valid(c))return;
   const courses=report.courseReports;
   const heading=(en,ru)=>body.append(node('h3',tr(en,ru),'pd-section-heading'));
   const total=report.presentation,attendance=report.attendance;
   const stats=node('div',undefined,'pd-overview');
   stats.append(pdStat(tr('Presentation requirements','Требования к презентациям'),total.required?total.completedTowardKnown+'/'+total.required:tr('Not applicable','Не применяется'),tr('Known subject requirements only','Только известные требования по предметам')),
    pdStat(tr('Unrecorded classes','Занятия без отметок'),courses.reduce((n,x)=>n+x.unrecorded,0),tr('Not counted as absences','Не считаются пропусками')),
    pdStat(tr('Attendance','Посещаемость'),attendance.percent===null?'—':attendance.percent+'%',attendance.attended+'/'+attendance.eligible),
    pdStat(tr('Completed tasks','Выполненные задания'),report.tasks.filter(t=>t.state==='Completed').length+'/'+report.tasks.length,tr('Recorded tasks only','Только учтённые задания')));
   body.append(node('strong',report.student.name),node('small',tr('Semester 3 · saved records only · not an official grade','Семестр 3 · только сохранённые данные · не официальная оценка')),stats);
   heading('Recommended next actions','Рекомендуемые следующие шаги');
   const actions=node('div',undefined,'resource-list');
   for(const x of courses){
    if(x.pending>0)actions.append(card(x.name,[tr('Presentations remaining: ','Осталось презентаций: ')+x.pending+(x.awaiting?' · '+tr('Awaiting review: ','На проверке: ')+x.awaiting:'')],tr(x.awaiting?'Check the review status before submitting more.':'Check the remaining presentation requirement.',x.awaiting?'Проверьте статус проверки перед новой отправкой.':'Уточните оставшиеся требования к презентациям.')));
    if(x.required===null)actions.append(card(x.name,[tr('Requirement not configured','Требование не задано')],tr('Confirm the requirement with the CR.','Уточните требование у старосты.')));
    if(x.unrecorded)actions.append(card(x.name,[tr('Unrecorded classes: ','Занятия без отметок: ')+x.unrecorded],tr('Review missing records; do not assume absence.','Проверьте пропущенные записи; отсутствие не предполагается.')));
    if(x.absent)actions.append(card(x.name,[tr('Recorded absences: ','Зафиксированные пропуски: ')+x.absent],tr('If a record is incorrect, use the existing correction request.','При ошибке используйте запрос на исправление.')));
   }
   for(const t of report.tasks.filter(t=>['Overdue','Rejected','Awaiting approval','Pending'].includes(t.state)))actions.append(card(t.name,[t.subject,crT(t.state),t.dueOn||'']));
   if(!actions.childElementCount)actions.append(node('p',tr('No outstanding items found in the saved records.','В сохранённых данных нет открытых вопросов.')));
   body.append(actions);
   heading('Subject intelligence','Анализ предметов');
   for(const x of courses){
    const counted=x.classes.filter(d=>['Present','Late','Absent'].includes(d.attendance)).sort((a,b)=>a.date.localeCompare(b.date)||a.number-b.number);
    const rate=rows=>Math.round(rows.filter(d=>d.attendance!=='Absent').length/rows.length*1000)/10;
    const history=counted.length>=6?(()=>{const before=rate(counted.slice(-6,-3)),after=rate(counted.slice(-3)),delta=Math.round((after-before)*10)/10;return tr('Previous 3 → latest 3 counted classes: ','Предыдущие 3 → последние 3 учтённых занятия: ')+before+'% → '+after+'% ('+(delta>0?'+':'')+delta+tr(' pp)',' п.п.)')})():tr('Trend: at least 6 counted classes needed.','Динамика: нужно минимум 6 учтённых занятий.');
    const item=card(x.name,[tr('Attendance: ','Посещаемость: ')+(x.percent===null?'—':x.percent+'%')+' · '+x.attended+'/'+x.eligible, tr('Presentations: ','Презентации: ')+x.given+'/'+(x.required===null?'—':x.required),history]);
    if(x.required!==null&&x.required>0){const meter=node('div',undefined,'pd-progress'),fill=node('span');fill.style.width=Math.min(100,x.given/x.required*100)+'%';meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',tr('Presentation progress','Прогресс презентаций'));meter.setAttribute('aria-valuenow',String(Math.min(100,Math.round(x.given/x.required*100))));meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');meter.append(fill);item.append(meter);}
    body.append(item);
   }
   if(report.combined.length){heading('Combined teacher requirements (separate)','Общие требования преподавателя (отдельно)');for(const r of report.combined)body.append(card(r.teacher,[r.confirmed_count+'/'+r.required_count,tr('Remaining: ','Осталось: ')+Math.max(0,r.required_count-r.confirmed_count)]));}
   heading('Academic timeline','Учебная хронология');
   const rows=courses.flatMap(x=>x.classes.map(d=>({...d,subject:x.name}))).sort((a,b)=>b.date.localeCompare(a.date)||a.subject.localeCompare(b.subject)||a.number-b.number);
   if(!rows.length)body.append(node('p',tr('No recorded classes.','Нет сохранённых занятий.')));
   for(const d of rows)body.append(card(d.date+' · '+d.subject,[tr('Class ','Занятие ')+d.number,crT(d.attendance||'Not recorded'),tr('Dated presentations: ','Презентации с датой: ')+d.topics.length]));
   body.append(node('small',tr('Current records only, not a reconstruction of past versions. No records are changed.','Текущие записи, не реконструкция прошлых версий. Записи не изменяются.'),'pd-meta'));
  });
  return panel;
 }

 // Deterministic Admin Beta: answers from the currently displayed academic report only.
 function smartAnswer(question,scope,report,schedule,now=new Date()){
  const q=String(question||'').toLocaleLowerCase().replace(/ё/g,'е').trim();
  const t=tr;
  const courses=report.courseReports;
  const aliases=[
   [/(\bifrs\b|мсфо|international financial reporting|международн\w* стандарт)/iu,'international financial reporting'],
   [/(\bindustry econom|экономик[аиу] отрасл)/iu,'industry economy'],
   [/(\bentrepreneurial|предпринимательск)/iu,'entrepreneurial activity'],
   [/(\bbusiness communication|делов[а-я]+ коммуника|делов[а-я]+ общен)/iu,'business communication']
  ];
  if(/\blaw studies\b|\blaw\b|правовед|право\b/iu.test(q))return t('Law Studies is excluded from this student performance preview.','Правоведение исключено из этого предпросмотра успеваемости.');
  const found=courses.filter(x=>q.includes(x.name.toLocaleLowerCase())||aliases.some(([re,prefix])=>re.test(q)&&x.name.toLocaleLowerCase().startsWith(prefix)));
  if(found.length>1)return t('Please ask about one subject at a time or choose All subjects for a summary.','Задайте вопрос об одном предмете или выберите «Все предметы» для сводки.');
  if(scope&&found.length&&found[0].id!==scope)return t('The question and selected subject differ. Choose the correct subject and try again.','Предмет в вопросе отличается от выбранного. Выберите нужный предмет.');
  const course=found[0]||courses.find(x=>x.id===scope);
  const items=course?[course]:courses;
  const title=course?course.name:t('All tracked subjects','Все учитываемые предметы');
  const label=title+' — ';
  const classify={
   attendance:/attend|absen|present\s+class|miss(?:ed|ing)\s+class|late\s+class|посещ|присутств|пропуск|отсутств|опоздан/iu.test(q),
   presentations:/presentation|presented|презентац|доклад/iu.test(q),
   schedule:/\bschedule\b|\bnext\s+(?:class|lesson)\b|\bclass\s+(?:today|tomorrow)\b|\b(?:today|tomorrow).*(?:class|lesson)\b|расписан|следующ.{0,12}(?:занят|пар)|(?:сегодня|завтра).*(?:занят|пар)/iu.test(q),
   tasks:/\btask|\bassignment|homework|задани|домашн/iu.test(q),
   corrections:/correction|исправлен|коррекц/iu.test(q),
   summary:/\bsummary\b|\bprogress\b|\bperformance\b|\bwhat.*(?:do|next)\b|overview|сводк|успеваем|прогресс|что.*(?:делать|дальше)/iu.test(q)
  };
  if(!Object.values(classify).some(Boolean))return t('I can answer questions about the selected student’s attendance, presentation requirements, tasks, corrections and imported class schedule. I cannot answer general knowledge questions or predict grades. Try “What presentations are left?”','Я отвечаю на вопросы о посещаемости, презентациях, заданиях, исправлениях и загруженном расписании выбранного студента. Не отвечаю на общие вопросы и не предсказываю оценки. Попробуйте: «Какие презентации остались?»');
  const out=[];
  if(classify.attendance||classify.summary){
   const a=items.reduce((v,x)=>({attended:v.attended+x.attended,eligible:v.eligible+x.eligible,absent:v.absent+x.absent,unrecorded:v.unrecorded+x.unrecorded,excluded:v.excluded+x.excluded}),{attended:0,eligible:0,absent:0,unrecorded:0,excluded:0});
   const pct=a.eligible?Math.round(a.attended/a.eligible*1000)/10+'%':t('Not recorded','Нет данных');
   out.push(label+t('Attendance: ','Посещаемость: ')+pct+' ('+a.attended+'/'+a.eligible+'). '+t('Absent: ','Пропуски: ')+a.absent+' · '+t('Unrecorded: ','Без отметок: ')+a.unrecorded+' · '+t('Excused / medical: ','Уважительные / больничные: ')+a.excluded+'.');
  }
  if(classify.presentations||classify.summary){
   const known=items.filter(x=>x.required!==null);
   const pending=known.reduce((n,x)=>n+x.pending,0);
   out.push(label+t('Presentations remaining (known requirements): ','Осталось презентаций (известные требования): ')+pending+'.');
   for(const x of items)out.push(x.name+': '+x.given+'/'+(x.required===null?t('not configured','не задано'):x.required)+(x.pending===null?'':t(' · remaining: ',' · осталось: ')+x.pending)+(x.awaiting?t(' · awaiting review: ',' · на проверке: ')+x.awaiting:''));
   if(known.length!==items.length)out.push(t('Some requirements are not configured. The total is not complete.','Некоторые требования не заданы. Итог неполный.'));
   if(!course&&report.combined?.length)out.push(t('Combined teacher totals (separate, not added): ','Общие итоги преподавателя (отдельно): ')+report.combined.map(r=>r.teacher+' '+r.confirmed_count+'/'+r.required_count).join('; '));
  }
  if(classify.tasks||classify.summary){
   const tasks=report.tasks.filter(x=>!course||norm(x.subject)===norm(course.name));
   const pending=tasks.filter(x=>x.state!=='Completed');
   out.push(label+t('Recorded tasks: ','Учтённые задания: ')+tasks.filter(x=>x.state==='Completed').length+'/'+tasks.length+t(' completed. ',' выполнено. ')+pending.length+t(' not completed.',' не завершено.'));
   for(const x of pending.slice(0,8))out.push(x.name+' · '+crT(x.state)+(x.dueOn?' · '+x.dueOn:''));
   if(pending.length>8)out.push(t('See My Tasks for the remaining items.','Остальные задания — в разделе «Мои задания».'));
  }
  if(classify.corrections){
   const corrections=report.corrections.filter(x=>!course||norm(x.subject)===norm(course.name));
   out.push(label+t('Recorded correction requests: ','Запросы на исправление: ')+corrections.length+t('. Pending: ','. На рассмотрении: ')+corrections.filter(x=>norm(x.decision)==='pending').length+'.');
   for(const x of corrections.slice(0,5))out.push(x.date+' · '+x.subject+' · '+crT(x.decision||'Not recorded'));
   out.push(t('The assistant cannot change or approve records.','Помощник не может изменять или одобрять записи.'));
  }
  if(classify.schedule){
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
   const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
   const tomorrow=new Date(today+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);const nextDay=tomorrow.toISOString().slice(0,10);
   const day=/tomorrow|завтра/iu.test(q)?nextDay:/today|сегодня/iu.test(q)?today:null;
   const rows=Array.isArray(schedule)?schedule.filter(x=>x.class_date&&x.start_time&&!/cancel|отмен/i.test(String(x.status||'')+' '+String(x.class_type||''))&&(!course||norm(x.subject_en)===norm(course.name))).filter(x=>day?x.class_date===day:x.class_date>today||x.class_date===today&&String(x.start_time).slice(0,5)>=time).sort((a,b)=>(a.class_date+a.start_time).localeCompare(b.class_date+b.start_time)):null;
   if(!rows)out.push(t('The imported group schedule is not loaded.','Загруженное расписание группы недоступно.'));
   else if(!rows.length)out.push(t('No matching classes in the imported group schedule. This does not confirm there will be no classes.','В загруженном расписании группы нет подходящих занятий. Это не означает, что занятий не будет.'));
   else {out.push(t('Imported group schedule · Moscow time:','Загруженное расписание группы · время Москвы:'));for(const x of rows.slice(0,day?8:1))out.push(x.class_date+' · '+String(x.start_time).slice(0,5)+(x.end_time?'–'+String(x.end_time).slice(0,5):'')+' · '+(crLocale()==='ru-RU'?(x.subject_ru||x.subject_en):x.subject_en)+(x.location?' · '+x.location:''));}
  }
  return out.join('\n');
 }
 function academicAssistant(c,report){
  const panel=node('details',undefined,'pd-course'),summary=node('summary'),title=node('span',undefined,'pd-course-name');
  title.append(node('span',tr('Personal Academic Assistant · Admin Beta','Учебный помощник · Бета для администратора')),node('span','⌄','pd-arrow'));
  summary.append(title,node('span',tr('Ask about the selected student · no AI API','Вопросы о выбранном студенте · без ИИ API'),'pd-meta'));
  const body=node('div',undefined,'pd-history');
  panel.append(summary,body);
  panel.addEventListener('toggle',()=>{
   body.replaceChildren();if(!panel.open||!valid(c))return;
   body.append(node('strong',report.student.name),node('small',tr('Private, read-only · answers from saved semester 3 records. Not generative AI.','Закрытый тест · только чтение данных 3-го семестра. Не генеративный ИИ.')));
   const scopeLabel=node('label',tr('Subject scope','Предмет'));const scope=node('select');scope.setAttribute('aria-label',tr('Subject scope','Предмет'));
   scope.append(new Option(tr('All tracked subjects','Все учитываемые предметы'),''),...report.courseReports.map(x=>new Option(x.name,x.id)));scopeLabel.append(scope);body.append(scopeLabel);
   const chat=node('div',undefined,'resource-list');chat.setAttribute('role','log');chat.setAttribute('aria-live','polite');
   const form=node('form'),input=node('input');input.type='text';input.maxLength=280;input.autocomplete='off';input.placeholder=tr('Ask an academic question…','Задайте учебный вопрос…');input.setAttribute('aria-label',tr('Academic question','Учебный вопрос'));
   const send=node('button',tr('Ask','Спросить'));send.type='submit';const controls=node('div',undefined,'row');controls.append(send,button(tr('Clear chat','Очистить чат'),()=>{chat.replaceChildren();input.value='';}));form.append(input,controls);
   const respond=raw=>{const question=String(raw||'').trim();if(!question||!valid(c)||!panel.open)return;const reply=smartAnswer(question,scope.value,report,scheduleRows);const a=card(tr('Question','Вопрос'),[],question),b=card(tr('Assistant','Помощник'));const p=node('p',reply);p.style.whiteSpace='pre-wrap';p.style.overflowWrap='anywhere';b.append(p);chat.append(a,b);while(chat.childElementCount>16)chat.firstElementChild.remove();input.value='';};
   form.onsubmit=e=>{e.preventDefault();respond(input.value);};
   const examples=node('div',undefined,'row');
   for(const q of [tr('My attendance?','Моя посещаемость?'),tr('Presentations remaining?','Оставшиеся презентации?'),tr('Next class?','Следующее занятие?'),tr('My tasks?','Мои задания?'),tr('Correction requests?','Запросы на исправление?'),tr('My progress summary?','Сводка успеваемости?')])examples.append(button(q,()=>respond(q)));
   body.append(examples,chat,form,node('small',tr('Chat is not saved or sent anywhere. Switching students clears it.','Чат не сохраняется и не отправляется. При смене студента он очищается.'),'pd-meta'));
  });
  return panel;
 }
 async function performance(c){
   const result=await loadAcademicReport(c);if(!result||!valid(c))return;
   const {data,report,combined}=result;
   const assistant=academicAssistant(c,report);
   root.append(digitalTwin(c,report),assistant);
   if(assistantRequested){assistantRequested=false;assistant.open=true;assistant.scrollIntoView?.({block:'start'});}
   modernReport(root,report,combined);
   const downloadRow=node('div',undefined,'pd-download pd-reports-download');downloadRow.append(node('h3',tr('Reports & downloads','Отчёты и загрузки'),'pd-reports-title'));
   const downloadAction=(label,format)=>{const b=button(label,async()=>{if(!valid(c))return;for(const control of downloadRow.querySelectorAll('button'))control.disabled=true;try{await exportReport(c,format,report,downloadRow)}finally{if(valid(c))for(const control of downloadRow.querySelectorAll('button'))control.disabled=false}});crLabel(b,label);return b};
   downloadRow.append(downloadAction('Download report (CSV)','csv'),downloadAction('Download PDF','pdf'));if(window.Telegram?.WebApp?.initData||new URLSearchParams(location.search).get('auth')==='telegram'||new URLSearchParams(location.hash.slice(1)).has('tgWebAppVersion')){const direct=downloadAction(tr('Send PDF to chat','Отправить PDF в чат'),'pdf-chat');direct.className='pd-pdf-direct';downloadRow.append(direct)}root.append(downloadRow);
   if(typeof renderAttendanceCorrection==='function')await renderAttendanceCorrection(root,c,data,()=>valid(c));if(!valid(c))return;
   const rep=node('details',undefined,'preview-card');rep.append(node('summary',crT('Personal Academic Report')),node('p',report.student.name+' · Group 251-623 · Semester 3'),node('small',crT('Semester 1–2: source records unavailable. No academic results inferred.')),node('small',crT('Saved data as of ')+report.asOf+crT(' · Moscow')),node('p',taskCounts(report).map(([k,v])=>crT(k)+': '+v).join(' · ')),node('small',crT('Correction requests: ')+report.corrections.length));root.append(rep);
   root.append(node('small',tr('Report loaded: ','Отчёт загружен: ')+new Date().toLocaleString(crLocale(),{timeZone:'Europe/Moscow'})+' · '+tr('Moscow','Москва'),'pd-meta'));
   say(tr('Private preview · student access closed.','Закрытый предпросмотр · доступ студентов закрыт.'));
 }
 function schedule(profiles=[]){
   if(!Array.isArray(scheduleRows)){empty(crT('Schedule is unavailable. Sign in online to load it.'));return;}
   const tools=node('div',undefined,'row'),date=node('input');date.type='date';date.value=previewDate;date.setAttribute('aria-label',crT('Class date'));date.onchange=()=>{previewDate=date.value;render()};tools.append(date,button(crT('Next class'),()=>{const n=scheduleRows.filter(s=>s.class_date>=moscowDay()).sort((a,b)=>(a.class_date+a.start_time).localeCompare(b.class_date+b.start_time))[0];if(n){previewDate=n.class_date;render()}else say(crT('No upcoming class in the imported schedule.')) }));root.append(tools);
   const list=scheduleRows.filter(x=>x.class_date===previewDate).sort((a,b)=>a.start_time.localeCompare(b.start_time));
   if(!list.length)empty(crT('No classes in the imported schedule for this date.'));
   for(const x of list){const c=card(crLocale()==='ru-RU'?(x.subject_ru||x.subject_en):x.subject_en,[x.start_time.slice(0,5)+' – '+x.end_time.slice(0,5)+' · '+crT(x.class_type),x.location]);const matched=profiles.filter(p=>String(x.teacher||'').split(',').map(s=>s.trim()).includes(p.full_name));if(matched.length){for(const p of matched)c.append(button(p.display_name||p.full_name,()=>{const outer=$('professorDirectory');const detail=$('professor-'+p.id);if(outer&&detail){outer.open=true;detail.open=true;detail.scrollIntoView({behavior:'smooth',block:'nearest'});}}));}else if(x.teacher)c.append(node('small',x.teacher));const a=link(x.webinar_url,'Open webinar');if(a)c.append(a);root.append(c);}
   say(crT('Group schedule · imported classes only · Moscow time. Some classes may be missing.'));
 }
 function teachers(target=root){const items=allSubjects();if(!items.length)target.append(node('p',crT('No subjects available.'),'muted'));for(const s of items)target.append(card(s.name,[...s.teachers].length?[...s.teachers,'Professor profile/contact information not yet added.']:['Professor information not supplied.']));if(target===root)say(crT('Group subjects and teachers · full professor profiles pending.'));}
 async function notices(c){const rows=await readAll('/rest/v1/cr_announcements?select=id,title,body,priority,audience,subject_names,student_ids,created_at&semester_no=eq.3&state=eq.ready&order=created_at.desc,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const visible=rows.filter(x=>x.audience==='all'||x.audience==='students'&&x.student_ids.includes(c.student)||x.audience==='subjects'&&x.subject_names.some(s=>names.has(norm(s))));
   for(const x of visible){const cc=card(x.title,[crT(x.priority),new Date(x.created_at).toLocaleDateString(crLocale(),{timeZone:'Europe/Moscow'})],x.body);if(x.priority!=='General')cc.append(node('small',crT('Read confirmation will be enabled after student access is launched.')));root.append(cc);}if(!visible.length)empty(crT('No ready notices for this preview.'));say(crT('Private preview. Subject targeting uses the group subject list; no notice has been sent.'));
 }
 async function download(m,c){try{if(!valid(c))return;const path=m.object_path.split('/').map(encodeURIComponent).join('/');const response=await fetch(base+'/storage/v1/object/authenticated/cr-study-materials/'+path,{headers:{apikey:key,Authorization:'Bearer '+c.auth},cache:'no-store'});if(!response.ok)throw Error(crT('Private file could not be downloaded.'));const blob=await response.blob();if(!valid(c))return;const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=m.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}catch(e){if(valid(c))say(e.message)}}
 async function materials(c,target=root){const rows=await readAll('/rest/v1/cr_study_materials?select=id,subject_name,title,description,kind,external_url,object_path,file_name&semester_no=eq.3&state=eq.ready&order=subject_name,title,id');if(!valid(c))return;const names=new Set(allSubjects().map(s=>norm(s.name)));const list=rows.filter(m=>names.has(norm(m.subject_name)));if(!list.length)target.append(node('p',crT('No ready study materials.'),'muted'));for(const m of list){const cc=card(m.title,[m.subject_name],m.description);if(m.kind==='file')cc.append(button(crT('Download file'),()=>download(m,c)));else{const a=link(m.external_url,'Open resource');if(a)cc.append(a);}target.append(cc)}if(target===root)say(crT('Private read-only preview. Student upload and approval are pending.'));}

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
       if(!Array.isArray(result)||result.length!==1)throw Error(crT('Save not confirmed. Refresh and check before retrying.'));
       if(valid(c))await render();
     }catch(e){if(valid(c)){say(e.message);button.disabled=false}}
   };
   const d=node('details',undefined,'preview-card');d.append(node('summary',crT('CR Admin · Add academic task')));
   const subject=field(crT('Subject'),pick(allSubjects().map(s=>[s.name,s.name])),d),kind=field(crT('Task type'),pick(['Presentation','Assignment','Homework','Exam','Project','Other'].map(s=>[s,crT(s)])),d),title=field(crT('Topic / task title'),input(),d),instructions=field(crT('Instructions'),area(6000),d),due=field(crT('Deadline (optional)'),input('date'),d),resSelect=field(crT('Study resources (optional)'),pick(ms.map(m=>[m.id,m.title+' · '+m.subject_name])),d),resNotes=field(crT('Chapter / pages (optional)'),area(2000),d);
   resSelect.multiple=true;resSelect.size=4;for(const opt of resSelect.options)opt.selected=false;
   const create=button(crT('Create task for group'),()=>{if(!subject.value||!title.value.trim()){say(crT('Choose a subject and enter a title.'));return}if(!confirm(crT('Create this task for the whole group?')))return;return write('cr_tasks',{semester_no:3,subject_name:subject.value,kind:kind.value,title:title.value.trim(),instructions:instructions.value.trim(),due_on:due.value||null,material_ids:[...resSelect.selectedOptions].map(x=>x.value),resource_notes:resNotes.value.trim()},create)});
   d.append(create);root.append(d);
   const statuses=ts.map(t=>{const s=ss.find(x=>x.task_id===t.id);return {t,s,state:s?.decision==='Approved'?'Completed':s?.decision==='Pending'?'Awaiting approval':s?.decision==='Rejected'?'Rejected':t.due_on&&t.due_on<moscowDay()?'Overdue':'Pending'}});
   const counts=node('div',undefined,'preview-kpis');
   for(const name of ['Pending','Overdue','Awaiting approval','Completed']){const k=node('div');k.append(node('strong',String(statuses.filter(x=>x.state===name).length)),node('small',crT(name)));counts.append(k)}root.append(counts);
   if(!ts.length)empty(crT('No academic tasks have been added yet.'));
   for(const {t,s,state} of statuses){
     const cc=card(t.title,[t.subject_name+' · '+crT(t.kind),crT(state),t.due_on?crT('Deadline: ')+t.due_on:crT('No deadline specified')],t.instructions);
     if(t.resource_notes)cc.append(node('p',t.resource_notes));
     for(const m of ms.filter(x=>t.material_ids.includes(x.id))){if(m.kind==='file')cc.append(button(crT('Download ')+m.title,()=>download(m,c)));else{const a=link(m.external_url,m.title);if(a)cc.append(a)}}
     if(s){cc.append(node('small',crT('Submitted: ')+s.submitted_on+(s.decision==='Approved'&&s.late_label?' · Late':'')));if(s.note)cc.append(node('p',s.note));
       if(s.decision==='Pending'){
         const late=!!s.deadline_on&&s.submitted_on>s.deadline_on;
         const decide=(decision,label,b)=>{if(!confirm('Confirm '+decision.toLowerCase()+'?'))return;return write('cr_task_submissions',{decision,late_label:label,decided_at:new Date().toISOString()},b,'?id=eq.'+s.id+'&decision=eq.Pending')};
         const row=node('div',undefined,'row');
         if(late){const mark=button(crT('Approve · Late'),()=>decide('Approved',true,mark));row.append(mark)}
         const approve=button(late?'Approve · No Late label':'Approve',()=>decide('Approved',false,approve)),reject=button(crT('Reject'),()=>decide('Rejected',null,reject));row.append(approve,reject);cc.append(row);
       }
     }else{
       const sub=node('details');sub.append(node('summary',crT('CR Admin · Record submission')));
       const date=field(crT('Actual submission date'),input('date'),sub);date.value=moscowDay();date.max=moscowDay();const note=field(crT('Note / evidence reference (optional)'),area(),sub);
       const b=button(crT('Save for review'),()=>{if(!date.value||date.value>moscowDay()){say(crT('Enter a valid actual submission date.'));return}return write('cr_task_submissions',{task_id:t.id,semester_no:3,student_id:c.student,submitted_on:date.value,deadline_on:t.due_on,note:note.value.trim()},b)});sub.append(b);cc.append(sub);
     }
     const clar=node('details');clar.append(node('summary',crT('Task Clarification')));
     for(const q of qs.filter(x=>x.task_id===t.id)){
       clar.append(node('p',q.question),node('small',q.reply?'CR reply: '+q.reply:'Awaiting CR reply'));
       if(!q.reply){const a=field(crT('CR reply'),area(),clar),b=button(crT('Save reply'),()=>{if(!a.value.trim()){say(crT('Enter your reply.'));return}return write('cr_task_questions',{reply:a.value.trim(),replied_at:new Date().toISOString()},b,'?id=eq.'+q.id+'&reply=is.null')});clar.append(b)}
     }
     const question=field(crT('Record a question on behalf of selected student (admin only)'),area(),clar),ask=button(crT('Save question'),()=>{if(!question.value.trim()){say(crT('Enter a question.'));return}return write('cr_task_questions',{task_id:t.id,semester_no:3,student_id:c.student,question:question.value.trim()},ask)});clar.append(ask);cc.append(clar);root.append(cc);
   }
   say(crT('Private admin preview · task records only. Student access and notifications remain off. Automatic task-to-presentation linking is not yet enabled.'));
 }
 async function exportReport(c,format='csv',displayedReport=null,downloadRow=null){try{
   if(!valid(c))return;
   if(format==='pdf'||format==='pdf-chat'){
     const report=displayedReport||(await loadAcademicReport(c))?.report;if(!report||!valid(c))return;
     const lang=crLocale()==='ru-RU'?'ru':'en';
     const telegram=new URLSearchParams(location.search).get('auth')==='telegram'||new URLSearchParams(location.hash.slice(1)).has('tgWebAppVersion')||!!(window.Telegram?.WebApp?.initData);
     if(!telegram||(!window.Telegram?.WebApp?.isVersionAtLeast?.('8.0')&&format==='pdf')){await crReportPDF.save(report,lang);return}
     let note=downloadRow?.nextElementSibling?.classList.contains('pd-pdf-status')?downloadRow.nextElementSibling:null;if(!note&&downloadRow){note=node('small',undefined,'pd-pdf-status');downloadRow.after(note);}
     const notify=(en,ru)=>{if(valid(c)){const message=tr(en,ru);if(note)note.textContent=message;say(message);}};
     notify('Preparing PDF…','Подготовка PDF…');
     const bytes=crReportPDF.create(report,lang);
     const api=window.Telegram?.WebApp;
     const native=typeof api?.downloadFile==='function'&&api.isVersionAtLeast?.('8.0');
     const send=async mode=>{const response=await fetch(base+'/functions/v1/cr-admin-pdf-send'+(mode==='download'?'?mode=download':''),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+c.auth,'Content-Type':'application/pdf'},body:bytes,cache:'no-store',signal:AbortSignal.timeout(25000)});const result=await response.json();if(!response.ok)throw Error('PDF delivery failed');return result;};
     try{
       if(native&&format!=='pdf-chat'){
         const result=await send('download');if(!valid(c))return;
         const url=new URL(result.url);if(url.origin!==new URL(base).origin||url.pathname!=='/functions/v1/cr-admin-pdf-send'||!url.searchParams.has('download'))throw Error('Invalid PDF link');
         api.downloadFile({url:url.href,file_name:'semester-3-personal-report.pdf'},accepted=>{if(accepted)notify('Download accepted by Telegram.','Загрузка подтверждена Telegram.');else notify('Download cancelled. Tap Download PDF to try again.','Загрузка отменена. Повторите попытку.');});
         return;
       }
       const result=await send('chat');if(result.sent!==true)throw Error('delivery failed');notify('PDF sent to your private Telegram chat.','PDF отправлен в ваш личный чат Telegram.');
     }catch(e){
       if(!valid(c))return;
       notify('Download failed. You can send the PDF to your private Telegram chat.','Загрузка не удалась. Можно отправить PDF в личный чат Telegram.');
       if(downloadRow&&!downloadRow.querySelector('.pd-pdf-direct')){const direct=button(tr('Send PDF to chat','Отправить PDF в чат'),async()=>{if(!valid(c)||direct.disabled)return;direct.disabled=true;try{const result=await send('chat');if(!result.sent)throw Error('send');notify('PDF sent to your private Telegram chat.','PDF отправлен в ваш личный чат Telegram.');}catch{notify('PDF delivery failed. Reopen the Mini App and try again.','Не удалось отправить PDF. Откройте мини-приложение снова.');}finally{direct.disabled=false;}});direct.className='pd-pdf-direct';downloadRow.append(direct);}
     }
     return;
   }
   const result=await loadAcademicReport(c);if(!result||!valid(c))return;
   const out=crAcademicReport.rows(result.report,crT),url=URL.createObjectURL(new Blob(['\ufeff'+out.map(r=>r.map(crAcademicReport.csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=url;a.download='semester-3-personal-report.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }catch(e){if(valid(c))say(e.message)}}
 function more(c){const report=card(crT('Personal Academic Report'),['Download the selected student’s recorded academic data.']);report.append(button(crT('Download CSV'),()=>exportReport(c)));root.append(report,card(crT('Contact CR'),['Planned · student account linking is not enabled.']));say(crT('Private admin preview. No student requests or messages are sent.'));}
 async function render(){generation++;root.replaceChildren();say('');for(const b of tabs.querySelectorAll('button'))b.classList.toggle('active',b.dataset.preview===view);
   if(!authOk()){say(crT('Connect and sign in online to preview student data.'));return;}if(!select.value){empty(crT('Choose a student to preview.'));return;}const c=context();try{if(view==='performance'){say(crT('Loading selected student records…'));await performance(c);}else if(view==='tasks'){say(crT('Loading tasks…'));await tasks(c);if(valid(c)){const lib=node('details',undefined,'preview-card');lib.append(node('summary',crT('Study Materials Library')));root.append(lib);await materials(c,lib);}}else if(view==='schedule'){let profiles=[];try{profiles=await loadProfessorDirectory()}catch(e){if(valid(c))say(crT('Professor profiles unavailable.'))}if(!valid(c))return;schedule(profiles);const info=node('details',undefined,'preview-card');info.id='professorDirectory';info.append(node('summary',crT('My Subjects & Teachers')));if(profiles.length)renderProfessorDirectory(info,profiles);else teachers(info);root.append(info);}else if(view==='notices'){say(crT('Loading ready notices…'));await notices(c);}else more(c);if(valid(c)&&typeof renderContextSupport==='function')await renderContextSupport(root,c,view,()=>valid(c));}catch(e){if(valid(c))say(e.message);}
 }
 const picker=$('pdPicker'),search=$('pdSearch'),studentList=$('pdStudents'),selectedLabel=$('pdSelected');
 function repaintPicker(){studentList.replaceChildren();if(!authOk()||$('studentPreview').hidden)return;const q=search.value.trim().toLocaleLowerCase();const people=reportRoster.filter(x=>x.name.toLocaleLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));selectedLabel.textContent=reportRoster.find(x=>x.id===select.value)?.name||tr('Select student','Выберите студента');for(const x of people){const b=button('',()=>{select.value=x.id;picker.open=false;search.value='';repaintPicker();render()});b.className='pd-student-option';b.setAttribute('aria-pressed',String(x.id===select.value));const initials=x.name.trim().split(/\s+/).slice(0,2).map(p=>p[0]||'').join('').toLocaleUpperCase();b.append(node('span',initials,'pd-avatar'),node('span',x.name),node('span','›','pd-arrow'));studentList.append(b);}if(!people.length)studentList.append(node('p',tr('No matching students','Студенты не найдены'),'pd-meta'));}
 search.addEventListener('input',repaintPicker);
 $('pdBack').onclick=()=>showTab('Home');
 const quickAssistant=$('quickAcademicAssistant');
 const labelAssistant=()=>{if(quickAssistant)quickAssistant.textContent=tr('Academic Assistant · Beta','Учебный помощник · Бета');};
 labelAssistant();document.addEventListener('cr-language-change',labelAssistant);
 if(quickAssistant)quickAssistant.onclick=()=>{if(!authOk())return;assistantRequested=true;view='performance';showTab('StudentPreview');};
 $('quickStudentPreview').onclick=()=>showTab('StudentPreview');tabs.onclick=e=>{const v=e.target.closest('button')?.dataset.preview;if(v){view=v;render();}};select.onchange=()=>{reportCache=null;repaintPicker();render()};
 window.openStudentPreview=()=>{if(authOk()&&new URLSearchParams(location.search).get('view')==='student-preview')document.body.classList.add('pd-mini-mode');const prior=select.value;select.replaceChildren(new Option(crT('Choose student'),''),...reportRoster.map(s=>new Option(s.name,s.id)));if(reportRoster.some(s=>s.id===prior))select.value=prior;search.value='';picker.open=!select.value;repaintPicker();reportCache=null;render();};
 window.clearStudentPreview=()=>{document.body.classList.remove('pd-mini-mode');generation++;reportCache=null;view='performance';assistantRequested=false;select.replaceChildren();studentList.replaceChildren();search.value='';selectedLabel.textContent=tr('Select student','Выберите студента');picker.open=false;root.replaceChildren();say('');};
 $('previewRefresh').onclick=()=>{repaintPicker();render()};
 document.addEventListener('cr-language-change',()=>{if(!$('studentPreview').hidden&&authOk()){repaintPicker();render();}});
 window.addEventListener('offline',()=>{if(!$('studentPreview').hidden){generation++;reportCache=null;studentList.replaceChildren();select.replaceChildren();search.value='';selectedLabel.textContent=tr('Select student','Выберите студента');root.replaceChildren();say(crT('Connect and sign in online to preview student data.'));}});
})();
