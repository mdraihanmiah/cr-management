/* Pure report calculations. No network, storage or UI. */
(()=>{
 'use strict';
 const statuses=['Present','Absent','Late','Excused','Medical Leave'];
 const count=(rows,status)=>rows.filter(r=>r.status===status).length;
 function tally(rows){
  const present=count(rows,'Present'),late=count(rows,'Late'),absent=count(rows,'Absent'),excused=count(rows,'Excused'),medical=count(rows,'Medical Leave'),attended=present+late,eligible=attended+absent;
  return {present,late,absent,excused,medical,attended,eligible,excluded:excused+medical,percent:eligible?Math.round(attended/eligible*1000)/10:null};
 }
 const ensure=(condition,message)=>{if(!condition)throw Error(message)};
 function build({student,subjects,sessions,attendance,presentations,requirements,corrections,tasks,submissions,supplements=[],combined=[],asOf}){
  ensure(student?.id&&student.name,'Selected student is missing');
  const ids=new Set(sessions.map(s=>s.id)),subjectIds=new Set(subjects.map(s=>s.id));
  ensure(ids.size===sessions.length,'Duplicate academic session');
  ensure(subjectIds.size===subjects.length,'Duplicate subject');
  ensure(sessions.every(s=>subjectIds.has(s.subject_id)),'Session subject is unavailable');
  ensure([...attendance,...presentations,...corrections,...submissions,...supplements,...combined].every(r=>r.student_id===student.id),'Mixed student data blocked');
  ensure([...attendance,...presentations,...corrections].every(r=>ids.has(r.session_id)),'Record session is unavailable');
  ensure(new Set(attendance.map(r=>r.session_id)).size===attendance.length&&attendance.every(r=>statuses.includes(r.status)),'Invalid or duplicate attendance');
  ensure(new Set(presentations.map(r=>r.id)).size===presentations.length,'Duplicate presentation record');
  ensure(new Set(requirements.map(r=>r.subject_id)).size===requirements.length&&requirements.every(r=>subjectIds.has(r.subject_id)&&Number.isInteger(r.required_count)&&r.required_count>=0),'Invalid presentation requirement');
  ensure(new Set(supplements.map(r=>r.subject_id)).size===supplements.length&&supplements.every(r=>subjectIds.has(r.subject_id)&&[r.presented_undated,r.submitted_later,r.approved_later,r.rejected_later].every(n=>Number.isInteger(n)&&n>=0)&&r.approved_later+r.rejected_later<=r.submitted_later),'Invalid presentation supplement');
  const courseReports=subjects.map(subject=>{
   const classes=sessions.filter(s=>s.subject_id===subject.id).map(s=>({date:s.class_date,number:s.session_number,id:s.id,attendance:attendance.find(r=>r.session_id===s.id)?.status??null,topics:presentations.filter(r=>r.session_id===s.id).map(r=>r.topic)}));
   const a=tally(classes.map(c=>({status:c.attendance}))),dated=classes.reduce((n,c)=>n+c.topics.length,0),extra=supplements.find(r=>r.subject_id===subject.id),undated=extra?.presented_undated??0,approved=extra?.approved_later??0,awaiting=(extra?.submitted_later??0)-approved-(extra?.rejected_later??0),given=dated+undated+approved,req=requirements.find(r=>r.subject_id===subject.id);
   return {id:subject.id,name:subject.name,teacher:subject.teacher||'',classes,...a,given,dated,undated,approved,awaiting,required:req?.required_count??null,dueOn:req?.due_on??null,pending:req?Math.max(0,req.required_count-given):null,unrecorded:classes.filter(c=>c.attendance===null).length};
  });
  const known=courseReports.filter(c=>c.required!==null);
  const taskReports=tasks.map(t=>{
   const rs=submissions.filter(s=>s.task_id===t.id).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));
   const approved=rs.some(s=>s.decision==='Approved'),pending=rs.some(s=>s.decision==='Pending');
   const state=approved?'Completed':pending?'Awaiting approval':rs.some(s=>s.decision==='Rejected')?'Rejected':t.due_on&&t.due_on<asOf?'Overdue':'Pending';
   return {name:t.title,subject:t.subject_name,state,dueOn:t.due_on??null};
  });
  const bySession=new Map(sessions.map(s=>[s.id,s]));
  const correctionReports=corrections.map(r=>({subject:subjects.find(s=>s.id===bySession.get(r.session_id)?.subject_id)?.name||'',date:bySession.get(r.session_id)?.class_date??'',number:bySession.get(r.session_id)?.session_number??'',old:r.old_status,requested:r.requested_status,decision:r.decision,reason:r.reason,note:r.decision_note,createdAt:r.created_at,reviewedAt:r.decided_at??null,reversal:!!r.undo_of}));
  return {student:{id:student.id,name:student.name},semester:3,asOf,attendance:tally(attendance),courseReports,combined,presentation:{given:courseReports.reduce((n,c)=>n+c.given,0),knownSubjects:known.length,totalSubjects:courseReports.length,required:known.reduce((n,c)=>n+c.required,0),completedTowardKnown:known.reduce((n,c)=>n+Math.min(c.given,c.required),0),pending:known.reduce((n,c)=>n+c.pending,0)},tasks:taskReports,corrections:correctionReports};
 }
 const csvCell=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const pct=n=>n===null?'Not recorded':n+'%';
 function rows(r,T=x=>x){
  const L=a=>a.map(T);
  const out=[[T('Personal Academic Report'),r.student.name],[T('Group'),'251-623'],[T('Semester'),r.semester],[T('As of (Moscow)'),r.asOf],L(['Attendance rule','Present and Late count as attended; Excused and Medical Leave excluded. Missing records are not counted.']),L(['Semester 1–2','Source records unavailable']),[],L(['Subject','Present','Late','Absent','Excused','Medical Leave','Attendance not recorded in saved classes','Attendance %','Presentations given','Required','Pending','Deadline'])];
  for(const c of r.courseReports)out.push([c.name,c.present,c.late,c.absent,c.excused,c.medical,c.unrecorded,T(pct(c.percent)),c.given,c.required??T('Not configured'),c.pending??T('Not configured'),c.dueOn??'']);
  if(r.combined?.length){out.push([],L(['Combined teacher totals (separate, not added)','Confirmed','Required']));for(const c of r.combined)out.push([c.teacher,c.confirmed_count,c.required_count]);}
  out.push([],L(['Subject','Date','Class','Attendance','Presentations','Topics']));
  for(const c of r.courseReports)for(const d of c.classes)out.push([c.name,d.date,d.number,T(d.attendance??'Not recorded'),d.topics.length,d.topics.join('; ')]);
  out.push([],L(['Task','Subject','State','Deadline']));for(const t of r.tasks)out.push([t.name,t.subject,T(t.state),t.dueOn??'']);
  out.push([],L(['Correction subject','Date','Class','Original','Requested','Decision','Reason','Review note','Requested at (ISO)','Reviewed at (ISO)','Reversal']));
  for(const c of r.corrections)out.push([c.subject,c.date,c.number,T(c.old),T(c.requested),T(c.decision),c.reason,c.note,c.createdAt,c.reviewedAt,T(c.reversal?'Yes':'No')]);
  return out;
 }
 window.crAcademicReport={build,rows,csvCell,pct};
})();
