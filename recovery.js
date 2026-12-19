/* Encrypted backup recovery: discover and restore only complete missing classes. */
(()=>{
 const file=$('recoverFile'),pass=$('recoverPass'),scan=$('recoverScan'),preview=$('recoverPreview'),apply=$('recoverApply'),status=$('recoverStatus'),list=$('recoverList'),confirmBox=$('recoverConfirm');let generation=0,busy=false,data=null,selection=null;
 const reset=()=>{generation++;busy=false;data=null;selection=null;file.value='';pass.value='';list.replaceChildren();status.replaceChildren();confirmBox.checked=false;scan.disabled=file.disabled=pass.disabled=false;preview.disabled=apply.disabled=true};
 const prior=window.clearPrivateSetup;window.clearPrivateSetup=()=>{prior();reset()};$('logout').addEventListener('click',reset,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 const note=s=>crLabel(status,s);
 function locked(v){busy=v;file.disabled=pass.disabled=scan.disabled=v;for(const x of list.querySelectorAll('input'))x.disabled=v;preview.disabled=v||!data;apply.disabled=v||!selection||!confirmBox.checked;}
 function invalidate(){selection=null;confirmBox.checked=false;apply.disabled=true;}
 file.onchange=()=>{data=null;list.replaceChildren();invalidate();preview.disabled=true;status.replaceChildren()};confirmBox.onchange=()=>{apply.disabled=busy||!selection||!confirmBox.checked};
 async function call(ids,commit){return request('/rest/v1/rpc/cr_recover_missing_classes',{method:'POST',body:JSON.stringify({p_data:data,p_sessions:ids,p_commit:commit})})}
 scan.onclick=async()=>{
  if(busy||!token||navigator.onLine===false)return;if(!file.files[0]||file.files[0].size>CRBackup.limit){note('Select an encrypted backup smaller than 50 MB.');return}
  const gen=generation,auth=token,pw=pass.value;pass.value='';data=null;list.replaceChildren();invalidate();locked(true);note('Checking backup for missing classes…');
  try{const b=await CRBackup.decrypt(new Uint8Array(await file.files[0].arrayBuffer()),pw);if(!active(gen,auth))return;
   data={group:b.group,sessions:b.tables.sessions,attendance:b.tables.attendance,presentations:b.tables.presentations,groups:b.tables.cr_presentation_groups||[]};
   const result=await call(null,false);if(!active(gen,auth))return;if(!Array.isArray(result?.eligible))throw Error('Recovery preview unavailable.');
   for(const s of result.eligible){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=s.id;check.style.width='auto';check.onchange=invalidate;label.append(check,document.createTextNode(' '+(reportSubjects.find(x=>x.id===s.subject_id)?.name||s.subject_id)+' · '+s.class_date+' / '+s.session_number));label.style.display='block';list.append(label)}
   status.replaceChildren(crText('Recoverable missing classes'),document.createTextNode(': '+result.eligible.length+' · '),crText('Existing classes skipped'),document.createTextNode(': '+result.existing+' · '),crText('Conflicts skipped'),document.createTextNode(': '+result.conflicts));
  }catch(e){if(active(gen,auth)){data=null;note(e.message)}}finally{if(active(gen,auth))locked(false)}
 };
 preview.onclick=async()=>{
  if(busy||!data||!token)return;invalidate();const ids=[...list.querySelectorAll('input:checked')].map(e=>e.value);if(!ids.length){note('Select missing classes to recover.');return}
  const gen=generation,auth=token;locked(true);try{const r=await call(ids,false);if(!active(gen,auth))return;if(r?.committed!==false||r.sessions!==ids.length)throw Error('Recovery preview unavailable.');selection=ids;status.replaceChildren(crText('Recovery preview only'),document.createTextNode(': '+r.sessions+' / '+r.attendance+' / '+r.presentations+' / '+r.groups+' · '),crText('Classes / attendance / presentations / groups'));}catch(e){if(active(gen,auth))note(e.message)}finally{if(active(gen,auth))locked(false)}
 };
 apply.onclick=async()=>{if(busy||!selection||!confirmBox.checked||!token||!confirm(crT('Restore selected missing classes? Existing records stay unchanged.')))return;
  const gen=generation,auth=token,ids=selection;locked(true);try{const r=await call(ids,true);if(!active(gen,auth))return;if(r?.committed!==true||r.sessions!==ids.length)throw Error('Restore not confirmed. Recheck saved records.');reset();note('Recovery completed. Existing records preserved.');clearAnalytics();refreshToday();}
  catch(e){if(active(gen,auth)){invalidate();note(e.message)}}finally{if(active(gen,auth))locked(false)}
 };
})();