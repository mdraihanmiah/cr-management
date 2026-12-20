/* Owner-only encrypted database snapshot. Recovery inspection never writes to the database. */
const CRBackup=(()=>{
 const tables=["students","subjects","sessions","attendance","presentations","cr_semesters","cr_semester_students","cr_semester_subjects","cr_schedule","cr_announcements","cr_study_materials","cr_tasks","cr_task_questions","cr_task_submissions","cr_support_requests","cr_professors","cr_professor_subjects","cr_attendance_corrections","cr_student_access","cr_presentation_requirements"];
 const limit=50*1024*1024, encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 const magic=encoder.encode('CRBACK01');
 function validate(data){
  const expected=data?.format==='cr-workspace-db-v6'?[...tables,'cr_admin_activity','cr_presentation_groups','cr_presentation_supplements','cr_combined_presentation_totals','cr_late_reviews','cr_late_items','cr_late_item_history','cr_notice_reads']:data?.format==='cr-workspace-db-v5'?[...tables,'cr_admin_activity','cr_presentation_groups','cr_presentation_supplements','cr_combined_presentation_totals','cr_late_reviews','cr_late_items','cr_late_item_history']:data?.format==='cr-workspace-db-v4'?[...tables,'cr_admin_activity','cr_presentation_groups','cr_presentation_supplements','cr_combined_presentation_totals','cr_late_reviews']:data?.format==='cr-workspace-db-v3'?[...tables,'cr_admin_activity','cr_presentation_groups']:data?.format==='cr-workspace-db-v2'?[...tables,'cr_admin_activity']:tables;
  if(!['cr-workspace-db-v1','cr-workspace-db-v2','cr-workspace-db-v3','cr-workspace-db-v4','cr-workspace-db-v5','cr-workspace-db-v6'].includes(data?.format)||data.group!=='251-623'||!Number.isFinite(Date.parse(data.created_at))||!data.tables||Object.keys(data.tables).length!==expected.length||!expected.every(t=>Array.isArray(data.tables[t])&&data.tables[t].every(r=>r&&typeof r==='object'&&!Array.isArray(r))))throw Error('Invalid or unsupported backup.');
  return data;
 }
 async function key(password,salt){
  if(typeof password!=='string'||password.length<12)throw Error('Use a backup passphrase of at least 12 characters.');
  const raw=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function encrypt(data,password){
  validate(data);
  const bytes=encoder.encode(JSON.stringify(data));if(bytes.length>limit-52)throw Error('Backup exceeds the 50 MB limit.');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const header=new Uint8Array(36);header.set(magic);header.set(salt,8);header.set(iv,24);
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},await key(password,salt),bytes));
  const output=new Uint8Array(header.length+encrypted.length);output.set(header);output.set(encrypted,36);return output;
 }
 async function decrypt(bytes,password){
  if(bytes.length<52||bytes.length>limit||!magic.every((v,i)=>bytes[i]===v))throw Error('Invalid or unsupported backup.');
  const header=bytes.slice(0,36);
  let plain;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:header.slice(24),additionalData:header},await key(password,header.slice(8,24)),bytes.slice(36))}catch{throw Error('Wrong passphrase or damaged backup.')}
  try{return validate(JSON.parse(decoder.decode(plain)))}catch{throw Error('Invalid or unsupported backup.')}
 }

 // Core relational checks: report problems without rewriting or discarding records.
 function audit(snapshot){
  const {tables:t,format}=validate(snapshot),issues=[];
  const add=(label,n)=>{if(n)issues.push({label,count:n})};
  const ids=(name,field='id')=>{const values=t[name].map(x=>x[field]);const valid=values.filter(x=>typeof x==='string'&&x.length>0||Number.isSafeInteger(x));add(name+' missing identifiers',values.length-valid.length);add(name+' duplicate identifiers',valid.length-new Set(valid).size);return new Set(valid)};
  const students=ids('students'),subjects=ids('subjects'),sessions=ids('sessions');ids('attendance');ids('presentations');
  const missing=(rows,key,set)=>rows.filter(r=>!set.has(r[key])).length;
  const duplicate=(rows,keys)=>rows.length-new Set(rows.map(r=>JSON.stringify(keys.map(k=>r[k])))).size;
  add('sessions missing subject',missing(t.sessions,'subject_id',subjects));
  add('duplicate class keys',duplicate(t.sessions,['semester_no','subject_id','class_date','session_number']));
  for(const name of ['attendance','presentations']){
   add(name+' missing student',missing(t[name],'student_id',students));
   add(name+' missing session',missing(t[name],'session_id',sessions));
  }
  add('duplicate attendance keys',duplicate(t.attendance,['student_id','session_id']));
  add('invalid attendance statuses',t.attendance.filter(r=>!['Present','Absent','Late','Excused','Medical Leave'].includes(r.status)).length);
  for(const name of ['cr_semester_students','cr_student_access','cr_presentation_supplements','cr_combined_presentation_totals'])if(t[name])add(name+' missing student',missing(t[name],'student_id',students));
  for(const name of ['cr_semester_subjects','cr_presentation_requirements','cr_presentation_supplements'])if(t[name])add(name+' missing subject',missing(t[name],'subject_id',subjects));
  if(t.cr_presentation_groups){const groups=ids('cr_presentation_groups');add('presentation groups missing session',missing(t.cr_presentation_groups,'session_id',sessions));add('presentation groups invalid member references',t.cr_presentation_groups.filter(r=>!Array.isArray(r.member_ids)||r.member_ids.some(id=>!students.has(id))).length);add('presentations missing group',t.presentations.filter(r=>r.group_id!=null&&!groups.has(r.group_id)).length);}
  add('no student records',students.size===0?1:0);
  return {format,created_at:snapshot.created_at,tableCount:Object.keys(t).length,counts:{students:t.students.length,subjects:t.subjects.length,sessions:t.sessions.length,attendance:t.attendance.length,presentations:t.presentations.length},issues};
 }
 return {encrypt,decrypt,validate,audit,limit,tables};
})();
if(typeof module!=='undefined')module.exports=CRBackup;
if(typeof document!=='undefined')(()=>{
 const password=$('backupPassword'),file=$('backupFile'),status=$('backupStatus'),download=$('backupDownload'),inspect=$('backupInspect');
 let generation=0,busy=false;
 const reset=()=>{generation++;busy=false;password.value='';file.value='';status.replaceChildren();download.disabled=false;inspect.disabled=false};
 const previousClear=window.clearPrivateSetup;
 window.clearPrivateSetup=()=>{previousClear();reset()};
 $('logout').addEventListener('click',reset,true);
 const update=(message)=>crLabel(status,message);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 async function run(mode){
  if(busy)return;if(!token||navigator.onLine===false){update('Sign in online to use backup tools.');return}
  if(!crypto?.subtle){update('Secure browser encryption is unavailable.');return}
  const pass=password.value;if(pass.length<12){update('Use a backup passphrase of at least 12 characters.');return}
  const selected=file.files[0];if(mode==='inspect'&&(!selected||selected.size>CRBackup.limit)){update('Select an encrypted backup smaller than 50 MB.');return}
  const gen=generation,auth=token;busy=true;download.disabled=inspect.disabled=true;password.value='';update('Processing backup…');
  try{
   if(mode==='download'){
    const snapshot=CRBackup.validate(await request('/rest/v1/rpc/cr_export_backup_v6',{method:'POST',body:'{}'}));
    if(!active(gen,auth))return;
    if(snapshot.tables.students.length===0)throw Error('Backup contains no students. Download cancelled.');
    const bytes=await CRBackup.encrypt(snapshot,pass);
    const confirmed=await CRBackup.decrypt(bytes,pass);
    if(JSON.stringify(confirmed)!==JSON.stringify(snapshot))throw Error('Backup round-trip verification failed.');
    const audit=CRBackup.audit(confirmed);
    if(!active(gen,auth))return;
    const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
    const a=document.createElement('a');a.href=url;a.download='CR-251-623-'+snapshot.created_at.slice(0,10)+'.crbackup';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    update(audit.issues.length?'Encrypted backup verified and prepared; core record warnings: '+audit.issues.length+'. Keep the file and passphrase separately.':'Encrypted backup verified and prepared. Keep the file and passphrase separately.');
   }else{
    // Verify current owner authorization before inspecting any private snapshot.
    await request('/rest/v1/rpc/cr_export_backup_v6',{method:'POST',body:'{}'});
    if(!active(gen,auth))return;
    const snapshot=await CRBackup.decrypt(new Uint8Array(await selected.arrayBuffer()),pass);
    if(!active(gen,auth))return;
    const audit=CRBackup.audit(snapshot);
    status.replaceChildren(crText('Backup verified. No data restored.'),document.createElement('br'),document.createTextNode(new Date(snapshot.created_at).toLocaleString(crLocale(),{timeZone:'Europe/Moscow'})),document.createElement('br'),crText('Students'),document.createTextNode(': '+snapshot.tables.students.length+' · '),crText('Attendance records'),document.createTextNode(': '+snapshot.tables.attendance.length+' · '),crText('Presentations'),document.createTextNode(': '+snapshot.tables.presentations.length),document.createElement('br'),document.createTextNode('Core consistency checks: '+(audit.issues.length?audit.issues.map(x=>x.label+': '+x.count).join('; '):'passed')+'. This is not a full restore test.'));
   }
  }catch(e){if(active(gen,auth))update(e.message)}
  finally{if(active(gen,auth)){busy=false;download.disabled=inspect.disabled=false;file.value=''}}
 }
 download.onclick=()=>run('download');inspect.onclick=()=>run('inspect');
})();
