/* Private professor directory & profile editing. Contacts stay hidden unless approved. */
(()=>{
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a};
 const btn=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
 const web=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
 window.loadProfessorDirectory=async()=>{
   const [ps,links]=await Promise.all([readAll('/rest/v1/cr_professors?select=*&order=full_name,id'),readAll('/rest/v1/cr_professor_subjects?select=professor_id,subject_name&semester_no=eq.3&order=subject_name,professor_id')]);
   return ps.map(p=>({...p,subjects:links.filter(l=>l.professor_id===p.id).map(l=>l.subject_name)})).filter(p=>p.subjects.length);
 };
 window.renderProfessorDirectory=(target,profiles)=>{
   for(const p of profiles){
     const d=el('details',undefined,'preview-card');d.id='professor-'+p.id;d.append(el('summary',p.display_name||p.full_name),el('small',p.subjects.join(' · ')));
     if(p.share_contact){for(const [field,label] of [['email','Email'],['phone','Phone'],['telegram','Telegram'],['office','Office'],['consultation_hours','Consultation hours']])if(p[field])d.append(el('p',crT(label)+': '+p[field]));const url=web(p.profile_url);if(url){const a=el('a',crT('Official profile'));a.href=url;a.target='_blank';a.rel='noopener noreferrer';d.append(a)}}
     if(!p.share_contact||!['email','phone','telegram','office','consultation_hours','profile_url'].some(k=>p[k]))d.append(el('small',crT('Contact information not available yet.')));
     target.append(d);
   }
 };
 const root=$('professorList'),status=$('professorStatus');let gen=0;
 window.clearProfessorAdmin=()=>{gen++;root.replaceChildren();status.textContent=''};
 window.openProfessorAdmin=async()=>{
   const n=++gen,auth=token;root.replaceChildren();status.textContent='';
   const valid=()=>gen===n&&!!token&&token===auth&&navigator.onLine!==false&&!$('professorAdmin').hidden;
   if(!token||navigator.onLine===false){status.textContent=crT('Sign in online to edit professor profiles.');return}
   status.textContent=crT('Loading professor profiles…');
   try{
     const profiles=await loadProfessorDirectory();if(!valid())return;
     status.textContent=profiles.length+' linked profiles · Semester 3';
     if(!profiles.length)root.append(el('p',crT('No professor profiles imported.'),'muted'));
     for(const p of profiles){
       const d=el('details',undefined,'resource-item');d.append(el('summary',p.display_name||p.full_name),el('small',p.subjects.join(' · ')));
       const fields=[['display_name','Preferred display name',200,'text'],['email','Email',254,'email'],['phone','Phone',80,'tel'],['telegram','Telegram',120,'text'],['office','Office',250,'text'],['consultation_hours','Consultation hours',500,'text'],['profile_url','Official HTTPS profile URL',1000,'url'],['notes','Private CR notes',3000,'textarea']];
       const inputs={};const form=el('form');for(const [key,label,max,type] of fields){const l=el('label',crT(label)),i=el(type==='textarea'?'textarea':'input');if(type!=='textarea')i.type=type;else i.rows=3;i.maxLength=max;i.value=p[key]||'';inputs[key]=i;l.append(i);form.append(l)}
       const l=el('label',crT('Approved to show supplied contact details to students when access launches'),'inline-label'),check=el('input');check.type='checkbox';check.checked=p.share_contact;l.prepend(check);form.append(l);
       const b=el('button',crT('Save profile'),'primary');b.type='submit';form.append(b);form.onsubmit=async e=>{
         e.preventDefault();if(!valid()||b.disabled)return;
         const payload=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value.trim()]));if(payload.profile_url&&!web(payload.profile_url)){status.textContent=crT('Use a valid HTTPS official profile URL.');return;}
         payload.share_contact=check.checked;payload.updated_at=new Date().toISOString();b.disabled=true;
         try{const r=await request('/rest/v1/cr_professors?id=eq.'+p.id+'&updated_at=eq.'+encodeURIComponent(p.updated_at),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});if(!Array.isArray(r)||r.length!==1)throw Error(crT('Profile changed or save not confirmed. Refresh first.'));if(valid()){await openProfessorAdmin();status.textContent=crT('Profile saved.')}}catch(e){if(valid()){status.textContent=crT(e.message);b.disabled=false}}
       };
       d.append(form);root.append(d)
     }
   }catch(e){if(valid())status.textContent=crT('Profiles unavailable: ')+e.message}
 };
 $('quickProfessors').onclick=()=>showTab('Professors');$('professorRefresh').onclick=()=>openProfessorAdmin();
 window.addEventListener('offline',()=>{clearProfessorAdmin();status.textContent=crT('Connect online to edit professor profiles.')});
})();
