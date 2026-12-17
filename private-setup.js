/* Admin-only pre-launch setup. No student login, notification, or launch action. */
(()=>{
 const status=$('setupStatus'), list=$('setupList');
 let generation=0, busy=false;
 const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
 const online=()=>!!token&&navigator.onLine!==false;
 const active=(gen,auth)=>gen===generation&&token===auth&&online();
 const clear=()=>{generation++;list.replaceChildren();status.textContent='';busy=false};
 window.clearPrivateSetup=clear;
 $('logout').addEventListener('click',clear,true);
 const addField=(form,title,type,value)=>{const label=crLabel(el('label'),title),input=el('input');input.type=type;input.value=value??'';label.append(input);form.append(label);return input};
 const save=async(table,body,conflict)=>request('/rest/v1/'+table+'?on_conflict='+conflict,{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify(body)});
 window.openPrivateSetup=async()=>{
   clear();if(!online()){crLabel(status,'Connect and sign in online to manage settings.');return}
   const gen=generation,auth=token;
   crLabel(status,'Loading private settings…');
   try{
    const [links,reqs]=await Promise.all([readAll('/rest/v1/cr_student_access?select=student_id,telegram_id&order=student_id'),readAll('/rest/v1/cr_presentation_requirements?select=subject_id,required_count,due_on&semester_no=eq.3&order=subject_id')]);
    if(!active(gen,auth))return;
    const run=async(button,fn)=>{
      if(busy||!active(gen,auth))return;busy=true;button.disabled=true;crLabel(status,'Saving…');
      try{const result=await fn();if(!Array.isArray(result)||result.length!==1)throw Error(crT('Save not confirmed. Refresh before retrying.'));if(active(gen,auth))crLabel(status,'Saved privately. Student access remains closed.')}
      catch(e){if(active(gen,auth))status.textContent=crT(e.message)}
      finally{if(active(gen,auth)){busy=false;button.disabled=false}}
    };
    const studentSection=el('details',undefined,'preview-card');studentSection.append(crLabel(el('summary'),'Student Access · Telegram IDs'),crLabel(el('p',undefined,'muted'),'Registration is locked. Saved IDs are not verified and cannot log in. Leave blank to unlink.'));
    for(const student of reportRoster){
      const f=el('form');f.className='resource-item';f.append(el('strong',student.name));
      const id=addField(f,crT('Telegram numeric ID'),'text',links.find(x=>x.student_id===student.id)?.telegram_id);id.inputMode='numeric';id.pattern='[1-9][0-9]{0,15}';id.maxLength=16;id.autocomplete='off';
      const b=crLabel(el('button'),'Save private ID');b.type='submit';f.append(b);
      f.onsubmit=e=>{e.preventDefault();const v=id.value.trim();if(v&&!/^[1-9][0-9]{0,15}$/.test(v)){crLabel(status,'Use a numeric Telegram ID, not a username.');return}run(b,()=>save('cr_student_access',{student_id:student.id,telegram_id:v||null,updated_at:new Date().toISOString()},'student_id'))};
      studentSection.append(f);
    }
    const requirements=el('details',undefined,'preview-card');requirements.open=true;requirements.append(crLabel(el('summary'),'Presentation requirements · Semester 3'),crLabel(el('p',undefined,'muted'),'Only enter confirmed requirements. A blank count means not configured; zero means none required.'));
    for(const subject of reportSubjects){
      const r=reqs.find(x=>x.subject_id===subject.id),f=el('form');f.className='resource-item';f.append(el('strong',subject.name));
      const count=addField(f,crT('Required presentations'),'number',r?.required_count);count.min='0';count.max='1000';count.step='1';count.required=true;
      const due=addField(f,crT('Deadline (optional)'),'date',r?.due_on);
      const b=crLabel(el('button'),'Save requirement');b.type='submit';f.append(b);
      f.onsubmit=e=>{e.preventDefault();if(!count.checkValidity()||!count.value)return;run(b,()=>save('cr_presentation_requirements',{semester_no:3,subject_id:subject.id,required_count:Number(count.value),due_on:due.value||null,updated_at:new Date().toISOString()},'semester_no,subject_id'))};
      requirements.append(f);
    }
    list.append(studentSection,requirements);crLabel(status,'Private setup · no launch controls');
   }catch(e){if(active(gen,auth))status.textContent=crT(e.message)}
 };
 $('setupRefresh').onclick=()=>openPrivateSetup();
 $('quickSetup').onclick=()=>showTab('PrivateSetup');
})();