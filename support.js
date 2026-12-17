/* Admin-only support preview and review. Student authentication remains disabled. */
(()=>{
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
 const button=(txt,fn)=>{const b=el('button',txt);b.type='button';b.onclick=fn;return b};
 const cats={performance:'Performance',tasks:'Tasks',notices:'Announcements',schedule:'Schedule'};
 const online=()=>!!token&&navigator.onLine!==false;
 const post=async(table,payload,filter='')=>{
   const r=await request('/rest/v1/'+table+filter,{method:filter?'PATCH':'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(payload)});
   if(!Array.isArray(r)||r.length!==1)throw Error(crT('Save not confirmed. Refresh before retrying.'));return r[0];
 };
 window.renderContextSupport=async(root,c,view,valid)=>{
   const panel=el('details',undefined,'preview-card');panel.append(el('summary',crT('Need help? · Contact CR')));
   const status=el('p','','muted');status.setAttribute('role','status');
   const cat=el('select');for(const v of [cats[view]||'General','General','Technical'].filter((v,i,a)=>a.indexOf(v)===i))cat.append(new Option(crT(v),v));
   cat.setAttribute('aria-label',crT('Issue category'));
   const message=el('textarea');message.placeholder=crT('What do you need help with?');message.maxLength=1500;message.rows=2;message.setAttribute('aria-label',crT('Describe your issue'));
   const context=el('input');context.placeholder=crT('Reference (optional): subject, date or notice');context.maxLength=250;context.setAttribute('aria-label',crT('Optional reference'));
   const save=button(crT('Record request'),async()=>{
     if(!valid()||!online()||save.disabled)return;
     if(!message.value.trim()){status.textContent=crT('Describe the issue first.');return}
     save.disabled=true;
     try{await post('cr_support_requests',{semester_no:3,student_id:c.student,category:cat.value,context_label:context.value.trim(),message:message.value.trim()});if(valid()){message.value='';context.value='';status.textContent=crT('Saved to Support Inbox.');await refreshHistory()}}catch(e){if(valid())status.textContent=crT(e.message)}finally{if(valid())save.disabled=false}
   });
   const list=el('div',undefined,'resource-list');
   async function refreshHistory(){
     const rows=await readAll('/rest/v1/cr_support_requests?select=id,category,context_label,message,status,reply,created_at&semester_no=eq.3&student_id=eq.'+encodeURIComponent(c.student)+'&order=created_at.desc,id');
     if(!valid())return;list.replaceChildren();if(!rows.length){list.append(el('small',crT('No support requests yet.')));return}
     for(const r of rows){const a=el('div',undefined,'resource-item');a.append(el('strong',r.category+' · '+r.status),el('p',r.message));if(r.context_label)a.append(el('small',r.context_label));if(r.reply)a.append(el('p','CR: '+r.reply));list.append(a)}
   }
   panel.append(el('small',crT('Admin preview · record a real issue on behalf of the selected student. No message is sent.')),cat,context,message,save,status,el('strong',crT('My requests')),list);
   root.append(panel);
   try{await refreshHistory()}catch(e){if(valid())status.textContent=crT('Support history unavailable. ')+e.message}
 };
 let gen=0;const status=$('supportStatus'),list=$('supportList'),filter=$('supportFilter');
 window.clearSupportInbox=()=>{gen++;list.replaceChildren();status.textContent=''};
 window.openSupportInbox=async()=>{
   const n=++gen,auth=token;list.replaceChildren();status.textContent='';
   const valid=()=>gen===n&&!!token&&auth===token&&online()&&!$('supportInbox').hidden;
   if(!online()){status.textContent=crT('Sign in online to load support.');return}
   status.textContent=crT('Loading requests…');
   try{
     const [rs,qs,ts]=await Promise.all([
       readAll('/rest/v1/cr_support_requests?select=*&semester_no=eq.3&order=created_at.desc,id'),
       readAll('/rest/v1/cr_task_questions?select=*&semester_no=eq.3&order=created_at.desc,id'),
       readAll('/rest/v1/cr_tasks?select=id,title,subject_name&semester_no=eq.3&order=id')
     ]);if(!valid())return;
     const all=[...rs.map(r=>({...r,kind:'support',body:r.message})),...qs.map(q=>({...q,kind:'question',category:'Task Clarification',body:q.question,status:q.reply?'Replied':'Pending',context_label:ts.find(t=>t.id===q.task_id)?.title||'Task'}))].sort((a,b)=>(a.status==='Pending'?0:1)-(b.status==='Pending'?0:1)||b.created_at.localeCompare(a.created_at));
     const isClosed=r=>r.status==='Resolved'||r.status==='Rejected'||(r.kind==='question'&&r.status==='Replied');
     const shown=all.filter(r=>filter.value==='all'||(filter.value==='closed'?isClosed(r):!isClosed(r)));
     status.textContent=all.filter(r=>r.status==='Pending').length+' awaiting reply · '+all.length+' total';
     if(!shown.length)list.append(el('p',crT('No requests in this view.'),'muted'));
     for(const r of shown){
       const a=el('article',undefined,'resource-item'),name=reportRoster.find(s=>s.id===r.student_id)?.name||'Student';
       a.append(el('strong',r.category+' · '+r.status),el('small',name+' · '+new Date(r.created_at).toLocaleDateString('en-GB',{timeZone:'Europe/Moscow'})),el('small',r.context_label),el('p',r.body));
       if(r.reply)a.append(el('p','CR: '+r.reply));
       if(!isClosed(r)){
         const input=el('textarea');input.rows=2;input.maxLength=3000;input.placeholder=crT('Write a short reply');input.setAttribute('aria-label',crT('Reply to ')+name);input.value=r.reply||'';
         const row=el('div',undefined,'row');const action=(decision)=>async()=>{
           if(!valid())return;const reply=input.value.trim();if(!reply){status.textContent=crT('Write a reply or reason first.');return}
           for(const b of row.querySelectorAll('button'))b.disabled=true;
           try{
             if(r.kind==='question')await post('cr_task_questions',{reply,replied_at:new Date().toISOString()},'?id=eq.'+r.id+'&reply=is.null');
             else await post('cr_support_requests',{reply,status:decision,updated_at:new Date().toISOString()},'?id=eq.'+r.id+'&status=eq.'+r.status+'&updated_at=eq.'+encodeURIComponent(r.updated_at));
             if(valid())await openSupportInbox();
           }catch(e){if(valid()){status.textContent=crT(e.message);for(const b of row.querySelectorAll('button'))b.disabled=false}}
         };
         row.append(button('Reply',action('Replied')));if(r.kind==='support')row.append(button(crT('Resolve'),action('Resolved')),button(crT('Reject'),action('Rejected')));a.append(input,row);
       }
       list.append(a)
     }
   }catch(e){if(valid())status.textContent=crT('Inbox unavailable: ')+e.message}
 };
 $('quickSupport').onclick=()=>showTab('Support');$('supportRefresh').onclick=()=>openSupportInbox();filter.onchange=()=>openSupportInbox();
 window.addEventListener('offline',()=>{clearSupportInbox();status.textContent=crT('Connect online to access the inbox.')});
})();
