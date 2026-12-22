/* CR offline workspace: static shell only in the service worker; private data encrypted locally. */
(() => {
  'use strict';
  const notice = $('notice'), status = $('offlineStatus'), pendingList = $('pendingList');
  const reconnectForm = $('reconnectForm'), syncButton = $('syncNow');
  let vault = null, vaultKey = null, vaultSalt = null, vaultStorage = '', vaultRaw = null;
  let activeEmail = '', accountId = '', entryBase = null, syncing = false, networkFault = false;
  let shellReady = false, persistenceWarning = '';
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const clone = x => JSON.parse(JSON.stringify(x));
  const b64 = b => {const a=new Uint8Array(b);let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s);};
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const normalizedEmail = s => s.trim().toLowerCase();
  const sessionKey = s => [s.subject,s.date,s.number].join('|');
  const sameSelection = (a,b) => !!a && !!b && sessionKey(a) === sessionKey(b);
  const networkAvailable = () => navigator.onLine !== false && !networkFault;
  const isTransport = e => e?.transport === true;
  const authExpired = e => e?.status === 401;
  const validStatus = s => ['Present','Absent','Late','Excused','Medical Leave'].includes(s);
  function message(el, text) { el.textContent = crT(text); }
  function blankRows(roster) { return roster.map(r => ({id:r.id,status:'',topics:[]})); }
  function sortIds(a) { return a.map(x=>x.id).sort().join('|'); }
  function consistentRows(a,b) { return a.length===b.length && sortIds(a)===sortIds(b); }
  function canonical(data, saveMode) {
    return JSON.stringify(data.map(r => [r.id, ...(saveMode==='presentation'?[]:[r.status||'']), ...(saveMode==='attendance'?[]:[r.topics.slice().sort()])]).sort((a,b)=>a[0].localeCompare(b[0])));
  }
  const sameData = (a,b,m) => canonical(a,m)===canonical(b,m);
  const selectedMode = (a,b) => a===b?a:'both';
  function validSelection(s) { return s && s.subject && /^\d{4}-\d{2}-\d{2}$/.test(s.date) && Number.isInteger(s.number) && s.number>0; }
  function validateDraft(d, roster) {
    if(!validSelection(d.sel)||!['both','attendance','presentation'].includes(d.mode)||!consistentRows(d.rows,roster)) throw Error(crT('The student list changed; review this draft.'));
    for(const r of d.rows) {
      if(d.mode!=='presentation'&&!validStatus(r.status)) throw Error(crT('Mark attendance for every student first.'));
      if(d.mode!=='attendance'&&(!Array.isArray(r.topics)||r.topics.some(t=>typeof t!=='string'||!t.trim()))) throw Error(crT('Fill or remove empty presentation topics.'));
    }
  }
  async function emailStorage(email) {
    const hash=await crypto.subtle.digest('SHA-256',encoder.encode(email));
    return 'cr251623.offline.v1.'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function derive(password,salt) {
    const material=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function resetVault() { vault=null;vaultKey=null;vaultSalt=null;vaultStorage='';vaultRaw=null; }
  async function unlock(email,password,create,profile) {
    if(!crypto?.subtle) throw Error(crT('Encrypted offline storage needs a secure browser.'));
    const storage=await emailStorage(email);
    const raw=localStorage.getItem(storage);
    if(raw!==null) {
      try {
        const envelope=JSON.parse(raw);
        if(envelope.version!==1) throw Error(crT('Unknown vault version'));
        const salt=unb64(envelope.salt), k=await derive(password,salt);
        const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(envelope.iv),additionalData:encoder.encode(storage)},k,unb64(envelope.cipher));
        const v=JSON.parse(decoder.decode(plaintext));
        if(v.version!==1||!v.account||!Array.isArray(v.roster)||!Array.isArray(v.subjects)||!Array.isArray(v.pending)||!Array.isArray(v.known)) throw Error(crT('Invalid offline vault'));
        if(profile&&v.account!==profile.account) throw Error(crT('Account mismatch'));
        vault=v;vaultKey=k;vaultSalt=salt;vaultStorage=storage;vaultRaw=raw;
        return;
      } catch {
        throw Error(crT('Cannot unlock existing offline records with this password. They have not been erased.'));
      }
    }
    if(!create) throw Error(crT('Offline access is not prepared on this device. Sign in once while online.'));
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const k=await derive(password,salt);
    vaultKey=k;vaultSalt=salt;vaultStorage=storage;vaultRaw=null;
    await persist({version:1,account:profile.account,roster:profile.roster,subjects:profile.subjects,pending:[],known:[]});
  }
  async function persist(next) {
    if(!vaultStorage||!vaultKey) throw Error(crT('Encrypted offline storage is unavailable.'));
    const storage=vaultStorage,key=vaultKey,salt=vaultSalt,previous=vaultRaw;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(storage)},key,encoder.encode(JSON.stringify(next)));
    const raw=JSON.stringify({version:1,salt:b64(salt),iv:b64(iv),cipher:b64(bytes)});
    const write=()=>{
      if(localStorage.getItem(storage)!==previous) throw Error(crT('Offline data was changed in another tab. Close extra tabs and sign in again.'));
      localStorage.setItem(storage,raw);
      if(localStorage.getItem(storage)!==raw) throw Error(crT('Offline storage was not confirmed.'));
    };
    if(navigator.locks?.request) await navigator.locks.request(storage,write); else write();
    vault=next;vaultRaw=raw;
  }
  function knownFor(sel) { return vault?.known.find(x=>sameSelection(x.sel,sel))?.base; }
  function pendingFor(sel) { return vault?.pending.find(x=>sameSelection(x.sel,sel)); }
  function remember(next,sel,base) {
    next.known=next.known.filter(x=>!sameSelection(x.sel,sel));
    next.known.push({sel:clone(sel),base:clone(base)});
    if(next.known.length>30) next.known=next.known.slice(-30);
  }
  function rosterWith(data) {
    const lookup=new Map(data.map(r=>[r.id,r]));
    return reportRoster.map(s=>({id:s.id,name:s.name,status:lookup.get(s.id)?.status||'',topics:clone(lookup.get(s.id)?.topics||[])}));
  }
  function modeUi(m) {
    mode=m;
    [...$('modes').children].forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
  }
  function updateUi() {
    const online=navigator.onLine!==false&&!networkFault;
    const count=vault?.pending.length||0;
    crLabel(status,online&&token?'● Online':online&&!token?'● Reconnect to sync':'● Offline');
    status.dataset.state=online&&token?'online':'offline';
    crLabel($('offlineReady'),vault?(shellReady?'Offline ready on this device':'Preparing offline app…'):(persistenceWarning||'Offline storage unavailable'));
    $('pendingCount').textContent=count+' pending';
    syncButton.disabled=syncing||busy||!token||navigator.onLine===false||count===0;
    reconnectForm.hidden=!!token||navigator.onLine===false||!activeEmail;
    $('pendingSection').hidden=count===0;
    pendingList.replaceChildren();
    for(const draft of vault?.pending||[]) {
      const row=document.createElement('div');row.className='pending-row';
      const text=document.createElement('div'), label=document.createElement('strong'), meta=document.createElement('small');
      label.textContent=(reportSubjects.find(s=>s.id===draft.sel.subject)?.name||crT('Saved subject'))+' · '+draft.sel.date+' / Class '+draft.sel.number;
      meta.textContent=crT(draft.error||'Waiting for verified sync');text.append(label,meta);
      const open=document.createElement('button');open.textContent=crT('Open');open.disabled=busy||syncing;
      open.onclick=async()=>{if(dirty()&&!confirm(crT('Discard current unsaved edits?')))return;showTab('Entry');$('subject').value=draft.sel.subject;$('date').value=draft.sel.date;$('sessionNumber').value=draft.sel.number;loaded=null;baseline='';await loadSession();};
      const discard=document.createElement('button');discard.textContent=crT('Discard local');discard.disabled=busy||syncing;
      discard.onclick=async()=>{
        if(dirty()&&!confirm(crT('Discard current unsaved edits as well?')))return;
        if(!confirm(crT('Remove this encrypted local draft? The server record will not be changed. This cannot be undone.')))return;
        lock(true);
        try{const next=clone(vault);next.pending=next.pending.filter(x=>!sameSelection(x.sel,draft.sel));await persist(next);
          if(sameSelection(loaded,draft.sel)){loaded=null;baseline='';entryBase=null;$('roster').hidden=true;$('report').hidden=true;message($('saveStatus'),crT('Local draft discarded.'));}
        }catch(e){message(notice,e.message);}finally{lock(false);updateUi();}
      };
      row.append(text,open,discard);pendingList.append(row);
    }
    $('loadAnalytics').disabled=!token||!online||syncing;
    if(!token||!online) $('analyticsStatus').textContent=crT('Saved reports require internet and online sign-in.');
  }
  // Existing authenticated endpoint, with explicit transport failures and timeout.
  request=async function(path,opts={}) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try {
      let response;
      try{response=await fetch(base+path,{...opts,cache:'no-store',signal:controller.signal,headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...opts.headers}});}
      catch{networkFault=true;const e=Error(crT('Internet connection unavailable.'));e.transport=true;throw e;}
      networkFault=false;
      const raw=await response.text();let data=null;
      try{data=raw?JSON.parse(raw):null;}catch{throw Error(crT('Invalid server response.'));}
      if(!response.ok){const e=Error(data?.msg||data?.message||('Server error '+response.status));e.status=response.status;throw e;}
      return data;
    }finally{clearTimeout(timer);}
  };
  async function signIn(email,password) {
    const auth=await request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});
    return loadOnlineProfile(auth);
  }
  async function loadOnlineProfile(auth) {
    if(!auth?.access_token||!auth?.user?.id) throw Error(crT('Online sign-in was not confirmed.'));
    token=auth.access_token;
    try {
      const [allStudents,allSubjects,semesters,members,assignments,recorded]=await Promise.all([request('/rest/v1/students?select=id,name&order=name'),request('/rest/v1/subjects?select=id,name,teacher&order=name'),request('/rest/v1/cr_semesters?select=*&order=semester_no'),request('/rest/v1/cr_semester_students?select=semester_no,student_id,is_active'),request('/rest/v1/cr_semester_subjects?select=semester_no,subject_id'),request('/rest/v1/sessions?select=semester_no,id')]);
      if(!semesters.some(s=>s.semester_no===3&&s.status==='active'))throw Error(crT('Semester 3 is no longer active. Existing offline drafts remain safe. Contact the CR before continuing.'));
      const students=allStudents.filter(s=>members.some(m=>m.semester_no===3&&m.student_id===s.id&&m.is_active));
      const subjects=allSubjects.filter(s=>assignments.some(m=>m.semester_no===3&&m.subject_id===s.id));
      const semesterOverview=semesters.map(s=>({...s,students:members.filter(m=>m.semester_no===s.semester_no&&m.is_active).length,subjects:assignments.filter(m=>m.semester_no===s.semester_no).length,recorded:recorded.filter(m=>m.semester_no===s.semester_no).length}));
      if(!Array.isArray(students)||!students.length||!Array.isArray(subjects)||!subjects.length) throw Error(crT('This account has no workspace access.'));
      let schedule=null;try{const result=await request('/rest/v1/cr_schedule?select=*&semester_no=eq.3&order=class_date,start_time');if(Array.isArray(result))schedule=result;}catch{/* schedule must not block existing sign-in */}
      return {account:auth.user.id,roster:students,subjects,schedule,semesters:semesterOverview};
    }catch(e){token='';throw e;}
  }
  function enter(profile) {
    accountId=profile.account;
    $('subject').replaceChildren(crLabel(new Option('',''),'Choose subject'));
    profile.subjects.forEach(s=>$('subject').add(new Option(s.name+' — '+(s.teacher||''),s.id)));
    initAnalytics(profile.roster,profile.subjects);
    rows=rosterWith([]);
    $('progress').max=rows.length;$('studentCount').textContent=rows.length;
    $('login').hidden=true;$('workspace').hidden=false;$('entry').hidden=false;
    $('roster').hidden=true;loaded=null;baseline='';entryBase=null;
    if(typeof setSemesters==='function')setSemesters(profile.semesters??null);if(typeof setSchedule==='function')setSchedule(profile.schedule??null);$('todayCount').textContent='—';const launch=token?new URLSearchParams(location.search).get('view'):null;showTab(launch==='student-preview'?'StudentPreview':launch==='support'?'Support':launch==='corrections'?'Corrections':'Home');render(0);
    message(notice, token?'Private workspace · choose a subject and date.':'Offline workspace unlocked. New records stay encrypted on this device until online sign-in.');
    if(token) refreshToday();
    updateUi();
  }
  $('loginForm').onsubmit=async e=>{
    e.preventDefault();
    const button=e.target.querySelector('button'),email=normalizedEmail($('email').value),password=$('password').value;
    button.disabled=true;message(notice,crT('Signing in…'));resetVault();persistenceWarning='';token='';
    try {
      let profile=null;
      if(navigator.onLine!==false) {
        try{profile=await signIn(email,password);}catch(err){if(!isTransport(err))throw err;token='';}
      }
      activeEmail=email;
      if(profile) {
        try{
          await unlock(email,password,true,profile);
          const next=clone(vault);next.roster=profile.roster;next.subjects=profile.subjects;next.semesters=profile.semesters;if(Array.isArray(profile.schedule))next.schedule=profile.schedule;else profile.schedule=next.schedule??null;
          await persist(next);
        }catch(err){persistenceWarning=err.message;resetVault();}
        enter(profile);
        if(vault?.pending.length) setTimeout(syncAll,0);
      }else{
        await unlock(email,password,false,null);
        enter({account:vault.account,roster:vault.roster,subjects:vault.subjects,schedule:vault.schedule??null,semesters:vault.semesters??null});
      }
    }catch(err){token='';activeEmail='';resetVault();message(notice,err.message);}
    finally{$('password').value='';button.disabled=false;}
  };
  // The fragment is removed before any network call. No credentials or ticket are persisted.
  async function telegramLogin(){
    const params=new URLSearchParams(location.hash.slice(1));
    const ticket=params.get('cr-login'),initData=params.get('tgWebAppData');
    const launch=new URLSearchParams(location.search).get('auth');
    const validTicket=typeof ticket==='string'&&/^[0-9a-f]{64}$/.test(ticket);
    if(!initData&&!validTicket){
      if(launch==='telegram'||launch==='link')message(notice,crT('Telegram link expired or unavailable. Open a fresh link from the bot or use private login.'));
      return;
    }
    // Never use a copied browser ticket as a fallback for an invalid signed identity.
    params.delete('cr-login');params.delete('tgWebAppData');
    history.replaceState(null,'',location.pathname+location.search+(params.size?'#'+params.toString():''));
    if(navigator.onLine===false)return message(notice,crT('Connect online and open a fresh Telegram link.'));
    const button=$('loginForm').querySelector('button');button.disabled=true;message(notice,crT('Signing in with Telegram…'));resetVault();persistenceWarning='';token='';
    try{
      const auth=await request('/functions/v1/cr-telegram-login',{method:'POST',body:JSON.stringify(initData?{initData}:{ticket})});
      const profile=await loadOnlineProfile(auth);
      activeEmail='';enter(profile);
      message(notice,crT('Signed in with Telegram. Online-only mode; use your private password to unlock encrypted offline drafts.'));
    }catch{token='';activeEmail='';resetVault();message(notice,crT('Telegram link expired or unavailable. Open a fresh link from the bot or use private login.'));}
    finally{button.disabled=false;}
  }
  if(document.readyState==='complete')queueMicrotask(telegramLogin);else window.addEventListener('load',telegramLogin,{once:true});
  reconnectForm.onsubmit=async e=>{
    e.preventDefault();if(busy||syncing)return;
    const password=$('reconnectPassword').value;lock(true);
    try{
      const p=await signIn(activeEmail,password);
      if(p.account!==accountId){token='';throw Error(crT('This is not the offline workspace owner.'));}
      if(vault){
        const next=clone(vault);next.roster=p.roster;next.subjects=p.subjects;next.semesters=p.semesters;if(Array.isArray(p.schedule))next.schedule=p.schedule;else p.schedule=next.schedule??null;
        await persist(next);
      }
      if(!consistentRows(reportRoster,p.roster)){
        if(dirty()) { token='';throw Error(crT('Roster changed. Save current draft locally and sign in again.')); }
        enter(p);
      }
      if(typeof setSemesters==='function')setSemesters(p.semesters??null);if(typeof setSchedule==='function'&&Array.isArray(p.schedule))setSchedule(p.schedule);message(notice,crT('Online sign-in confirmed.'));
    }catch(err){token='';message(notice,err.message);}
    finally{$('reconnectPassword').value='';lock(false);updateUi();}
    if(token) syncAll();
  };
  async function remote(sel,roster) {
    const sessions=await request('/rest/v1/sessions?select=id&semester_no=eq.3&subject_id=eq.'+encodeURIComponent(sel.subject)+'&class_date=eq.'+encodeURIComponent(sel.date)+'&session_number=eq.'+sel.number);
    if(!Array.isArray(sessions)||sessions.length>1)throw Error(crT('Unexpected duplicate session. Review on the server.'));
    const id=sessions[0]?.id||null, data=blankRows(roster);
    if(id) {
      const [attendance,presentations]=await Promise.all([request('/rest/v1/attendance?select=student_id,status,revision&session_id=eq.'+id),request('/rest/v1/presentations?select=student_id,topic&session_id=eq.'+id+'&order=id')]);
      if(!Array.isArray(attendance)||!Array.isArray(presentations))throw Error(crT('Incomplete session response.'));
      const map=new Map(data.map(r=>[r.id,r])), seen=new Set();
      for(const a of attendance){if(!map.has(a.student_id)||seen.has(a.student_id)||!validStatus(a.status))throw Error(crT('Stored attendance is inconsistent.'));seen.add(a.student_id);map.get(a.student_id).status=a.status;map.get(a.student_id).revision=a.revision;}
      for(const p of presentations){if(!map.has(p.student_id)||typeof p.topic!=='string')throw Error(crT('Stored presentation is inconsistent.'));map.get(p.student_id).topics.push(p.topic);}
    }
    return {known:true,id,rows:data};
  }
  loadSession=async function() {
    if(busy||syncing)return;
    if(dirty()&&!confirm(crT('Discard unsaved changes?'))){restore();return;}
    const sel=selection();
    $('report').hidden=true;$('roster').hidden=true;loaded=null;baseline='';entryBase=null;message($('saveStatus'),'');
    if(!validSelection(sel))return;
    lock(true);
    try{
      const draft=pendingFor(sel);
      let baseState, display;
      if(draft) {
        if(!consistentRows(draft.rows,reportRoster))throw Error(crT('Student list changed. Keep this draft for review.'));
        baseState=clone(draft.base);display=clone(draft.rows);modeUi(draft.mode);
        message($('saveStatus'),draft.error||'Encrypted local draft · pending sync.');
      }else{
        if(token&&navigator.onLine!==false) {
          try{
            baseState=await remote(sel,reportRoster);
            if(vault){try{const next=clone(vault);remember(next,sel,baseState);await persist(next);}catch(err){message(notice,crT('Could not cache this session: ')+err.message);}}
          }catch(err){if(authExpired(err))token='';else if(!isTransport(err))throw err;}
        }
        if(!baseState) {
          if(!vault)throw Error(crT('Offline storage unavailable. Reconnect before creating records.'));
          baseState=knownFor(sel)||{known:false,id:null,rows:blankRows(reportRoster)};
          if(!consistentRows(baseState.rows,reportRoster))throw Error(crT('Student list changed; reconnect to verify the session.'));
          message($('saveStatus'),baseState.known?'Cached session · offline edits will sync after verification.':'Offline new-session draft · existing server data will be checked before saving.');
        }else message($('saveStatus'),baseState.id?'Saved record loaded.':'New class session.');
        display=baseState.rows;
      }
      rows=rosterWith(display);entryBase=clone(baseState);
      loaded=sel;baseline=snapshot();render(0);$('roster').hidden=false;
    }catch(err){message(notice,crT('Load failed: ')+err.message);}
    finally{lock(false);updateUi();}
  };
  const existingOnlineSave=$('save').onclick;
  $('save').onclick=async()=>{
    if(busy||syncing||!loaded||!entryBase)return;
    const changes=changedSections();
    if((mode==='attendance'&&changes.presentation)||(mode==='presentation'&&changes.attendance)){
      message($('saveStatus'),crT('Unsaved changes in both sections. Select Both to save everything.'));return;
    }
    const previous=pendingFor(loaded);
    const draft={sel:clone(loaded),base:clone(previous?.base||entryBase),mode:previous?selectedMode(previous.mode,mode):mode,rows:JSON.parse(snapshot()),savedAt:new Date().toISOString(),error:''};
    try{validateDraft(draft,reportRoster);}catch(err){message($('saveStatus'),err.message);return;}
    if(!vault){
      if(token&&networkAvailable()&&entryBase.known) return existingOnlineSave();
      message($('saveStatus'),crT('Cannot save offline: encrypted storage is unavailable. Keep this page open and reconnect.'));return;
    }
    lock(true);
    try {
      const next=clone(vault);next.pending=next.pending.filter(x=>!sameSelection(x.sel,draft.sel));next.pending.push(draft);
      await persist(next);baseline=snapshot();
      message($('saveStatus'),crT('Saved securely on this device · pending server sync.'));
    }catch(err){message($('saveStatus'),crT('Not saved: ')+err.message);return;}
    finally{lock(false);updateUi();}
    if(token&&navigator.onLine!==false) await syncAll();
  };
  async function syncDraft(d,liveRoster) {
    validateDraft(d,liveRoster);
    if(!consistentRows(d.base.rows,liveRoster))throw Error(crT('Roster changed; review this draft before syncing.'));
    const current=await remote(d.sel,liveRoster);
    // If a prior submission was accepted but its reply was lost, do not write again.
    if(current.id&&sameData(current.rows,d.rows,d.mode))return current;
    if(d.base.known) {
      if(d.base.id!==current.id||!sameData(current.rows,d.base.rows,d.mode))throw Error(crT('Conflict: the saved session changed. Local draft retained; review manually.'));
    }else if(current.id)throw Error(crT('Conflict: a session already exists on the server. Local draft retained; review manually.'));
    const id=await request('/rest/v1/rpc/save_cr_session_guarded',{method:'POST',body:JSON.stringify({p_subject:d.sel.subject,p_date:d.sel.date,p_number:d.sel.number,p_mode:d.mode,p_rows:d.rows,p_expected_session:d.base.id||null,p_expected_rows:d.base.rows})});
    if(typeof id!=='string'||!id)throw Error(crT('Save not confirmed. Draft retained.'));
    const saved=await remote(d.sel,liveRoster);
    if(saved.id!==id||!sameData(saved.rows,d.rows,d.mode))throw Error(crT('Server verification did not match. Draft retained.'));
    return saved;
  }
  async function syncAll() {
    if(syncing||busy||!vault||!token||navigator.onLine===false||!vault.pending.length){updateUi();return;}
    if(dirty()){message(notice,crT('Save the current edits before syncing pending drafts.'));return;}
    syncing=true;lock(true);updateUi();
    try{
      const [allRoster,memberRows]=await Promise.all([request('/rest/v1/students?select=id,name&order=name'),request('/rest/v1/cr_semester_students?select=student_id&semester_no=eq.3&is_active=eq.true')]);const liveRoster=allRoster.filter(s=>memberRows.some(m=>m.student_id===s.id));
      if(!Array.isArray(liveRoster)||!consistentRows(liveRoster,reportRoster))throw Error(crT('Student list changed. Sign in again to review pending drafts.'));
      for(const item of clone(vault.pending)) {
        const draft=pendingFor(item.sel);if(!draft)continue;
        try{
          const saved=await syncDraft(draft,liveRoster);
          const next=clone(vault);next.pending=next.pending.filter(x=>!sameSelection(x.sel,draft.sel));remember(next,draft.sel,saved);await persist(next);
          if(sameSelection(loaded,draft.sel)){
            rows=rosterWith(saved.rows);entryBase=clone(saved);baseline=snapshot();render(0);
            message($('saveStatus'),crT('Saved to Supabase and verified ✓ · Sheets update on the next scheduled sync.'));
          }
          clearAnalytics();
        }catch(err){
          if(authExpired(err))token='';
          if(isTransport(err)||!token){message(notice,err.message+' Draft retained.');break;}
          const next=clone(vault), remain=next.pending.find(x=>sameSelection(x.sel,draft.sel));
          if(remain){remain.error=err.message;try{await persist(next);}catch(storageError){message(notice,'Draft retained. '+storageError.message);break;}}
          if(sameSelection(loaded,draft.sel))message($('saveStatus'),err.message);
        }
      }
      if(token)refreshToday();
    }catch(err){if(authExpired(err))token='';message(notice,crT('Sync stopped: ')+err.message+' Local records retained.');}
    finally{syncing=false;lock(false);updateUi();}
  }
  syncButton.onclick=syncAll;
  $('logout').onclick=()=>{
    if(busy||syncing)return;
    if(dirty()&&!confirm(crT('Discard unsaved edits and sign out?')))return;
    if(vault?.pending.length&&!confirm(crT('Pending drafts will stay encrypted on this device. You can unlock them by signing in again. Sign out?')))return;
    loaded=null;baseline='';entryBase=null;activeEmail='';accountId='';resetVault();persistenceWarning='';oldLogout();if(typeof clearResources==='function')clearResources();if(typeof clearStudentPreview==='function')clearStudentPreview();if(typeof clearSupportInbox==='function')clearSupportInbox();if(typeof clearProfessorAdmin==='function')clearProfessorAdmin();if(typeof clearCorrectionInbox==='function')clearCorrectionInbox();if(typeof setSemesters==='function')setSemesters(null);if(typeof setSchedule==='function')setSchedule(null);
    pendingList.replaceChildren();$('reconnectPassword').value='';
  };
  window.addEventListener('offline',()=>{networkFault=true;updateUi();});
  window.addEventListener('online',()=>{networkFault=false;updateUi();if(token)syncAll();});
  window.addEventListener('focus',()=>{if(token&&navigator.onLine!==false&&vault?.pending.length)syncAll();});
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(()=>{shellReady=true;updateUi();}).catch(()=>{shellReady=false;persistenceWarning='Offline app could not be cached. Open it again while online.';updateUi();});
  }else{persistenceWarning='This browser cannot install the offline app.';updateUi();}
})();


