/* Private semester-3 import. New classes only, no overwrite or student access. */
const CRImport=(()=>{
 const headers=['subject','date','session','student','status','presentation_topics'];
 const statuses=['Present','Absent','Late','Excused','Medical Leave'];
 function parseCSV(source){
  if(typeof source!=='string'||source.length>1000000)throw Error('CSV exceeds size limit.');
  source=source.replace(/^\uFEFF/,'');let rows=[],row=[],field='',state='new';
  function endField(){row.push(field);field='';state='new'}
  function endRow(){endField();if(row.some(v=>v!==''))rows.push(row);row=[]}
  for(let i=0;i<source.length;i++){
   const c=source[i];
   if(state==='quoted'){if(c==='"'){if(source[i+1]==='"'){field+='"';i++}else state='closed'}else field+=c;continue}
   if(c===','){endField();continue}
   if(c==='\n'||c==='\r'){if(c==='\r'&&source[i+1]==='\n')i++;endRow();continue}
   if(state==='closed')throw Error('Invalid CSV quotation.');
   if(c==='"'){if(state!=='new')throw Error('Invalid CSV quotation.');state='quoted';continue}
   field+=c;state='plain';
  }
  if(state==='quoted')throw Error('Invalid CSV quotation.');
  if(row.length||field||state==='closed')endRow();
  if(!rows.length||rows[0].length!==headers.length||!headers.every((h,i)=>rows[0][i].trim()===h))throw Error('Use the exact CSV template headings.');
  return rows.slice(1);
 }
 function resolve(value,list){const found=list.filter(x=>x.id===value||x.name===value);return found.length===1?found[0]:null}
 function topics(raw){if(!raw)return [];
  let a;try{a=raw.startsWith('[')?JSON.parse(raw):[raw]}catch{throw Error('Invalid presentation list.')}
  if(!Array.isArray(a)||a.length>30||a.some(t=>typeof t!=='string'||!t.trim()||t.length>500))throw Error('Invalid presentation list.');
  a=a.map(t=>t.trim()==='NO_TOPIC'?'Topic not provided':t.trim());
  if(new Set(a).size!==a.length)throw Error('Duplicate presentation topic for student');
  return a;
 }
 function prepare(source,roster,subjects){
  const groups=new Map();
  for(const [i,row] of parseCSV(source).entries()){
   try{
    if(row.length!==headers.length)throw Error('Wrong column count.');
    const [subject,date,number,student,status,raw]=row.map(x=>x.trim());
    if(!status&&!raw)continue;
    const sub=resolve(subject,subjects),st=resolve(student,roster);
    if(!sub||!st)throw Error('Unknown or ambiguous subject/student.');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!/^\d{1,2}$/.test(number)||Number(number)<1||Number(number)>50)throw Error('Invalid class or date');
    if(status&&!statuses.includes(status))throw Error('Invalid attendance status');
    const ts=topics(raw),k=[sub.id,date,Number(number)].join('/');
    if(!status&&!ts.length)throw Error('Empty student record');
    if(!groups.has(k))groups.set(k,{subject_id:sub.id,class_date:date,session_number:Number(number),rows:[]});
    const group=groups.get(k);
    if(group.rows.some(r=>r.id===st.id))throw Error('Duplicate or missing student in class');
    group.rows.push({id:st.id,status:status||null,topics:ts});
   }catch(e){throw Error('CSV '+(i+2)+': '+e.message)}
  }
  if(!groups.size||groups.size>100)throw Error('Import must contain 1–100 new classes.');
  return [...groups.values()];
 }
 const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 function template(roster){const safe=s=>/^[\s]*[=+@\-\t\r]/.test(s.name)?s.id:s.name;return '\uFEFF'+[headers.join(','),...roster.map(s=>['','','1',safe(s),'',''].map(csvCell).join(','))].join('\r\n')}
 return {parseCSV,prepare,template,headers};
})();
if(typeof module!=='undefined')module.exports=CRImport;
if(typeof document!=='undefined')(()=>{
 const file=$('importFile'),input=$('importCSV'),status=$('importStatus'),preview=$('importPreview'),confirm=$('importConfirm'),backup=$('importBackupConfirmed'),prepare=$('importPrepare'),download=$('importTemplate');
 let generation=0,pending=null,busy=false;
 const clearPreview=()=>{pending=null;preview.replaceChildren();confirm.disabled=true;backup.checked=false};
 const reset=()=>{generation++;busy=false;clearPreview();file.value='';input.value='';status.replaceChildren();prepare.disabled=false;download.disabled=false;file.disabled=input.disabled=false};
 const prev=window.clearPrivateSetup;
 window.clearPrivateSetup=()=>{prev();reset()};
 $('logout').addEventListener('click',reset,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 const note=s=>crLabel(status,s);
 const setBusy=v=>{busy=v;file.disabled=input.disabled=prepare.disabled=download.disabled=v;confirm.disabled=v||!pending||!backup.checked};
 const invalidate=()=>{clearPreview();status.replaceChildren()};
 input.oninput=invalidate;
 file.onchange=async()=>{if(busy)return;invalidate();const gen=++generation,auth=token;const f=file.files[0];if(!f)return;if(f.size>1000000){note('CSV exceeds size limit.');return}try{const txt=await f.text();if(active(gen,auth))input.value=txt}catch{if(active(gen,auth))note('Unable to read CSV.')}};
 backup.onchange=()=>{confirm.disabled=busy||!pending||!backup.checked};
 download.onclick=()=>{
  if(!token||!reportRoster.length)return;
  const url=URL.createObjectURL(new Blob([CRImport.template(reportRoster)],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='CR-251-623-backlog-template.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 async function call(data,commit){return request('/rest/v1/rpc/cr_import_backlog',{method:'POST',body:JSON.stringify({p_sessions:data,p_commit:commit})})}
 function show(data,result){
  preview.replaceChildren();
  const heading=document.createElement('p');heading.append(crText('Classes'),document.createTextNode(': '+result.sessions+' · '),crText('Attendance records'),document.createTextNode(': '+result.attendance+' · '),crText('Presentations'),document.createTextNode(': '+result.presentations));preview.append(heading);
  for(const group of data){
   const d=document.createElement('details'),s=document.createElement('summary');s.textContent=reportSubjects.find(x=>x.id===group.subject_id)?.name+' · '+group.class_date+' / '+group.session_number;s.append(document.createTextNode(' · '+group.rows.length+' '),crText('Students'));d.append(s);
   for(const r of group.rows){const p=document.createElement('p');p.append(document.createTextNode(reportRoster.find(x=>x.id===r.id)?.name+' — '),crText(r.status||'Not recorded'));if(r.topics.length)p.append(document.createTextNode(' · '+r.topics.join('; ')));d.append(p)}
   preview.append(d);
  }
 }
 prepare.onclick=async()=>{
  if(busy)return;clearPreview();if(!token||navigator.onLine===false){note('Sign in online to import records.');return}
  const gen=generation,auth=token;setBusy(true);note('Validating import…');
  try{const data=CRImport.prepare(input.value,reportRoster,reportSubjects),result=await call(data,false);
   if(!active(gen,auth))return;if(result?.committed!==false||result.sessions!==data.length)throw Error('Import preview not confirmed.');
   show(data,result);pending=data;note('Preview validated. No records saved.');
  }catch(e){if(active(gen,auth))note(e.message)}finally{if(active(gen,auth))setBusy(false)}
 };
 confirm.onclick=async()=>{
  if(busy||!pending||!backup.checked||!token)return;
  if(!window.confirm(crT('Save all reviewed new classes? Existing records will not be overwritten.')))return;
  const gen=generation,auth=token,data=pending;setBusy(true);note('Saving import…');
  try{const result=await call(data,true);
   if(!active(gen,auth))return;if(result?.committed!==true||result.sessions!==data.length)throw Error('Save not confirmed. Refresh records before retrying.');
   clearPreview();input.value='';file.value='';note('Import saved successfully.');clearAnalytics();refreshToday();
  }catch(e){if(active(gen,auth)){clearPreview();note(e.message)}}
  finally{if(active(gen,auth))setBusy(false)}
 };
})();