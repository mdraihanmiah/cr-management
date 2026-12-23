(()=>{"use strict";
const $=id=>document.getElementById(id),root=$("previewContent"),status=$("status"),tabs=$("tabs");
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const card=(title,lines=[],body="")=>{const c=node("article",undefined,"preview-card");c.append(node("strong",title));for(const l of lines)if(l)c.append(node("small",l));if(body)c.append(node("p",body));return c};
const translations={"Present":"Присутствовал","Absent":"Отсутствовал","Late":"Опоздал","Excused":"Уважительная причина","Medical Leave":"Больничный","Not recorded":"Не отмечено","Class":"Занятие","Presentations":"Презентации","Attendance not recorded":"Посещаемость не отмечена","Pending":"Ожидает","Overdue":"Просрочено","Awaiting approval":"На проверке","Rejected":"Отклонено","Completed":"Выполнено","Approved":"Одобрено","Open":"Открыто","Closed":"Закрыто","In progress":"В работе","Reversed":"Отменено","General":"Общее","Replied":"Ответ получен","Resolved":"Решено","Normal":"Обычное","Urgent":"Срочное","Important":"Важное","Lecture":"Лекция","Practice":"Практика","Personal Academic Report":"Личный академический отчёт","Group":"Группа","Semester":"Семестр","Subject":"Предмет","Required":"Требуется","Not configured":"Не настроено","Deadline":"Срок","Date":"Дата","Attendance":"Посещаемость","Task":"Задание","State":"Статус"};
const tr=(a,b)=>$("lang").value==="ru"?b:a,crT=x=>tr(x,translations[x]||x);
const labels={performance:["My Performance","Моя успеваемость"],tasks:["My Tasks","Мои задания"],notices:["Announcements","Объявления"],schedule:["Class Schedule","Расписание"]};
let correctionOpen=false,correctionNotice=false;
let data=null,report=null,pdfLaunch=null,view=new URLSearchParams(location.search).get("tab"),state="loading",selectedDay=null,expiresAt=0,expiryTimer=null,launchData=null,launchBusy=false,writeBusy=false;
const pendingWrites=new Map(), mutating=new Set(["read","support","correction","question","submit","share"]);
const online=()=>typeof navigator==="undefined"||navigator.onLine!==false;
const endpoint="https://brfsrtjajvisnuvfzdhp.supabase.co/functions/v1/cr-student-mini";
const publicKey="sb_publishable_1YqXsz4owL9dZypFg2-2OA_56xt8XIX";
try{const saved=localStorage.getItem("cr-student-language");if(saved==="ru"||saved==="en")$("lang").value=saved;}catch{}
if(!Object.hasOwn(labels,view))view="performance";
 const statusStyle={'Present':['pd-present','✓','#8ce9b8'],'Absent':['pd-absent','×','#f6a4ae'],'Late':['pd-late','◷','#f7c66d'],'Excused':['pd-excused','–','#9bcaff'],'Medical Leave':['pd-medical','+','#c0aff8'],'Not recorded':['','·','#a8bbc7']};
 const fullDate=date=>{const parts=String(date).split('-');if(parts.length!==3)return date;const d=new Date(date+'T12:00:00Z');return Number.isNaN(+d)?date:new Intl.DateTimeFormat($("lang").value==="ru"?"ru-RU":"en-GB",{day:"2-digit",month:"short",timeZone:"UTC"}).format(d)};
 const badge=(d,duplicate)=>{const label=d.attendance||'Not recorded',conf=statusStyle[label]||statusStyle['Not recorded'];const x=node('span',fullDate(d.date)+(duplicate?' · '+d.number:'')+' '+conf[1],'pd-badge '+conf[0]);x.title=d.date+' · '+crT('Class')+' '+d.number+' · '+crT(label);x.setAttribute('aria-label',x.title);return x};
 const pdStat=(label,value,extra)=>{const x=node('div',undefined,'pd-stat');x.append(node('small',label),node('strong',String(value)));if(extra)x.append(node('small',extra));return x};
 function modernReport(root,report,combined=[]){
  const total=report.attendance,pres=report.presentation,kpi=node('div',undefined,'pd-overview'),hero=node('div',undefined,'pd-hero'),left=node('div'),ring=node('div',undefined,'pd-ring');
  left.append(node('h3',tr('Overall Attendance','Общая посещаемость')),node('div',total.percent===null?'—':total.percent+'%','pd-hero-value'),node('small',total.attended+' / '+total.eligible+' '+tr('counted classes','учтённых занятий')));
  ring.style.setProperty('--pd-percent',(total.percent??0)+'%');ring.setAttribute('aria-hidden','true');hero.append(left,ring);kpi.append(hero);
  const known=pres.knownSubjects>0, complete=pres.completedTowardKnown, required=pres.required;
  const presentation=pdStat(tr('Presentations','Презентации'),known?complete+' / '+required:pres.given,known?tr('Configured requirements','Заданные требования'):tr('Confirmed · requirements not set','Подтверждено · требования не заданы'));
  if(known&&required>0){const bar=node('span',undefined,'pd-progress'),fill=node('span');fill.style.width=Math.min(100,100*complete/required)+'%';bar.append(fill);presentation.append(bar);}
  kpi.append(presentation);
  const outstanding=data.tasks.filter(t=>!data.submissions.some(s=>s.task_id===t.id&&["Pending","Approved"].includes(s.decision))).length;
  const important=data.notices.filter(n=>!n.acknowledged&&["Important","Urgent"].includes(n.priority)).length;
  const taskNotice=node('div',undefined,'pd-notice-summary');taskNotice.append(node('strong',tr('Tasks & notices','Задания и объявления')));
  const links=node('div',undefined,'pd-summary-links');
  for(const [tab,label] of [["tasks",outstanding+' '+tr('to submit','к сдаче')],["notices",important+' '+tr('unread important','важных непрочитанных')]]){const b=node('button',label);b.type='button';b.onclick=()=>{view=tab;render()};links.append(b)}
  taskNotice.append(links);kpi.append(taskNotice);root.append(kpi);
  if(combined.length){const combine=node('div',undefined,'preview-card');combine.append(node('strong',tr('Combined presentation requirements','Общие требования к презентациям')));for(const r of combined)combine.append(node('p',r.teacher+' · '+r.confirmed_count+' / '+r.required_count));combine.append(node('small',tr('Separate teacher totals; not added to individual subject counts.','Отдельные итоги преподавателя; не прибавляются к предметам.')));root.append(combine);}
  root.append(node('h3',tr('Subject performance','Успеваемость по предметам'),'pd-section-heading'));
  const list=node('div',undefined,'resource-list');
  for(const course of report.courseReports){
   const detail=node('details',undefined,'pd-course'),summary=node('summary'),title=node('span',undefined,'pd-course-name');
   title.append(node('span',course.name),node('span','⌄','pd-arrow'));summary.append(title);
   const meta=node('span',undefined,'pd-course-meta');meta.append(node('span',course.attended+'/'+course.eligible+' · '+tr('Attendance','Посещаемость')),node('strong',course.percent===null?'—':course.percent+'%'));summary.append(meta);
   const progress=node('span',undefined,'pd-progress'),fill=node('span');fill.style.width=(course.percent??0)+'%';if(course.percent!==null&&course.percent>=80)fill.style.background='#32b59b';progress.append(fill);summary.append(progress);
   const presentation=node('span',undefined,'pd-meta pd-presentation-line');presentation.append(node('span',tr('Presentations: ','Презентации: ')+course.given+' / '+(course.required===null?'—':course.required)));if(course.awaiting)presentation.append(node('span',course.awaiting+tr(' awaiting review',' на проверке'),'pd-review'));
   const dates=node('span',undefined,'pd-badges'),counts=new Map();for(const d of course.classes)counts.set(d.date,(counts.get(d.date)||0)+1);for(const d of course.classes)dates.append(badge(d,counts.get(d.date)>1));if(!course.classes.length)dates.append(node('span',tr('No saved classes','Нет сохранённых занятий'),'pd-meta'));summary.append(dates,presentation);detail.append(summary);
   const history=node('div',undefined,'pd-history');if(course.teacher)history.append(node('small',course.teacher));
   history.append(node('p',crT('Present')+' '+course.present+' · '+crT('Late')+' '+course.late+' · '+crT('Absent')+' '+course.absent+' · '+crT('Excused')+' '+course.excused+' · '+crT('Medical Leave')+' '+course.medical),node('small',tr('Dated: ','С датой: ')+course.dated+tr(' · Undated: ',' · Без даты: ')+course.undated+tr(' · Approved later: ',' · Одобрено позже: ')+course.approved),node('small',course.required===null?tr('Presentation requirement not set.','Требование не задано.'):course.pending+tr(' presentations pending',' презентаций осталось')+(course.dueOn?' · '+course.dueOn:'')));
   for(const d of course.classes)history.append(card(d.date+' · '+crT('Class')+' '+d.number,[crT(d.attendance||'Attendance not recorded'),d.topics.length+' '+crT('Presentations')],d.topics.join('; ')));detail.append(history);
   const item=node('div',undefined,'pd-course-wrap'),request=node('button',tr('✎ Request correction','✎ Запросить исправление'),'pd-correction-link');
   request.type='button';request.onclick=()=>{correctionOpen=true;const box=root.querySelector('.pd-correction-panel');if(box){box.open=true;box.scrollIntoView?.({behavior:'smooth',block:'start'});box.querySelector('summary')?.focus?.()}};
   item.append(detail,request);list.append(item);
  }
  root.append(list);
  const legendCard=node('div',undefined,'pd-legend-card'),legend=node('div',undefined,'pd-legend');for(const [label,conf] of Object.entries(statusStyle)){const x=node('span',undefined,'pd-legend-chip '+(conf[0]||'pd-unrecorded')),dot=node('i');dot.style.color=conf[2];x.append(dot,document.createTextNode(crT(label)));legend.append(x);}legendCard.append(legend);
  legendCard.append(node('small',tr('Present and Late count as attended. Excused, Medical Leave and unmarked classes are excluded.','Присутствие и опоздание засчитываются. Уважительные причины, больничные и неотмеченные занятия исключены.'),'pd-meta pd-legend-note'));root.append(legendCard);
 }

async function fetchJSON(options,timeoutMs){
 const controller=new AbortController();let timedOut=false;
 const timer=setTimeout(()=>{timedOut=true;controller.abort()},timeoutMs);
 try{
  const response=await fetch(endpoint,{...options,signal:controller.signal,cache:"no-store"});
  let result;try{result=await response.json()}catch{throw Error(tr("Service response unavailable. Try again shortly.","Ответ сервера недоступен. Повторите позже."))}
  return {response,result};
 }catch(e){if(timedOut)throw Error(tr("Connection timed out. Check your internet and refresh before retrying.","Время ожидания истекло. Проверьте интернет и обновите данные."));if(e.name==="TypeError"||e.name==="AbortError")throw Error(tr("Connection interrupted. Check your internet and try again.","Соединение прервано. Проверьте интернет и повторите."));throw e}
 finally{clearTimeout(timer)}
}
function sessionValid(){return !!data&&Date.now()<expiresAt}
function networkMessage(){if(data){const indicator=$("identity").querySelector(".pd-connection");if(indicator){indicator.textContent=online()?tr("● Online","● В сети"):tr("● Offline","● Нет сети");indicator.className="pd-connection"+(online()?"":" is-offline")}status.hidden=online();status.textContent=online()?"":tr("Offline · Showing last loaded records. Reconnect before sending changes.","Нет сети · Показаны последние загруженные данные. Подключитесь для отправки изменений.")}else if(!launchBusy)render()}
function requestUuid(){if(typeof crypto.randomUUID==="function")return crypto.randomUUID();const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const h=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}
const sessionApi=async(action,values={},file=null)=>{
 if(!sessionValid()){expire();throw Error(tr("Session expired. Open the bot again.","Сессия истекла. Откройте бота снова."))}
 if(!online())throw Error(tr("You are offline. Reconnect and try again. Nothing was sent.","Нет сети. Подключитесь и повторите. Ничего не отправлено."))
 const maxPdfMb=action==="submit"?20:5;
 if(file&&(file.size>maxPdfMb*1024*1024||!file.size||await file.slice(0,5).text()!=="%PDF-"))throw Error(tr("Select a valid PDF up to "+maxPdfMb+" MB.","Выберите корректный PDF до "+maxPdfMb+" МБ."))
 if(!sessionValid()){expire();throw Error(tr("Session expired. Reopen the bot.","Сессия истекла. Откройте бота снова."))}
 const signature=mutating.has(action)&&!file?JSON.stringify([action,values]):null;
 const request=signature&&pendingWrites.get(signature)||requestUuid();
 if(signature){if(pendingWrites.size>=50&&!pendingWrites.has(signature))throw Error(tr("Too many unresolved requests. Reopen the Mini App.","Слишком много незавершённых запросов. Откройте мини-приложение снова."));pendingWrites.set(signature,request)}
 const input={action,data:values,request,language:$("lang").value,session:data.downloadSession};
 const headers={apikey:publicKey};let body=JSON.stringify(input);
 if(file){const f=new FormData();f.append("input",body);f.append("file",file);body=f}else headers["Content-Type"]="application/json";
 const {response:r,result}=await fetchJSON({method:"POST",headers,body},file?(action==="submit"?120000:50000):35000);
 if([401,403].includes(r.status)||!sessionValid()){expire();throw Error(tr("Session expired or access changed. Reopen the bot.","Сессия истекла или доступ изменён. Откройте бота снова."))}
 if(!r.ok){
  if(signature&&[400,409,413,415,422].includes(r.status))pendingWrites.delete(signature);
  if(r.status===429)throw Error(tr("Too many requests. Wait a minute before retrying.","Слишком много запросов. Подождите минуту."))
  if(r.status>=500)throw Error(tr("Service temporarily unavailable. Refresh before retrying.","Сервис временно недоступен. Обновите данные перед повтором."))
  if(result?.code==="invalid_file"||r.status===413)throw Error(tr("Select a valid PDF up to "+maxPdfMb+" MB.","Выберите корректный PDF до "+maxPdfMb+" МБ."))
  if(result?.code==="upload_failed")throw Error(tr("PDF upload failed. Refresh to check the submission before retrying.","Не удалось загрузить PDF. Обновите данные перед повтором."))
  throw Error(tr("Check the entry and refresh before retrying.","Проверьте данные и обновите страницу."))
 }
 if(signature)pendingWrites.delete(signature);
 return result
};
function expire(){correctionOpen=correctionNotice=false;clearTimeout(expiryTimer);expiresAt=0;data=report=pdfLaunch=launchData=null;pendingWrites.clear();state="expired";root.replaceChildren();tabs.hidden=root.hidden=$("identity").hidden=true;$("identity").textContent="";status.hidden=false;render()}
async function reloadData(){const r=await sessionApi("refresh");if(!sessionValid())return;const built=crAcademicReport.build(r);if(r.student.id!==data.student.id||r.downloadSession!==data.downloadSession){expire();throw Error(tr("Session changed. Reopen the bot.","Сессия изменилась. Откройте бота снова."))}report=built;data=r;render()}
function panel(a,b){const x=node("details",undefined,"preview-card");x.append(node("summary",tr(a,b)));root.append(x);return x}
const uiPaths={info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 11v5m0-8h.01",check:"M21 11a9 9 0 1 1-5-7M8 11l4 4 9-9",history:"M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m4-1v6l4 2",inbox:"M4 4h16l2 10v5H2v-5L4 4zm-2 10h6l2 3h4l2-3h6",performance:"M3 3v18h18M8 16v-5m5 5V6m5 10v-8",tasks:"M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10",notices:"M3 11v4a2 2 0 0 0 2 2h3l3 5h3l-2-5 8 3V4L8 9H5a2 2 0 0 0-2 2zm5-2v8m12-6h2",schedule:"M5 5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2-3v6m10-6v6M3 11h18M7 15h2m4 0h2m-8 4h2",correction:"M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M15 5l4 4M10 15l1-5L19 2l4 4-8 8-5 1z",contact:"M21 11a9 9 0 0 1-9 9 9 9 0 0 1-4-.9L3 21l1.9-5A9 9 0 1 1 21 11z",subjects:"M3 3h5v18H3zM10 3h5v18h-5zM16 5l4-1 3 16-4 1zM4 7h3m4 0h3",pdf:"M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7",send:"M22 2 7 12l-5-3L22 2zm0 0-7 20-3-7L22 2M7 12l5 3",refresh:"M20 7a9 9 0 1 0 1 10M20 2v5h-5"};
function uiIcon(kind){if(!document.createElementNS)return node("span",undefined,"pd-ui-icon");const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("class","pd-ui-icon");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",uiPaths[kind]||uiPaths.performance);svg.append(p);return svg}
function iconButton(b,kind){const label=b.textContent;b.textContent="";b.append(uiIcon(kind),node("span",label));return b}
function styleActionPanel(box,kind,subtitle){box.className+=" pd-action-panel pd-action-"+kind;const summary=box.querySelector("summary"),title=summary.textContent,copy=node("span",undefined,"pd-action-copy");copy.append(node("strong",title),node("small",subtitle));summary.textContent="";summary.append(uiIcon(kind),copy)}
function field(parent,title,type="text",max=1500){const label=node("label",title),x=node("input");x.type=type;if(type==="file")x.accept="application/pdf";else x.maxLength=max;label.append(x);parent.append(label);return x}
function act(parent,title,fn,successText=null){
 const b=node("button",title),note=node("p",undefined,"pd-meta");b.type="button";note.setAttribute("role","status");note.setAttribute("aria-live","polite");parent.append(b,note);
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;note.textContent="…";try{const result=await fn();if(!data)return;if(result===true){note.textContent=successText||tr("Saved","Сохранено");try{await reloadData();if(data&&!successText)root.prepend(node("p",tr("Saved","Сохранено")))}catch{note.textContent=tr("Saved. Refresh to see changes.","Сохранено. Обновите страницу.")}return}note.textContent=result||""}catch(e){note.textContent=e.name==="TimeoutError"?tr("Refresh to check the result.","Обновите страницу для проверки."):e.message}finally{b.disabled=false}}
 return b;
}
function write(box,title,action,get,file,onSaved=null,successText=null){act(box,title,async()=>{if(writeBusy)throw Error(tr("Another request is being saved. Please wait.","Другой запрос сохраняется. Подождите."));const v=get(),f=file?.files?.[0];if("message" in v&&!v.message.trim()&&!(action==="submit"&&f))throw Error(tr("Enter a message.","Введите сообщение."));writeBusy=true;try{const result=await sessionApi(action,v,f);if(result?.ok!==true)throw Error(tr("No save confirmation. Refresh before retrying.","Нет подтверждения сохранения. Обновите данные."));if(onSaved)onSaved();return true}finally{writeBusy=false}},successText)}
function link(box,label,url){try{const u=new URL(url);if(u.protocol!=="https:"||u.username||u.password)return;const a=node("a",label);a.href=u.href;a.rel="noopener noreferrer";a.target="_blank";box.append(a)}catch{}}
// A searchable, accessible class picker for the correction form only.
// Keep the original select as a native fallback and submission value.
function enhanceCorrectionClassPicker(box,sel,eligible){
 const dialog=node("dialog",undefined,"pd-class-dialog");
 if(typeof dialog.showModal!=="function")return;
 const trigger=node("button",undefined,"pd-class-trigger"),label=node("span",tr("Select a class","Выберите занятие")),arrow=node("span","⌄","pd-class-trigger-arrow");
 trigger.type="button";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls","pdRecordedClassDialog");arrow.setAttribute("aria-hidden","true");trigger.append(label,arrow);
 dialog.id="pdRecordedClassDialog";dialog.setAttribute("aria-labelledby","pdRecordedClassTitle");
 const header=node("div",undefined,"pd-class-header"),title=node("strong",tr("Select a Recorded Class","Выберите проведённое занятие")),close=node("button","×","pd-class-close");
 title.id="pdRecordedClassTitle";close.type="button";close.setAttribute("aria-label",tr("Close class picker","Закрыть список занятий"));header.append(uiIcon("schedule"),title,close);
 const searchWrap=node("label",undefined,"pd-class-search-wrap"),search=node("input",undefined,"pd-class-search");search.type="search";search.placeholder=tr("Search class…","Найти занятие…");search.setAttribute("aria-label",tr("Search recorded classes","Поиск проведённых занятий"));search.autocomplete="off";searchWrap.append(node("span","⌕","pd-class-search-icon"),search);
 const list=node("div",undefined,"pd-class-list"),count=node("p",undefined,"pd-class-count");count.setAttribute("role","status");count.setAttribute("aria-live","polite");dialog.append(header,searchWrap,list,count);
 const timeRange=(session,subject)=>{
  const fmt=v=>typeof v==="string"&&/^\d{2}:\d{2}/.test(v)?v.slice(0,5):null;
  const direct=[fmt(session.start_time),fmt(session.end_time)];if(direct.every(Boolean))return direct.join(" – ");
  const norm=v=>String(v||"").trim().toLocaleLowerCase();
  const actual=(data.schedule||[]).filter(r=>r.class_date===session.class_date&&[r.subject_en,r.subject_ru].some(n=>norm(n)&&norm(n)===norm(subject)));
  const recorded=data.sessions.filter(r=>r.class_date===session.class_date&&r.subject_id===session.subject_id);
  if(actual.length===1&&recorded.length===1){const range=[fmt(actual[0].start_time),fmt(actual[0].end_time)];if(range.every(Boolean))return range.join(" – ")}
  return "";
 };
 const records=eligible.map(session=>{const subject=data.subjects.find(x=>x.id===session.subject_id)?.name||tr("Subject","Предмет"),attendance=data.attendance.find(a=>a.session_id===session.id)?.status,meta=session.class_date+" · "+tr("Class","Занятие")+" "+session.session_number,time=timeRange(session,subject);return {session,subject,attendance,meta,time,search:[subject,session.class_date,fullDate(session.class_date),meta,attendance,crT(attendance),time].join(" ").toLocaleLowerCase()}});
 function draw(){
  list.replaceChildren();const words=search.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean),found=records.filter(r=>words.every(w=>r.search.includes(w)));
  for(const r of found){const item=node("button",undefined,"pd-class-option"),copy=node("span",undefined,"pd-class-copy"),meta=node("span",undefined,"pd-class-meta"),conf=statusStyle[r.attendance]||statusStyle["Not recorded"],tag=node("span",undefined,"pd-class-status "+conf[0]);item.type="button";item.setAttribute("aria-pressed",String(sel.value===r.session.id));meta.append(uiIcon("schedule"),node("span",r.meta));copy.append(node("strong",r.subject),meta);if(r.time){const clock=node("span",undefined,"pd-class-meta");clock.append(node("span","◷","pd-class-clock"),node("span",r.time));copy.append(clock)}tag.append(node("i"),node("span",crT(r.attendance)));item.append(copy,tag);item.onclick=()=>{if(!sessionValid()){expire();return;}sel.value=r.session.id;sel.onchange();label.textContent=r.subject+" · "+r.meta;dialog.close();};list.append(item)}
  count.textContent=found.length?tr(found.length+" recorded classes",found.length+" занятий"):tr("No matching classes","Занятия не найдены");if(!found.length)list.append(node("p",tr("No classes match your search.","Нет занятий по вашему запросу."),"pd-class-empty"));
 }
 search.oninput=draw;close.onclick=()=>dialog.close();dialog.onclose=()=>{trigger.setAttribute("aria-expanded","false");trigger.focus?.({preventScroll:true})};
 dialog.onclick=e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}};
 trigger.onclick=()=>{if(!sessionValid()){expire();return;}search.value="";draw();dialog.showModal();trigger.setAttribute("aria-expanded","true");close.focus?.({preventScroll:true})};
 sel.hidden=true;box.append(trigger,dialog);
}
function correctionPanel(){
 const box=panel("Record Correction Request","Запрос на исправление посещаемости");box.className="preview-card pd-correction-panel";styleActionPanel(box,"correction",tr("Submit attendance correction for class record","Отправить запрос на исправление посещаемости"));box.open=correctionOpen;box.ontoggle=()=>{correctionOpen=box.open};
 const body=node("div",undefined,"pd-correction-body");box.append(body);
 const titled=(tag,kind,text,cls)=>{const e=node(tag,undefined,cls);e.append(uiIcon(kind),node("span",text));return e};
 const pending=data.corrections.filter(c=>c.decision==="Pending");
 body.append(titled("div","info",tr("CR Review Required","Требуется проверка старостой"),"pd-correction-review"));
 body.append(node("p",tr("Choose a recorded class, select the correct status, and explain the mistake. CR must approve before attendance changes.","Выберите занятие, правильный статус и укажите причину. Изменения вступят в силу после проверки старостой."),"pd-correction-intro"));
 if(correctionNotice){const confirmation=node("p",tr("Request received. Pending CR review; attendance is unchanged until approval.","Запрос получен. Ожидает проверки старостой; посещаемость не меняется до подтверждения."),"pd-correction-confirm");confirmation.setAttribute("role","status");body.append(confirmation)}
 const states=["Present","Absent","Late","Excused","Medical Leave"];
 const eligible=data.sessions.filter(s=>data.attendance.some(a=>a.session_id===s.id&&states.includes(a.status))&&!pending.some(c=>c.session_id===s.id));
 if(eligible.length){
  const form=node("div",undefined,"pd-correction-form");body.append(form);
  const classField=node("div",undefined,"pd-correction-field");
  const classLabel=titled("label","schedule",tr("Recorded Class","Проведённое занятие"),"pd-correction-label");classLabel.htmlFor="pdCorrectionClass";classField.append(classLabel);
  const sel=node("select");sel.id="pdCorrectionClass";sel.setAttribute("aria-label",tr("Recorded Class","Проведённое занятие"));sel.append(new Option(tr("Select a class","Выберите занятие"),""));
  for(const s of eligible){const a=data.attendance.find(a=>a.session_id===s.id);sel.append(new Option((data.subjects.find(x=>x.id===s.subject_id)?.name||"")+" · "+s.class_date+" · "+tr("Class","Занятие")+" "+s.session_number+" · "+crT(a.status),s.id))}classField.append(sel);
  const desired=node("select");desired.id="pdCorrectionStatus";const current=node("small",tr("Select a class first","Сначала выберите занятие"),"pd-correction-current");current.setAttribute("role","status");
  function choices(){const a=data.attendance.find(a=>a.session_id===sel.value);current.textContent=a?tr("Current status: ","Текущий статус: ")+crT(a.status):tr("Select a class first","Сначала выберите занятие");desired.replaceChildren(new Option(tr("Select correct status","Выберите правильный статус"),""),...(a?states.filter(x=>x!==a.status).map(x=>new Option(crT(x),x)):[]));desired.value=a?.status==="Absent"?"Present":"";desired.disabled=!a;}
  sel.onchange=choices;choices();enhanceCorrectionClassPicker(classField,sel,eligible);const trigger=classField.querySelector(".pd-class-trigger");if(trigger){trigger.id="pdCorrectionClassTrigger";classLabel.htmlFor=trigger.id}classField.append(current);form.append(classField);
  const statusField=node("div",undefined,"pd-correction-field"),statusLabel=titled("label","check",tr("Requested Status","Запрашиваемый статус"),"pd-correction-label");statusLabel.htmlFor=desired.id;statusField.append(statusLabel,desired);form.append(statusField);
  const reasonField=node("div",undefined,"pd-correction-field"),label=titled("label","correction",tr("Reason / Explanation (required)","Причина / пояснение (обязательно)"),"pd-correction-label"),reason=node("textarea");reason.id="pdCorrectionReason";label.htmlFor=reason.id;reason.rows=3;reason.maxLength=1500;reason.required=true;reason.placeholder=tr("Explain the attendance mistake (e.g., technical error, arrived late, excused delay)…","Объясните ошибку посещаемости (например, техническая ошибка, опоздание, уважительная причина)…");reasonField.append(label,reason);form.append(reasonField);
  write(form,tr("Send correction request","Отправить запрос на исправление"),"correction",()=>{correctionOpen=true;if(!sel.value)throw Error(tr("Select a class first.","Сначала выберите занятие."));const a=data.attendance.find(a=>a.session_id===sel.value);if(!a||!states.includes(desired.value)||desired.value===a.status)throw Error(tr("Select the correct status.","Выберите правильный статус."));if(!reason.value.trim())throw Error(tr("Enter the reason before sending.","Укажите причину перед отправкой."));return {id:sel.value,requested:desired.value,message:reason.value.trim()}},null,()=>{correctionNotice=true;correctionOpen=true},tr("Request received. Pending CR review.","Запрос получен. Ожидает проверки."));
  const send=form.querySelector(":scope > button");if(send){send.classList.add("pd-correction-send");iconButton(send,"send")}
 }else body.append(node("p",tr("No recorded classes available for a new correction request.","Нет занятий для нового запроса."),"pd-correction-empty"));
 const history=node("div",undefined,"pd-correction-history");history.append(titled("h3","history",tr("Correction history","История запросов")+" · "+pending.length+" "+crT("Pending"),"pd-correction-history-title"));
 if(!data.corrections.length)history.append(titled("div","inbox",tr("No correction requests yet.","Запросов пока нет."),"pd-correction-empty"));
 for(const c of data.corrections){const s=data.sessions.find(a=>a.id===c.session_id),subject=data.subjects.find(x=>x.id===s?.subject_id)?.name;history.append(card((subject||"")+" · "+(s?.class_date||"")+" · "+tr("Class","Занятие")+" "+(s?.session_number||"")+" · "+crT(c.decision),[c.old_status&&c.requested_status?crT(c.old_status)+" → "+crT(c.requested_status):"",c.reason,c.decision_note,c.created_at?new Date(c.created_at).toLocaleString($("lang").value==="ru"?"ru-RU":"en-GB",{timeZone:"Europe/Moscow"}):""]))}
 body.append(history);
}
function contacts(){
 const help=panel("Contact Representative","Связаться со старостой");styleActionPanel(help,"contact",tr("Message your class representative or request presentation credit","Написать старосте или отправить запрос по презентации"));
 const subject=node("select");for(const [v,a,b] of [["General","General","Общий вопрос"],["Performance","Presentation team claim","Участие в презентации"],["Technical","Technical","Технический вопрос"]])subject.append(new Option(tr(a,b),v));
 help.append(subject);const msg=field(help,tr("Question or presentation details","Вопрос или сведения о презентации"));
 write(help,tr("Send to CR","Отправить старосте"),"support",()=>({category:subject.value,message:msg.value}));
 for(const r of data.support||[])help.append(card(r.message,[crT(r.status),r.reply]));
 const box=panel("My Subjects & Teachers","Предметы и преподаватели");styleActionPanel(box,"subjects",tr("View courses, instructors, and class requirements","Предметы, преподаватели и требования к занятиям"));
 for(const t of data.teachers||[])box.append(card(t.subject,[t.name,t.email,t.phone,t.telegram,t.office,t.hours]));
 if(!data.teachers?.length)for(const s of data.subjects)box.append(card(s.name,[s.teacher]));
}
function library(){
 const lib=panel("Study Materials Library","Учебные материалы");
 for(const m of data.materials||[]){
 const c=card(m.title,[m.subject_name,m.description]);lib.append(c);
 if(m.state!=="ready"){c.append(node("small",tr("Awaiting CR approval","На проверке у старосты")));continue}
 if(m.kind==="link")link(c,tr("Open","Открыть"),m.external_url);
 else act(c,tr("Get file","Получить файл"),async()=>{const r=await sessionApi("material",{id:m.id});link(c,tr("Download · 90 seconds","Скачать · 90 секунд"),r.url)})
 }
 const sel=node("select");for(const s of data.subjects)sel.append(new Option(s.name,s.name));lib.append(node("p",tr("Share with CR for review","Предложить материал")),sel);
 const title=field(lib,tr("Title","Название"),"text",200),url=field(lib,tr("HTTPS link or PDF","Ссылка HTTPS или PDF"),"url"),f=field(lib,"PDF · 5 MB","file");
 write(lib,tr("Submit for review","На проверку"),"share",()=>({message:title.value,subject:sel.value,url:url.value.trim()}),f)
}
function tasks(){
 const lawId="65d6e075-8c28-4a14-9402-10e208082bba";
 const completed=t=>data.submissions.some(s=>s.task_id===t.id&&["Pending","Approved"].includes(s.decision));
 const open=data.tasks.filter(t=>!completed(t));
 const heading=node("h3",undefined,"pd-task-heading");heading.append(node("span",tr("To submit ·","К сдаче ·")),node("span",open.length+" "+tr(open.length===1?"task":"tasks","зад."),"pd-task-count"));root.append(heading);
 if(!open.length)root.append(node("p",tr("No pending tasks.","Нет заданий к сдаче.")));
 for(const t of data.tasks){
  if(t.id===lawId){
   if(completed(t))continue;
   const c=node("article",undefined,"preview-card pd-law-task");root.append(c);
   c.append(node("h2",tr("Private International Law","Международное частное право")),node("p",tr("Cases 1–5","Кейсы 1–5"),"pd-law-subtitle"));
   const badges=node("div",undefined,"pd-law-badges");badges.append(node("span",tr("Law Studies","Правоведение"),"pd-law-subject"),node("span",tr("⌛ Pending Submission","⌛ Ожидает сдачи"),"pd-law-pending"));c.append(badges);
   const deadline=node("div",undefined,"pd-law-deadline"),line=node("div",undefined,"pd-law-deadline-title");line.append(uiIcon("schedule"),node("strong",tr("Deadline: 09 January 2027","Срок: 09 января 2027")));deadline.append(line,node("p",tr("Before 10 January 2027","До 10 января 2027"),"pd-law-date"));
   const days=Math.round((Date.parse("2027-01-09")-Date.parse(data.asOf))/86400000);
   deadline.append(node("p",Number.isFinite(days)?days>0?tr("⚠ Due in "+days+" day"+(days===1?"":"s"),"⚠ Осталось дней: "+days):days===0?tr("⚠ Due today","⚠ Срок сегодня"):tr("⚠ Deadline passed","⚠ Срок прошёл"):tr("23:59 Moscow time","23:59 МСК"),"pd-law-days"));c.append(deadline);
   c.append(node("h3",tr("How to submit","Как сдать")),node("p",tr("Complete all five cases (1–4 and the Final Case) in ONE file. Write your full name and group number on the first page. Send the file directly to the professor’s Law Studies Telegram group.","Решите все пять кейсов (1–4 и Final Case) в ОДНОМ файле. На первой странице укажите ФИО и номер группы. Отправьте файл в Telegram-группу преподавателя по правоведению.")));
   c.append(node("h3",tr("📌 Task Topic","📌 Тема задания")));
   const topic=node("div",undefined,"pd-law-topic");topic.append(node("strong",tr("Private International Law: Comprehensive Cases 1–5 Analysis","Международное частное право: анализ кейсов 1–5")),node("p",tr("• Final Case review\n• Law studies requirement","• Анализ Final Case\n• Задание по правоведению")));c.append(topic);
   const attachment=node("div",undefined,"pd-law-file");c.append(attachment);
   const file=act(attachment,tr("Get assignment in Telegram · DOCX","Получить задание в Telegram · DOCX"),async()=>{
    const r=await sessionApi("assignmentFile",{id:t.id});
    if(!r?.ok)throw Error(tr("Please retry.","Повторите попытку."));
    return tr("Check your private chat with this bot.","Откройте личный чат с ботом.");
   });iconButton(file,"pdf");
   const confirm=node("div",undefined,"pd-law-confirm");c.append(confirm);
   confirm.append(node("h3",tr("✓ Already submitted somewhere else?","✓ Уже отправили работу?")));
   const done=act(confirm,tr("Mark as Submitted","Отметить сданным"),async()=>{
    if(!check.checked)return tr("Confirm that you submitted your file first.","Сначала подтвердите отправку файла.");
    if(writeBusy)throw Error(tr("Another request is being saved. Please wait.","Другой запрос сохраняется. Подождите."));
    writeBusy=true;check.disabled=true;
    try{const r=await sessionApi("submit",{id:t.id,version:"external-confirm-v1"});
     if(!r?.ok)throw Error(tr("Please refresh.","Обновите страницу."));
     data.tasks=data.tasks.filter(x=>x.id!==t.id);render();return true;
    }finally{writeBusy=false;check.disabled=false}
   });done.className="pd-law-done";iconButton(done,"tasks");
   done.append(node("small",tr("Remove from pending list – mark as completed","Убрать из списка ожидающих заданий")));
   const label=node("label",undefined,"pd-law-toggle"),check=node("input");check.type="checkbox";
   const copy=node("span",undefined,"pd-law-toggle-copy");copy.append(node("span",tr("I already submitted this in the professor’s Telegram group","Я уже отправил(а) файл в Telegram-группу преподавателя")),node("small",tr("Self-reported submission · removes task from pending","Отметка об отправке · убирает задание из списка ожидающих")));
   label.append(check,copy);confirm.append(label);done.disabled=true;check.onchange=()=>{done.disabled=!check.checked||writeBusy};
   for(const q of (data.questions||[]).filter(q=>q.task_id===t.id))c.append(card(q.question,[q.reply||tr("Awaiting reply","Ожидает ответа")]));
   const question=field(c,tr("Question about this task","Вопрос по заданию"));write(c,tr("Ask CR","Спросить старосту"),"question",()=>({id:t.id,message:question.value}));
   continue;
  }
 const s=data.submissions.filter(x=>x.task_id===t.id).sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||"")))[0],late=t.due_on&&t.due_on<data.asOf;
 const c=card(t.title,[t.subject_name,s?crT(s.decision):tr("Not submitted","Не сдано"),t.due_on,late&&s?.decision!=="Approved"&&(!s||s.decision==="Rejected")?tr("Deadline passed · late submission allowed","Срок прошёл · можно сдать позже"):"",t.resource_notes],t.instructions);root.append(c);
 if(!s||s.decision==="Rejected"){const topic=field(c,tr("Topic","Тема"),"text",200),msg=field(c,tr("Answer or note","Ответ или комментарий")),f=field(c,"PDF · 20 MB","file");write(c,s?tr("Resubmit","Сдать повторно"):tr("Submit","Сдать"),"submit",()=>({id:t.id,topic:topic.value,message:msg.value}),f)}
 for(const q of (data.questions||[]).filter(q=>q.task_id===t.id))c.append(card(q.question,[q.reply||tr("Awaiting reply","Ожидает ответа")]));
 const question=field(c,tr("Question about this task","Вопрос по заданию"));write(c,tr("Ask CR","Спросить старосту"),"question",()=>({id:t.id,message:question.value}))
 }
 library()
}
function notices(){for(const n of data.notices){const c=card(n.title,[crT(n.priority),n.created_at?.slice(0,10)],n.body);root.append(c);if(n.acknowledged)c.append(node("small",tr("✓ Read","✓ Прочитано")));else write(c,tr("Confirm read","Подтвердить прочтение"),"read",()=>({id:n.id,version:n.updated_at}))}if(!data.notices.length)root.append(node("p",tr("No announcements yet.","Объявлений пока нет.")))}
function message(){
 if(state==="offline")return tr("No internet connection. Connect to the internet, then retry.","Нет подключения к интернету. Подключитесь и повторите.");
 if(state==="unavailable")return tr("The service is temporarily unavailable. Try again, or reopen the Mini App from the bot.","Сервис временно недоступен. Повторите попытку или откройте мини-приложение из бота.");
 if(state==="loading")return tr("Verifying Telegram account…","Проверка аккаунта Telegram…");
 if(state==="expired")return tr("Your private session expired. Reopen the Mini App from the bot.","Сессия истекла. Откройте мини-приложение из бота.");
 if(state==="not_linked")return tr("Student access is not enabled for this Telegram account. Contact your CR.","Доступ для этого аккаунта не открыт. Обратитесь к старосте.");
 return tr("Open a fresh link from the Telegram bot. No password is required.","Откройте новую ссылку из бота Telegram. Пароль не нужен.");
}
function render(){
 document.documentElement.lang=$("lang").value;$("heading").textContent="Moscow Poly | 251-623";
 for(const b of tabs.querySelectorAll("button")){b.textContent=tr(...labels[b.dataset.tab]);iconButton(b,b.dataset.tab);b.classList.toggle("active",b.dataset.tab===view);b.setAttribute("aria-pressed",String(b.dataset.tab===view));}
 if(!data||!report){status.hidden=false;status.textContent=message();if(launchData&&!launchBusy&&["offline","unavailable"].includes(state)){const retry=node("button",tr("Retry connection","Повторить подключение"));retry.onclick=start;status.append(retry)}return;}
 const identity=$("identity"),profile=node("span",undefined,"pd-profile-row"),initials=String(data.student.name||"").trim().split(/\s+/).slice(0,2).map(p=>p[0]||"").join("").toUpperCase(),info=node("span",undefined,"pd-profile-text"),chips=node("span",undefined,"pd-profile-chips");
 profile.append(node("span",initials,"pd-avatar"),info);info.append(node("strong",data.student.name),node("span",tr("Group 251-623 · Semester 3","Группа 251-623 · Семестр 3"),"pd-profile-subtitle"));chips.append(node("span",undefined,"pd-connection"),node("span",tr("Private student account","Личный кабинет"),"pd-profile-role"));identity.replaceChildren(profile,chips);identity.hidden=false;networkMessage();tabs.hidden=false;root.hidden=false;root.replaceChildren();
 if(view==="performance"){modernReport(root,report,report.combined);correctionPanel();const d=node("div",undefined,"pd-download pd-reports-download"),csv=node("button",tr("Download report (CSV)","Скачать отчёт (CSV)")),pdf=node("button",tr("Download PDF","Скачать PDF"));d.append(node("h3",tr("Reports & downloads","Отчёты и загрузки"),"pd-reports-title"));csv.onclick=()=>{if(!sessionValid()){expire();return;}const text=crAcademicReport.rows(report,crT).map(r=>r.map(crAcademicReport.csvCell).join(",")).join("\r\n"),url=URL.createObjectURL(new Blob(["\ufeff"+text],{type:"text/csv;charset=utf-8"})),a=node("a");a.href=url;a.download="semester-3-personal-report.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};iconButton(csv,"performance");d.append(csv);root.append(d);
 const downloadButton=act(d,tr("Download PDF","Скачать PDF"),async()=>{
 const api=window.Telegram?.WebApp;
 if(!sessionValid()){expire();return;}if(!online()||!api?.downloadFile||!api.isVersionAtLeast?.("8.0")){await crReportPDF.save(report,$("lang").value);return tr("If no file appears, use Send PDF to chat.","Если файла нет, отправьте PDF в чат.")}
 const r=await sessionApi("download"),url=new URL(r.url);
 if(url.origin!=="https://brfsrtjajvisnuvfzdhp.supabase.co"||url.pathname!=="/functions/v1/cr-admin-pdf-send"||!url.searchParams.has("download"))throw Error("PDF");
 const ok=await new Promise((resolve,reject)=>{const t=setTimeout(()=>resolve(false),30000);try{api.downloadFile({url:url.href,file_name:"semester-3-personal-report.pdf"},v=>{clearTimeout(t);resolve(v)})}catch(e){clearTimeout(t);reject(e)}});
 return ok?tr("Download accepted","Загрузка подтверждена"):tr("No confirmation. Use Send PDF to chat.","Нет подтверждения. Отправьте PDF в чат.")});
 iconButton(downloadButton,"pdf");const sendButton=act(d,tr("Send PDF to chat","Отправить PDF в чат"),async()=>{if(!(await sessionApi("send")).sent)throw Error("PDF");return tr("Sent to your private Telegram chat","Отправлено в личный чат")});
 iconButton(sendButton,"send");contacts()}





 if(view==="tasks")tasks();
 if(view==="notices")notices();
 if(view==="schedule"){const date=node("input");date.type="date";date.value=selectedDay||data.asOf;date.setAttribute("aria-label",tr("Class date","Дата занятий"));const list=node("div",undefined,"resource-list");function show(){list.replaceChildren();for(const s of data.schedule.filter(x=>x.class_date===date.value)){const c=card(tr(s.subject_en,s.subject_ru||s.subject_en),[s.start_time.slice(0,5)+" – "+s.end_time.slice(0,5)+" · "+crT(s.class_type),s.location,s.teacher]);try{const u=new URL(s.webinar_url);if(u.protocol==="https:"&&!u.username&&!u.password){const a=node("a",tr("Open webinar","Открыть вебинар"));a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";c.append(a)}}catch{}list.append(c);}if(!list.childElementCount)list.append(node("p",tr("No classes for this date.","Нет занятий на эту дату.")));}date.onchange=()=>{selectedDay=date.value;show()};const controls=node("div",undefined,"pd-download");for(const [label,fn] of [[tr("Today","Сегодня"),()=>data.asOf],[tr("Next class day","Следующий учебный день"),()=>data.schedule.map(x=>x.class_date).filter(d=>d>date.value).sort()[0]]]){const b=node("button",label);b.type="button";b.onclick=()=>{const next=fn();if(next){date.value=selectedDay=next;show()}else{const note=node("small",tr("No later classes in the imported schedule.","В расписании нет более поздних занятий."));if(!controls.querySelector("small"))controls.append(note)}};controls.append(b)}root.append(date,controls,list);show();}
 const refreshButton=act(root,tr("Refresh","Обновить"),reloadData);if(view==="performance"){refreshButton.className="pd-performance-refresh";iconButton(refreshButton,"refresh")}
}
$("lang").onchange=()=>{try{localStorage.setItem("cr-student-language",$("lang").value)}catch{}render()};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&data&&Date.now()>=expiresAt)expire()});
 if(typeof window.addEventListener==="function"){window.addEventListener("offline",networkMessage);window.addEventListener("online",networkMessage)}for(const b of tabs.querySelectorAll("button"))b.onclick=()=>{view=b.dataset.tab;render()};
async function start(){
 if(launchBusy||data)return;
 const params=new URLSearchParams(location.hash.slice(1));
 if(!launchData)launchData=params.get("tgWebAppData")||window.Telegram?.WebApp?.initData||null;
 if(!launchData){state="denied";return render()}
 params.delete("tgWebAppData");params.delete("cr-login");history.replaceState(null,"",location.pathname+location.search+(params.size?"#"+params.toString():""));
 if(!online()){state="offline";return render()}
 launchBusy=true;state="loading";render();
 try{
  const {response,result}=await fetchJSON({method:"POST",headers:{"Content-Type":"application/json",apikey:publicKey},body:JSON.stringify({initData:launchData})},25000);
  if(!response.ok){state=response.status>=500||response.status===429?"unavailable":result?.code==="not_linked"?"not_linked":result?.code==="expired"?"expired":"denied";if(state!=="unavailable")launchData=null;return}
  launchData=null;const built=crAcademicReport.build(result);
  const expiry=Number(String(result.downloadSession||"").split(".")[1])*1000;
  if(!Number.isFinite(expiry)||expiry<=Date.now()){expire();return}
  data=result;report=built;state="ready";expiresAt=Math.min(expiry,Date.now()+900000);expiryTimer=setTimeout(expire,Math.max(0,expiresAt-Date.now()));
 }catch{state=online()?"unavailable":"offline";data=null;report=null;pdfLaunch=null}
 finally{launchBusy=false;render()}
}
render();start();
})();
