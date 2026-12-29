/* Only public, immutable application-shell assets. Never cache API/auth requests. */
const CACHE = 'cr251623-shell-v41';
const ROOT = new URL('./', self.location.href);
const FILES = ['index.html','performance-design.css','i18n.js','i18n.js?v=29','offline.js','offline.js?v=29','resources.js','academic-report.js','student-preview.js','student-preview.js?v=36','cr-report-font.js?v=1','cr-report-pdf.js?v=3','support.js','support.js?v=31','resources.js?v=31','professors.js','corrections.js','corrections.js?v=40','private-setup.js','backup.js','backup.js?v=34','offline-recovery.html','import.js','activity.js','groups.js','data-quality.js','recovery.js','teacher-export.js','teacher-export.js?v=3','admin-overview.js','late-manager.js','manifest.webmanifest','icon.svg'];
const ALLOWED = new Set(FILES.map(f=>new URL(f,ROOT).href));
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const c=await caches.open(CACHE);
    await c.addAll(FILES.map(f=>new Request(new URL(f,ROOT),{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith('cr251623-shell-')&&key!==CACHE)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==ROOT.origin||!u.href.startsWith(ROOT.href))return;
  const page=req.mode==='navigate'&&(u.pathname===ROOT.pathname||u.pathname===new URL('index.html',ROOT).pathname);
  if(!page&&!ALLOWED.has(u.href))return;
  event.respondWith((async()=>{
    const c=await caches.open(CACHE),key=page?new URL('index.html',ROOT).href:u.href;
    try{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),4500);
      let response;
      try{response=await fetch(req,{signal:controller.signal});}finally{clearTimeout(timer);}
      if(response.ok&&!response.redirected){try{await c.put(key,response.clone());}catch{/* Online browsing still works if disk cache is full. */}}
      if(response.ok)return response;
      throw Error('Shell not available');
    }catch{
      const cached=await c.match(key);
      return cached||new Response('Open CR Management online once to prepare offline access.',{status:503,headers:{'Content-Type':'text/plain'}});
    }
  })());
});




