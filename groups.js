/* Group presentation admin entry; each confirmed member receives one presentation row. */
(()=>{
 const form=$('groupForm'),subject=$('groupSubject'),date=$('groupDate'),number=$('groupNumber'),topic=$('groupTopic'),members=$('groupMembers'),status=$('groupStatus'),history=$('groupHistory'),save=$('groupSave'),refresh=$('groupRefresh'),panel=$('groupDetails');
 let generation=0,busy=false;
 const reset=()=>{generation++;busy=false;form.reset();subject.replaceChildren();members.replaceChildren();history.replaceChildren();status.replaceChildren();save.disabled=refresh.disabled=false};
 const prior=window.clearPrivateSetup;window.clearPrivateSetup=()=>{prior();reset()};
 $('logout').addEventListener('click',reset,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('privateSetup').hidden;
 const note=s=>crLabel(status,s);
 function fields(){
  if(subject.options.length)return;
  subject.replaceChildren(crLabel(new Option('',''),'Choose subject'),...reportSubjects.map(x=>new Option(x.name,x.id)));
  date.value=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());date.max=date.value;
  for(const s of reportRoster){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.value=s.id;check.style.width='auto';label.append(check,document.createTextNode(' '+s.name));label.style.display='block';members.append(label)}
 }
 async function load(){
  if(busy)return;if(!token||navigator.onLine===false){note('Sign in online to manage groups.');return}
  fields();const gen=generation,auth=token;busy=true;save.disabled=refresh.disabled=true;note('Loading group presentations…');
  try{
   const data=await request('/rest/v1/cr_presentation_groups?select=id,topic,member_ids,created_at,sessions(subject_id,class_date,session_number)&order=created_at.desc,id.desc&limit=100');
   if(!active(gen,auth))return;if(!Array.isArray(data))throw Error('Group history unavailable.');
   history.replaceChildren();for(const g of data){
    const card=document.createElement('div');card.className='resource-item';const h=document.createElement('strong');h.textContent=g.topic;
    const session=g.sessions||{},line=document.createElement('p');line.textContent=[reportSubjects.find(s=>s.id===session.subject_id)?.name,session.class_date,session.session_number].filter(x=>x!=null).join(' · ');
    const people=document.createElement('p');people.textContent=g.member_ids.map(id=>reportRoster.find(s=>s.id===id)?.name||id).join(', ');
    card.append(h,line,people);history.append(card);
   }note(data.length?'Recent group presentations loaded.':'No group presentations recorded.');
  }catch(e){if(active(gen,auth))note(e.message)}finally{if(active(gen,auth)){busy=false;save.disabled=refresh.disabled=false}}
 }
 panel.addEventListener('toggle',()=>{if(panel.open)load()});refresh.onclick=()=>load();
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||!token)return;
  const ids=[...members.querySelectorAll('input:checked')].map(e=>e.value);
  if(ids.length<2){note('Select at least two group members.');return}
  if(!confirm(crT('Record this presentation for every selected member?')))return;
  const gen=generation,auth=token;busy=true;save.disabled=refresh.disabled=true;note('Saving group presentation…');
  try{
   const result=await request('/rest/v1/rpc/cr_record_group_presentation',{method:'POST',body:JSON.stringify({p_subject:subject.value,p_date:date.value,p_number:Number(number.value),p_topic:topic.value.trim()||null,p_members:ids})});
   if(!active(gen,auth))return;if(typeof result!=='string')throw Error('Save not confirmed. Refresh before retrying.');
   topic.value='';for(const el of members.querySelectorAll('input'))el.checked=false;
   clearAnalytics();refreshToday();note('Group presentation saved.');busy=false;await load();
  }catch(e){if(active(gen,auth))note(e.message)}finally{if(active(gen,auth)){busy=false;save.disabled=refresh.disabled=false}}
 };
 // Opening this section after switching tabs may retain the details open state.
 const prev=window.openPrivateSetup;
 window.openPrivateSetup=async()=>{await prev();if(panel.open&&!busy&&token&&!$('privateSetup').hidden)load()};
})();