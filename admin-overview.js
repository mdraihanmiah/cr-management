/* Live owner-only semester overview. No student access or inferred statistics. */
(()=>{
 const status=$('overviewStatus'),output=$('overviewResults'),button=$('overviewRefresh');let generation=0,busy=false;
 const clear=()=>{generation++;busy=false;output.replaceChildren();status.replaceChildren();button.disabled=false};
 $('logout').addEventListener('click',clear,true);
 const active=(gen,auth)=>generation===gen&&token===auth&&!!token&&!$('workspace').hidden&&!$('homePanel').hidden;
 const note=s=>crLabel(status,s);
 function metric(label,value,parent){const div=document.createElement('div'),strong=document.createElement('strong');strong.textContent=value;div.append(strong,crText(label));parent.append(div)}
 async function load(){if(busy)return;clear();if(!token||navigator.onLine===false){note('Connect online to refresh the admin overview.');return}const gen=generation,auth=token;busy=true;button.disabled=true;note('Loading saved records…');
  try{const h=await request('/rest/v1/rpc/cr_admin_overview',{method:'POST',body:'{}'});if(!active(gen,auth))return;if(!h?.quality||!Array.isArray(h.subjects))throw Error('Admin overview unavailable.');
   const stats=document.createElement('div');stats.className='stats';for(const [k,v] of [['Students',h.quality.students],['Subjects',h.subjects.length],['Classes',h.quality.sessions],['Attendance records',h.quality.attendance],['Presentations',h.quality.presentations],['Pending corrections',h.pending_corrections]])metric(k,v,stats);output.append(stats);
   const p=document.createElement('p');p.append(crText('Subjects without presentation requirements'),document.createTextNode(': '+h.quality.unknown_requirements.length+' · '),crText('Classes with unrecorded attendance'),document.createTextNode(': '+h.quality.missing_marks.length));output.append(p);
   for(const s of h.subjects){const card=document.createElement('div');card.className='resource-item';const title=document.createElement('strong');title.textContent=s.name;card.append(title);const line=document.createElement('p');line.append(crText('Classes'),document.createTextNode(': '+s.classes+' · '),crText('Attendance records'),document.createTextNode(': '+s.attendance+' · '),crText('Confirmed presentations'),document.createTextNode(': '+(s.dated_presentations+s.undated+s.late_approved)));card.append(line);const line2=document.createElement('p');line2.append(crText('Pending teacher review'),document.createTextNode(': '+s.pending_review+' · '),crText('Required'),document.createTextNode(': '+(s.required??'—')));card.append(line2);const b=crLabel(document.createElement('button'),'Open subject report');b.type='button';b.onclick=()=>{$('reportSubject').value=s.id;$('reportStudent').value='';showTab('Analytics');$('loadAnalytics').click()};card.append(b);output.append(card)}
   status.replaceChildren(crText('Saved data as of '),document.createTextNode(new Date(h.as_of).toLocaleString(crLocale(),{timeZone:'Europe/Moscow'})));
  }catch(e){if(active(gen,auth))note(e.message)}finally{if(active(gen,auth)){busy=false;button.disabled=false}}
 }
 button.onclick=load;const prev=window.showTab;window.showTab=tab=>{const x=prev(tab);if(tab==='Home'&&token)load();else clear();return x};
})();