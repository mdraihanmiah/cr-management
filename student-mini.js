(()=>{"use strict";
const $=id=>document.getElementById(id),root=$("previewContent"),status=$("status"),tabs=$("tabs");
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const card=(title,lines=[],body="")=>{const c=node("article",undefined,"preview-card");c.append(node("strong",title));for(const l of lines)if(l)c.append(node("small",l));if(body)c.append(node("p",body));return c};
const translations={"Present":"Присутствовал","Absent":"Отсутствовал","Late":"Опоздал","Excused":"Уважительная причина","Medical Leave":"Больничный","Not recorded":"Не отмечено","Class":"Занятие","Presentations":"Презентации","Attendance not recorded":"Посещаемость не отмечена","Pending":"Ожидает","Overdue":"Просрочено","Awaiting approval":"На проверке","Rejected":"Отклонено","Completed":"Выполнено"};
const tr=(a,b)=>$("lang").value==="ru"?b:a,crT=x=>tr(x,translations[x]||x);
const labels={performance:["My Performance","Моя успеваемость"],tasks:["My Tasks","Мои задания"],notices:["Announcements","Объявления"],schedule:["Class Schedule","Расписание"]};
let data=null,report=null,pdfLaunch=null,view=new URLSearchParams(location.search).get("tab"),state="loading";
if(!Object.hasOwn(labels,view))view="performance";
 const statusStyle={'Present':['pd-present','✓','#8ce9b8'],'Absent':['pd-absent','×','#f6a4ae'],'Late':['pd-late','◷','#f7c66d'],'Excused':['pd-excused','–','#9bcaff'],'Medical Leave':['pd-medical','+','#c0aff8'],'Not recorded':['','·','#a8bbc7']};
 const fullDate=date=>{const parts=String(date).split('-');return parts.length===3?parts[2]+'.'+parts[1]:date};
 const badge=(d,duplicate)=>{const label=d.attendance||'Not recorded',conf=statusStyle[label]||statusStyle['Not recorded'];const x=node('span',fullDate(d.date)+(duplicate?' · '+d.number:'')+' '+conf[1],'pd-badge '+conf[0]);x.title=d.date+' · '+crT('Class')+' '+d.number+' · '+crT(label);x.setAttribute('aria-label',x.title);return x};
 const pdStat=(label,value,extra)=>{const x=node('div',undefined,'pd-stat');x.append(node('small',label),node('strong',String(value)));if(extra)x.append(node('small',extra));return x};
 function modernReport(root,report,combined=[]){
  const total=report.attendance,pres=report.presentation,kpi=node('div',undefined,'pd-overview'),hero=node('div',undefined,'pd-hero'),left=node('div'),ring=node('div',undefined,'pd-ring');
  left.append(node('h3',tr('Overall Attendance','Общая посещаемость')),node('div',total.percent===null?'—':total.percent+'%','pd-hero-value'),node('small',total.attended+' / '+total.eligible+' '+tr('counted classes','учтённых занятий')));
  ring.style.setProperty('--pd-percent',(total.percent??0)+'%');ring.append(node('span',total.percent===null?'—':total.percent+'%'));ring.setAttribute('aria-hidden','true');hero.append(left,ring);kpi.append(hero,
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
   const presentation=node('span',undefined,'pd-meta');presentation.textContent=tr('Presentations: ','Презентации: ')+course.given+' / '+(course.required===null?'—':course.required)+(course.awaiting?' · '+course.awaiting+tr(' awaiting review',' на проверке'):'');summary.append(presentation);
   const dates=node('span',undefined,'pd-badges'),counts=new Map();for(const d of course.classes)counts.set(d.date,(counts.get(d.date)||0)+1);for(const d of course.classes)dates.append(badge(d,counts.get(d.date)>1));if(!course.classes.length)dates.append(node('span',tr('No saved classes','Нет сохранённых занятий'),'pd-meta'));summary.append(dates);detail.append(summary);
   const history=node('div',undefined,'pd-history');if(course.teacher)history.append(node('small',course.teacher));
   history.append(node('p',crT('Present ')+course.present+crT(' · Late ')+course.late+crT(' · Absent ')+course.absent+crT(' · Excused ')+course.excused+crT(' · Medical Leave ')+course.medical),node('small',tr('Dated: ','С датой: ')+course.dated+tr(' · Undated: ',' · Без даты: ')+course.undated+tr(' · Approved later: ',' · Одобрено позже: ')+course.approved),node('small',course.required===null?tr('Presentation requirement not set.','Требование не задано.'):course.pending+tr(' presentations pending',' презентаций осталось')+(course.dueOn?' · '+course.dueOn:'')));
   for(const d of course.classes)history.append(card(d.date+' · '+crT('Class')+' '+d.number,[crT(d.attendance||'Attendance not recorded'),d.topics.length+' '+crT('Presentations')],d.topics.join('; ')));detail.append(history);list.append(detail);
  }
  root.append(list);
  const legend=node('div',undefined,'pd-legend');for(const [label,conf] of Object.entries(statusStyle)){const x=node('span'),dot=node('i');dot.style.color=conf[2];x.append(dot,document.createTextNode(crT(label)));legend.append(x);}root.append(legend);
  root.append(node('small',tr('Present and Late count as attended. Excused, Medical Leave and unmarked classes are excluded.','Присутствие и опоздание засчитываются. Уважительные причины, больничные и неотмеченные занятия исключены.'),'pd-meta'));
 }

function message(){
 if(state==="loading")return tr("Verifying Telegram account…","Проверка аккаунта Telegram…");
 if(state==="not_linked")return tr("Student access is not enabled for this Telegram account. Contact your CR.","Доступ для этого аккаунта не открыт. Обратитесь к старосте.");
 return tr("Open a fresh link from the Telegram bot. No password is required.","Откройте новую ссылку из бота Telegram. Пароль не нужен.");
}
function render(){
 document.documentElement.lang=$("lang").value;$("heading").textContent=tr("Student Dashboard","Кабинет студента");
 for(const b of tabs.querySelectorAll("button")){b.textContent=tr(...labels[b.dataset.tab]);b.classList.toggle("active",b.dataset.tab===view);b.setAttribute("aria-pressed",String(b.dataset.tab===view));}
 if(!data||!report){status.textContent=message();return;}
 status.hidden=true;$("identity").textContent=data.student.name;$("identity").hidden=false;tabs.hidden=false;root.hidden=false;root.replaceChildren();
 if(view==="performance"){modernReport(root,report,report.combined);const d=node("div",undefined,"pd-download"),csv=node("button",tr("Download report (CSV)","Скачать отчёт (CSV)")),pdf=node("button",tr("Download PDF","Скачать PDF"));csv.onclick=()=>{const text=crAcademicReport.rows(report,crT).map(r=>r.map(crAcademicReport.csvCell).join(",")).join("\r\n"),url=URL.createObjectURL(new Blob(["\ufeff"+text],{type:"text/csv;charset=utf-8"})),a=node("a");a.href=url;a.download="semester-3-personal-report.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)};pdf.onclick=async()=>{if(pdf.disabled)return;pdf.disabled=true;const original=pdf.textContent;pdf.textContent=tr("Preparing PDF…","Подготовка PDF…");let note=d.querySelector(".pd-pdf-status");if(!note){note=node("small",undefined,"pd-pdf-status");d.append(note);}note.textContent=tr("Preparing download…","Подготовка загрузки…");
 const api=window.Telegram?.WebApp;
 const request=async action=>{const r=await fetch("https://brfsrtjajvisnuvfzdhp.supabase.co/functions/v1/cr-student-mini",{method:"POST",headers:{"Content-Type":"application/json",apikey:"sb_publishable_1YqXsz4owL9dZypFg2-2OA_56xt8XIX"},cache:"no-store",body:JSON.stringify({session:data.downloadSession,action,language:$("lang").value})});const result=await r.json();if(!r.ok)throw Error("PDF request failed");return result;};
 try{if(typeof api?.downloadFile==="function"&&api.isVersionAtLeast?.("8.0")){const result=await request("download");const url=new URL(result.url);if(url.origin!=="https://brfsrtjajvisnuvfzdhp.supabase.co"||url.pathname!=="/functions/v1/cr-admin-pdf-send"||!url.searchParams.has("download"))throw Error("Invalid PDF link");api.downloadFile({url:url.href,file_name:"semester-3-personal-report.pdf"},accepted=>{note.textContent=accepted?tr("Download accepted by Telegram.","Загрузка подтверждена Telegram."):tr("Download cancelled. Try again.","Загрузка отменена. Повторите попытку.");});}else{const r=await request("send");if(!r.sent)throw Error("send");note.textContent=tr("PDF sent to your private Telegram chat.","PDF отправлен в личный чат Telegram.");}}
 catch{note.textContent=tr("Download unavailable. Reopen the Mini App or send the PDF to your chat.","Загрузка недоступна. Откройте приложение снова или отправьте PDF в чат.");if(!d.querySelector(".pd-pdf-direct")){const retry=node("button",tr("Send PDF to chat","Отправить PDF в чат"),"pd-pdf-direct");retry.onclick=async()=>{retry.disabled=true;try{const r=await request("send");if(!r.sent)throw Error("send");note.textContent=tr("PDF sent to your private Telegram chat.","PDF отправлен в личный чат Telegram.");}catch{note.textContent=tr("Reopen the Mini App to try again.","Откройте мини-приложение снова.");}finally{retry.disabled=false;}};d.append(retry);}}finally{pdf.disabled=false;pdf.textContent=original;}};
 d.append(csv,pdf);root.append(d);}
 if(view==="tasks"){for(const t of data.tasks){const r=report.tasks.find(x=>x.name===t.title&&x.subject===t.subject_name);root.append(card(t.title,[t.subject_name,crT(r?.state||"Pending"),t.due_on?tr("Deadline: ","Срок: ")+t.due_on:""],t.instructions||""));}if(!data.tasks.length)root.append(node("p",tr("No academic tasks yet.","Заданий пока нет.")));}
 if(view==="notices"){for(const n of data.notices)root.append(card(n.title,[n.priority,n.created_at?.slice(0,10)],n.body));if(!data.notices.length)root.append(node("p",tr("No announcements yet.","Объявлений пока нет.")));}
 if(view==="schedule"){const date=node("input");date.type="date";date.value=data.asOf;date.setAttribute("aria-label",tr("Class date","Дата занятий"));const list=node("div",undefined,"resource-list");function show(){list.replaceChildren();for(const s of data.schedule.filter(x=>x.class_date===date.value)){const c=card(tr(s.subject_en,s.subject_ru||s.subject_en),[s.start_time.slice(0,5)+" – "+s.end_time.slice(0,5)+" · "+s.class_type,s.location,s.teacher]);try{const u=new URL(s.webinar_url);if(u.protocol==="https:"&&!u.username&&!u.password){const a=node("a",tr("Open webinar","Открыть вебинар"));a.href=u.href;a.target="_blank";a.rel="noopener noreferrer";c.append(a)}}catch{}list.append(c);}if(!list.childElementCount)list.append(node("p",tr("No classes for this date.","Нет занятий на эту дату.")));}date.onchange=show;root.append(date,list);show();}
}
$("lang").onchange=render;for(const b of tabs.querySelectorAll("button"))b.onclick=()=>{view=b.dataset.tab;render()};
async function start(){
 const params=new URLSearchParams(location.hash.slice(1));let initData=params.get("tgWebAppData")||window.Telegram?.WebApp?.initData;
 if(!initData){state="denied";return render();}
 params.delete("tgWebAppData");params.delete("cr-login");history.replaceState(null,"",location.pathname+location.search+(params.size?"#"+params.toString():""));
 try{pdfLaunch=initData;const response=await fetch("https://brfsrtjajvisnuvfzdhp.supabase.co/functions/v1/cr-student-mini",{method:"POST",headers:{"Content-Type":"application/json",apikey:"sb_publishable_1YqXsz4owL9dZypFg2-2OA_56xt8XIX"},cache:"no-store",body:JSON.stringify({initData})});initData=null;const result=await response.json();if(!response.ok){pdfLaunch=null;state=result.code;return render();}report=crAcademicReport.build(result);data=result;state="ready";render();}
 catch{state="denied";data=null;report=null;pdfLaunch=null;render();}
}
render();start();
})();
