/* Private CR resource management. Never sends notifications or shares files. */
(() => {
  const limits={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',txt:'text/plain',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png'};
  const maxBytes=20*1024*1024, bucket='cr-study-materials';
  let announcements=[],materials=[],annEdit=null,matEdit=null,version=0,annBusy=false,matBusy=false;
  const online=()=>!!token&&navigator.onLine!==false;
  const same=(gen,auth)=>version===gen&&token===auth&&!!token;
  const notice=(id,message)=>{$(id).textContent=crT(message)};
  const subjectNames=()=>[...new Set([...(Array.isArray(scheduleRows)?scheduleRows.map(x=>x.subject_en):[]),...reportSubjects.map(x=>x.name)])].filter(Boolean).sort((a,b)=>a.localeCompare(b));
  const options=(id,items,blank)=>{const s=$(id),old=[...s.selectedOptions].map(x=>x.value);s.replaceChildren();if(blank)s.add(new Option(crT(blank),''));for(const item of items){const opt=new Option(item.label,item.value);opt.selected=old.includes(item.value);s.add(opt)}};
  function populate(){
    const subjects=subjectNames().map(x=>({value:x,label:x}));options('annSubjects',subjects);options('matSubject',subjects,'Choose subject');options('matFilter',subjects,'All subjects');options('annStudents',reportRoster.map(x=>({value:x.id,label:x.name})));
  }
  const picked=id=>[...$(id).selectedOptions].map(x=>x.value).filter(Boolean);
  function selectValues(id,values){for(const x of $(id).options)x.selected=values.includes(x.value);}
  function annAudience(){const a=$('annAudience').value;$('annSubjectsWrap').hidden=a!=='subjects';$('annStudentsWrap').hidden=a!=='students';}
  function matKind(){const file=$('matKind').value==='file';$('matFileWrap').hidden=!file||!!matEdit;$('matLinkWrap').hidden=file;$('matExisting').hidden=!(file&&matEdit);}
  function resetAnn(){annEdit=null;$('announcementForm').reset();selectValues('annSubjects',[]);selectValues('annStudents',[]);$('annSave').textContent=crT('Save draft');$('annCancel').hidden=true;annAudience();}
  function resetMat(){matEdit=null;$('materialForm').reset();$('matKind').disabled=false;$('matSave').textContent=crT('Add material');$('matExisting').textContent='';$('matCancel').hidden=true;matKind();}
  function lockResource(which,value){if(which==='ann'){annBusy=value;$('annSave').disabled=value;$('annReload').disabled=value;$('annCancel').disabled=value;}else{matBusy=value;$('matSave').disabled=value;$('matReload').disabled=value;$('matCancel').disabled=value;}}
  function getHttps(value){try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}return null;}
  function validateFile(file){const ext=file?.name.split('.').pop().toLowerCase();if(!file||!limits[ext]||file.size<1||file.size>maxBytes)throw Error(crT('Choose a supported file between 1 byte and 20 MB.'));return {ext,mime:limits[ext]};}
  const query=(table,id)=>'/rest/v1/'+table+'?semester_no=eq.3'+(id?'&id=eq.'+encodeURIComponent(id):'');
  async function write(table,id,payload){const res=await request(id?query(table,id):'/rest/v1/'+table,{method:id?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});if(!Array.isArray(res)||res.length!==1)throw Error(crT('Save not confirmed. Refresh and check before retrying.'));return res[0];}
  const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
  function action(label,fn){const b=element('button',crT(label));b.type='button';b.onclick=fn;return b;}
  function stateName(x){return x==='ready'?(document.documentElement.lang==='ru'?'Доступно в пилотной группе':'Ready · pilot access'):x==='archived'?'Archived':'Draft';}
  function renderAnnouncements(){
    const target=$('annList');target.replaceChildren();const visible=announcements.filter(a=>$('annArchive').checked||a.state!=='archived');
    if(!visible.length){target.append(element('p',crT('No announcements yet.'),'muted'));return;}
    for(const a of visible){const card=element('article',undefined,'resource-item'),name=element('strong',a.title),meta=element('small',crT(a.priority)+' · '+crT(stateName(a.state))),body=element('p',a.body);
      let recipient=a.audience==='all'?crT('Everyone'):a.audience==='subjects'?a.subject_names.join(', '):a.student_ids.map(id=>reportRoster.find(x=>x.id===id)?.name||crT('Saved student')).join(', ');
      card.append(name,meta,element('small',crT('Audience: ')+recipient),body);const row=element('div',undefined,'row');
      if(a.state!=='archived')row.append(action('Edit',()=>editAnnouncement(a)));
      if(a.state==='draft')row.append(action('Mark ready',()=>changeState('ann',a,'ready')));
      if(a.state==='ready')row.append(action('Move to draft',()=>changeState('ann',a,'draft')));
      row.append(action(a.state==='archived'?'Restore as draft':'Archive',()=>changeState('ann',a,a.state==='archived'?'draft':'archived')));card.append(row);target.append(card);
    }
  }
  function renderMaterials(){
    const target=$('matList'),search=$('matSearch').value.toLowerCase().trim(),subject=$('matFilter').value;target.replaceChildren();
    const visible=materials.filter(m=>($('matArchive').checked||m.state!=='archived')&&(!subject||m.subject_name===subject)&&(!search||[m.title,m.subject_name,m.description,m.file_name||''].join(' ').toLowerCase().includes(search)));
    if(!visible.length){target.append(element('p',crT('No matching materials.'),'muted'));return;}
    for(const m of visible){const card=element('article',undefined,'resource-item');card.append(element('strong',m.title),element('small',m.subject_name+' · '+crT(stateName(m.state))));if(m.description)card.append(element('p',m.description));
      const row=element('div',undefined,'row');
      if(m.kind==='file'){card.append(element('small',m.file_name+' · '+(m.file_bytes/1024/1024).toFixed(2)+' MB'));row.append(action('Download',()=>download(m)));}
      else{const url=getHttps(m.external_url);if(url){const a=element('a',crT('Open resource ↗'));a.href=url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}}
      if(m.state!=='archived')row.append(action('Edit',()=>editMaterial(m)));
      if(m.state==='draft')row.append(action('Mark ready',()=>changeState('mat',m,'ready')));
      if(m.state==='ready')row.append(action('Move to draft',()=>changeState('mat',m,'draft')));
      row.append(action(m.state==='archived'?'Restore as draft':'Archive',()=>changeState('mat',m,m.state==='archived'?'draft':'archived')));card.append(row);target.append(card);
    }
  }
  async function load(which){const gen=version,auth=token,status=which==='ann'?'annStatus':'matStatus';if(!online()){notice(status,'Connect and sign in online. Private records are not cached.');return;}
    try {const records=await request(query(which==='ann'?'cr_announcements':'cr_study_materials')+'&select=*&order=created_at.desc&limit=1000');if(!same(gen,auth))return;if(!Array.isArray(records))throw Error(crT('Invalid response'));if(which==='ann'){announcements=records;renderAnnouncements()}else{materials=records;renderMaterials()}notice(status,records.length+crT(' items loaded · private.'));
    }catch(e){if(same(gen,auth))notice(status,e.message);}
  }
  function editAnnouncement(a){if(annBusy)return;annEdit=a.id;$('annTitle').value=a.title;$('annBody').value=a.body;$('annPriority').value=a.priority;$('annAudience').value=a.audience;selectValues('annSubjects',a.subject_names);selectValues('annStudents',a.student_ids);annAudience();$('annSave').textContent=crT('Save changes');$('annCancel').hidden=false;$('announcementForm').scrollIntoView({behavior:'smooth'});}
  function editMaterial(m){if(matBusy)return;matEdit=m.id;$('matSubject').value=m.subject_name;$('matTitle').value=m.title;$('matDescription').value=m.description;$('matKind').value=m.kind;$('matKind').disabled=true;$('matLink').value=m.external_url||'';$('matExisting').textContent=m.file_name?crT('Existing file: ')+m.file_name:'';matKind();$('matSave').textContent=crT('Save changes');$('matCancel').hidden=false;$('materialForm').scrollIntoView({behavior:'smooth'});}
  async function changeState(which,item,state){if(state==='ready'&&!confirm(document.documentElement.lang==='ru'?'Открыть доступ выбранным участникам пилотного проекта?':'Make this visible to eligible pilot accounts?'))return;if(!online()||(which==='ann'?annBusy:matBusy))return;const gen=version,auth=token;lockResource(which,true);const status=which==='ann'?'annStatus':'matStatus';try{await write(which==='ann'?'cr_announcements':'cr_study_materials',item.id,{state,updated_at:new Date().toISOString()});if(same(gen,auth)){if(which==='ann'&&annEdit===item.id)resetAnn();if(which==='mat'&&matEdit===item.id)resetMat();await load(which);notice(status,crT('Saved · ')+crT(stateName(state))+crT('. No notification sent.'));}}catch(e){if(same(gen,auth))notice(status,e.message);}finally{if(same(gen,auth))lockResource(which,false);}}
  $('announcementForm').onsubmit=async e=>{e.preventDefault();if(!online()){notice('annStatus','Sign in online to save.');return;}if(annBusy)return;const gen=version,auth=token;
    const audience=$('annAudience').value,payload={semester_no:3,title:$('annTitle').value.trim(),body:$('annBody').value.trim(),priority:$('annPriority').value,audience,subject_names:audience==='subjects'?picked('annSubjects'):[],student_ids:audience==='students'?picked('annStudents'):[],updated_at:new Date().toISOString()};
    if(!payload.title||!payload.body||(audience==='subjects'&&!payload.subject_names.length)||(audience==='students'&&!payload.student_ids.length)){notice('annStatus','Enter title, message and selected recipients.');return;}
    lockResource('ann',true);try{await write('cr_announcements',annEdit,payload);if(same(gen,auth)){resetAnn();await load('ann');notice('annStatus','Saved privately. Nothing was sent.');}}catch(err){if(same(gen,auth))notice('annStatus',err.message);}finally{if(same(gen,auth))lockResource('ann',false);}
  };
  async function storageCall(path,auth,opts={}){const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),90000);try{const response=await fetch(base+'/storage/v1/'+path,{...opts,cache:'no-store',signal:ctl.signal,headers:{apikey:key,Authorization:'Bearer '+auth,...opts.headers}});if(!response.ok)throw Error('Private file request failed ('+response.status+').');return response;}finally{clearTimeout(timeout);}}
  const filePath=path=>path.split('/').map(encodeURIComponent).join('/');
  async function download(m){if(!online()){notice('matStatus','Sign in online to download.');return;}const gen=version,auth=token;try{const response=await storageCall('object/authenticated/'+bucket+'/'+filePath(m.object_path),auth),blob=await response.blob();if(!same(gen,auth))return;const url=URL.createObjectURL(blob),a=element('a');a.href=url;a.download=m.file_name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notice('matStatus','Download started.');}catch(e){if(same(gen,auth))notice('matStatus',e.message);}}
  $('materialForm').onsubmit=async e=>{e.preventDefault();if(!online()){notice('matStatus','Sign in online to save.');return;}if(matBusy)return;const gen=version,auth=token;const editing=matEdit;const payload={semester_no:3,subject_name:$('matSubject').value,title:$('matTitle').value.trim(),description:$('matDescription').value.trim(),updated_at:new Date().toISOString()};
    if(!payload.title||!payload.subject_name){notice('matStatus','Choose a subject and enter a title.');return;}
    let path=null,uploaded=false;lockResource('mat',true);
    try{const kind=$('matKind').value;if(!editing)payload.kind=kind;
      if(kind==='link'){const link=getHttps($('matLink').value.trim());if(!link)throw Error(crT('Enter a valid HTTPS link.'));payload.external_url=link;}
      if(kind==='file'&&!editing){const file=$('matFile').files[0],{ext,mime}=validateFile(file);path='semester-3/'+crypto.randomUUID()+'.'+ext;payload.object_path=path;payload.file_name=file.name;payload.file_bytes=file.size;notice('matStatus','Uploading private file…');await storageCall('object/'+bucket+'/'+filePath(path),auth,{method:'POST',headers:{'Content-Type':mime,'x-upsert':'false'},body:file});uploaded=true;}
      if(!same(gen,auth))throw Error(crT('Session changed. Please sign in again.'));
      await write('cr_study_materials',editing,payload);uploaded=false;
      if(same(gen,auth)){resetMat();await load('mat');notice('matStatus','Material saved privately.');}
    }catch(err){
      // A metadata request may have committed even if the response was lost. Never delete
      // an uploaded file automatically in that case; flag it for admin reconciliation.
      if(same(gen,auth))notice('matStatus',err.message+(uploaded?' File uploaded; metadata confirmation is uncertain. Refresh before retrying.':''));
    }finally{if(same(gen,auth))lockResource('mat',false);}
  };
  $('quickAnnouncements').onclick=()=>showTab('Announcements');$('quickMaterials').onclick=()=>showTab('Materials');
  $('annAudience').onchange=annAudience;$('matKind').onchange=matKind;$('annCancel').onclick=resetAnn;$('matCancel').onclick=resetMat;
  $('annReload').onclick=()=>load('ann');$('matReload').onclick=()=>load('mat');$('annArchive').onchange=renderAnnouncements;$('matArchive').onchange=renderMaterials;$('matSearch').oninput=renderMaterials;$('matFilter').onchange=renderMaterials;
  window.openResources=tab=>{populate();load(tab==='Announcements'?'ann':'mat');};
  window.clearResources=()=>{version++;announcements=[];materials=[];resetAnn();resetMat();lockResource('ann',false);lockResource('mat',false);for(const id of ['annSubjects','annStudents','matSubject','matFilter','annList','matList'])$(id).replaceChildren();$('matSearch').value='';$('annArchive').checked=false;$('matArchive').checked=false;notice('annStatus','');notice('matStatus','');};
  annAudience();matKind();
})();
