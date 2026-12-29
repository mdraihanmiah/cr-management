/* Teacher exports: actual report rows; no external dependency or network request. */
const CRTeacherExport=(()=>{
 const enc=new TextEncoder();
 const esc=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 function sections(rows){
  const blocks=[];let current=[];
  for(const row of rows.slice(2)){if(!row.length){if(current.length)blocks.push(current);current=[]}else current.push(row)}
  if(current.length)blocks.push(current);
  const out=[];
  for(const block of blocks){const title=block[0].length===1?String(block.shift()[0]):'';if(!block.length)continue;
   const width=block[0].length;if(block.some(r=>r.length!==width))throw Error('Report export has inconsistent columns.');
   if(width<=8){out.push({title,rows:block});continue}
   for(let i=1;i<width;i+=7){const end=Math.min(width,i+7);out.push({title:(title||'Report')+' · '+Math.ceil(i/7),rows:block.map(r=>[r[0],...r.slice(i,end)])})}
  }return out;
 }
 const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
 function crc(b){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return(c^0xffffffff)>>>0}
 function zip(files){
  const chunks=[],central=[];let offset=0,centralSize=0;
  for(const [name,text] of Object.entries(files)){const n=enc.encode(name),data=enc.encode(text),c=crc(data),l=new Uint8Array(30+n.length),v=new DataView(l.buffer);
   v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,c,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);l.set(n,30);chunks.push(l,data);
   const h=new Uint8Array(46+n.length),d=new DataView(h.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint32(16,c,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);h.set(n,46);central.push(h);offset+=l.length+data.length;centralSize+=h.length;
  }
  const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length,true);d.setUint16(10,central.length,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
  const output=new Uint8Array(offset+centralSize+22);let cursor=0;for(const b of [...chunks,...central,end]){output.set(b,cursor);cursor+=b.length}return output;
 }
 function para(value,bold=false,size=20){return '<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:rPr>'+(bold?'<w:b/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+esc(value)+'</w:t></w:r></w:p>'}
 function table(rows){
  const w=Math.floor(14500/rows[0].length);
  return '<w:tbl><w:tblPr><w:tblW w:w="14500" w:type="dxa"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="CBD5E1"/>').join('')+'</w:tblBorders></w:tblPr><w:tblGrid>'+rows[0].map(()=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+rows.map((r,i)=>'<w:tr>'+(i===0?'<w:trPr><w:tblHeader/></w:trPr>':'')+r.map(c=>'<w:tc><w:tcPr><w:tcW w:w="'+w+'" w:type="dxa"/>'+(i===0?'<w:shd w:fill="DDEFE6"/>':'')+'</w:tcPr>'+para(c,i===0,18)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
 }
 function docx(rows,meta){
  const parts=sections(rows);if(!parts.length)throw Error('Load saved records first.');
  const doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+para(meta.title,true,34)+para(meta.subject,true,26)+para(meta.subtitle)+para(meta.note)+parts.map(p=>(p.title?para(p.title,true,24):'')+table(p.rows)+para('')).join('')+'<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="900" w:bottom="720" w:left="900"/></w:sectPr></w:body></w:document>';
  return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':doc});
 }
 return {docx,sections};
})();
if(typeof module!=='undefined')module.exports=CRTeacherExport;
if(typeof document!=='undefined')(()=>{
 const word=$('teacherWord'),print=$('teacherPrint');const ready=()=>!!token&&!$('loadAnalytics').disabled&&!$('exportAnalytics').disabled&&csvRows.length>2;
 function meta(){return {title:crT('Teacher academic report'),subject:reportSubjects.find(s=>s.id===$('reportSubject').value)?.name||'',subtitle:'251-623 · '+crT('Semester')+' 3 · '+new Date().toLocaleDateString(crLocale(),{timeZone:'Europe/Moscow'}),note:crT('Saved CR records only. Present and Late count as attended; Excused and Medical Leave and missing marks are excluded. Review before sharing.')}}
 const rows=()=>csvRows.map(r=>r.slice());
 function ensure(){if(!ready()){alert(crT('Load saved records first.'));return false}if(!confirm(crT('Export private teacher report? Review before sharing.')))return false;return true}
 const clearPrint=()=>{document.body.classList.remove('cr-teacher-print');document.getElementById('teacherPrintRoot')?.remove()};
 window.addEventListener('afterprint',clearPrint);$('logout').addEventListener('click',clearPrint,true);
 word.onclick=()=>{if(!ensure())return;try{const m=meta(),bytes=CRTeacherExport.docx(rows(),m),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})),a=document.createElement('a');a.href=url;a.download='CR-251-623-teacher-report.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){alert(crT(e.message))}};
 print.onclick=()=>{if(!ensure())return;clearPrint();const m=meta(),root=document.createElement('article');root.id='teacherPrintRoot';
  const add=(tag,v)=>{const e=document.createElement(tag);e.textContent=v;root.append(e)};
  add('h1',m.title);add('h2',m.subject);add('p',m.subtitle);add('p',m.note);
  for(const part of CRTeacherExport.sections(rows())){if(part.title)add('h3',part.title);const table=document.createElement('table');const hr=table.createTHead().insertRow();for(const v of part.rows[0]){const th=document.createElement('th');th.textContent=v;hr.append(th)}const body=table.createTBody();for(const r of part.rows.slice(1)){const tr=body.insertRow();for(const v of r)tr.insertCell().textContent=v}root.append(table)}
  document.body.append(root);document.body.classList.add('cr-teacher-print');try{window.print()}finally{clearPrint()}
 };
})();

/* Teacher Academic Report v3: one-page A4 landscape, saved subject records only. */
(() => {
"use strict";
const W=841.89,H=595.28, M=17, R=W-M, full=R-M;
const marks={Present:"P",Absent:"A",Late:"L",Excused:"E","Medical Leave":"M"};
const num=n=>{if(!Number.isInteger(n)||n<0)throw Error("Invalid presentation count");return n;};
function build({subject,roster,sessions,attendance,presentations,supplements,requirements,asOf}){
 if(!subject?.id||!subject.name||!roster.length)throw Error("Admin access required");
 const ids=new Set(sessions.map(s=>s.id)),studentIds=new Set(roster.map(s=>s.id));
 if(ids.size!==sessions.length||studentIds.size!==roster.length||!roster.every(s=>s.id&&typeof s.name==="string"&&s.name.length))throw Error("Invalid roster or class records");
 const indexed=new Map();
 for(const a of attendance){
  const k=a.session_id+"|"+a.student_id;
  if(!ids.has(a.session_id)||!marks[a.status]||indexed.has(k))throw Error("Invalid or duplicate attendance record");
  indexed.set(k,marks[a.status]);
 }
 if(new Set(presentations.map(p=>p.id)).size!==presentations.length||presentations.some(p=>!ids.has(p.session_id)))throw Error("Invalid presentation records");
 if(requirements.length>1||new Set(supplements.map(s=>s.student_id)).size!==supplements.length)throw Error("Duplicate presentation totals");
 const required=requirements.length?num(requirements[0].required_count):null;
 const data=roster.map(s=>{
  const status=sessions.map(d=>indexed.get(d.id+"|"+s.id)||"-");
  const attended=status.filter(v=>v==="P"||v==="L").length,eligible=attended+status.filter(v=>v==="A").length;
  const e=supplements.find(x=>x.student_id===s.id),dated=presentations.filter(p=>p.student_id===s.id).length,
  undated=num(e?.presented_undated??0),approved=num(e?.approved_later??0);
  return {name:s.name,status,attended,eligible,completed:dated+undated+approved,required};
 });
 return {subject:subject.name,asOf,sessions,data,required};
}
function create(report,language="en"){
 const f=globalThis.crReportFont;if(!f)throw Error("Report font unavailable. Reload online.");
 const E=new TextEncoder(),enc=s=>E.encode(s),hex=n=>n.toString(16).padStart(4,"0").toUpperCase();
 function join(parts){const out=new Uint8Array(parts.reduce((n,a)=>n+a.length,0));let at=0;for(const a of parts){out.set(a,at);at+=a.length}return out}
 const ru=language==="ru",T=(a,b)=>ru?b:a;
 const glyph=c=>f.glyphs[c.codePointAt(0)]||f.glyphs[63],width=(s,size)=>Array.from(String(s)).reduce((n,c)=>n+glyph(c)[1],0)*size/1000;
 const textHex=s=>Array.from(String(s)).map(c=>hex(glyph(c)[0])).join("");
 // Never silently substitute missing characters in an original name.
 for(const s of report.data)if(Array.from(s.name).some(c=>!f.glyphs[c.codePointAt(0)]))throw Error(T("A student name contains an unsupported character. No PDF created.","Имя содержит неподдерживаемый символ. PDF не создан."));
 const navy="0.08 0.23 0.30",ink="0.09 0.19 0.24",muted="0.29 0.37 0.42",pale="0.93 0.96 0.97",line="0.83 0.88 0.90",white="1 1 1",teal="0.09 0.49 0.45";
 const statusColors={P:["0.87 0.94 0.89","0.08 0.39 0.27"],A:["0.98 0.90 0.90","0.62 0.19 0.22"],L:["1 0.95 0.80","0.47 0.32 0.08"],E:["0.91 0.93 0.96",muted],M:["0.91 0.93 0.96",muted],"-":[white,muted]};
 let lines=[];
 function box(x,t,w,h,c){if(w>0&&h>0)lines.push("q "+c+" rg "+[x,H-t-h,w,h].map(v=>v.toFixed(2)).join(" ")+" re f Q")}
 function label(v,x,t,size=11,col=ink,bold=false,max=full,align=0){
  const s=String(v??"");size=Math.min(size,max*1000/(width(s,1000)||1));x-=align*width(s,size);
  lines.push("q "+col+" rg "+col+" RG BT /F1 "+size.toFixed(3)+" Tf "+(bold?(size*.028).toFixed(3)+" w 2 Tr ":"0 Tr ")+"1 0 0 1 "+x.toFixed(2)+" "+(H-t).toFixed(2)+" Tm <"+textHex(s)+"> Tj ET Q");
 }
 const {data,sessions,required}=report;
 const total=data.length,eligible=data.reduce((a,s)=>a+s.eligible,0),attended=data.reduce((a,s)=>a+s.attended,0),completed=data.reduce((a,s)=>a+s.completed,0);
 const percent=(n,d)=>d?(n/d*100).toFixed(1).replace(/\.0$/,"")+"%":"-";
 box(0,0,W,H,white);box(M,12,full,65,navy);
 label(T("MOSCOW POLYTECHNIC UNIVERSITY","МОСКОВСКИЙ ПОЛИТЕХНИЧЕСКИЙ УНИВЕРСИТЕТ"),M+12,27,10,white,true,600);
 label(T("Teacher Academic Report","Учебный отчёт для преподавателя"),M+12,48,20,white,true,580);
 label(report.subject,M+12,66,12,white,true,580);
 label(T("Group 251-623  |  Semester 3","Группа 251-623  |  Семестр 3"),R-12,31,11,white,false,210,1);
 label(T("As of ","На дату ")+report.asOf,R-12,48,10,white,false,210,1);
 const cards=[[T("STUDENTS","СТУДЕНТЫ"),total],[T("RECORDED ATTENDANCE","УЧТЁННАЯ ПОСЕЩАЕМОСТЬ"),percent(attended,eligible)],[T("PRESENTATIONS CREDITED","ЗАЧТЕНО ПРЕЗЕНТАЦИЙ"),completed+(required===null?"":" / "+required*total)]];
 const cw=(full-16)/3;cards.forEach(([title,value],i)=>{const x=M+i*(cw+8);box(x,84,cw,47,pale);label(title,x+10,99,9.5,muted,true,cw-20);label(value,x+10,120,21,navy,true,cw-20)});
 const noW=25,nameW=222,attW=112,presW=110, dateX=M+noW+nameW,dateArea=full-noW-nameW-attW-presW,attX=dateX+dateArea,preX=attX+attW;
 const n=sessions.length, dw=dateArea/Math.max(1,n),top=142,headH=40,rowY=top+headH,rowH=Math.min(21,(535-rowY)/total),end=rowY+rowH*total;
 box(M,top,full,headH,navy);
 label(T("No.","№"),M+noW/2,165,10,white,true,noW-3,.5);
 label(T("Student name","ФИО студента"),M+noW+5,165,12,white,true,nameW-10);
 label(T("CLASS DATE / SESSION","ДАТА / ЗАНЯТИЕ"),dateX+dateArea/2,154,9,white,true,dateArea-4,.5);
 if(!n)label(T("No saved classes","Нет записанных занятий"),dateX+dateArea/2,173,10,white,false,dateArea-4,.5);
 sessions.forEach((s,j)=>{const x=dateX+(j+.5)*dw,ds=s.class_date.slice(8,10)+"."+s.class_date.slice(5,7);
  label(ds,x,167,9,white,true,dw-2,.5);label("#"+s.session_number,x,177,7.5,white,false,dw-2,.5);
 });
 label(T("Attendance","Посещаемость"),attX+attW/2,160,11,white,true,attW-8,.5);
 label(T("Attended / counted","Был / учтено"),attX+attW/2,174,9,white,false,attW-8,.5);
 label(T("Presentation","Презентации"),preX+presW/2,160,11,white,true,presW-8,.5);
 label(T("Credited / required","Зачтено / требуется"),preX+presW/2,174,9,white,false,presW-8,.5);
 data.forEach((s,i)=>{
  const t=rowY+i*rowH,mid=t+rowH/2,base=mid+4;
  if(i%2===0)box(M,t,full,rowH,pale);
  label(i+1,M+noW/2,base,10,muted,false,noW-4,.5);
  label(s.name,M+noW+5,base,12,ink,false,nameW-10);
  s.status.forEach((v,j)=>{const x=dateX+(j+.5)*dw,c=statusColors[v],bw=Math.min(17,dw-2),bh=Math.min(15,rowH-2);
   if(bw>0)box(x-bw/2,mid-bh/2,bw,bh,c[0]);
   label(v,x,mid+3.1,10,c[1],true,Math.max(1,dw-2),.5);
  });
  const val=percent(s.attended,s.eligible);
  label(val,attX+8,mid+3.7,12,ink,true,49);
  label(s.attended+" / "+s.eligible,attX+attW-6,mid+3.7,10,muted,false,48,1);
  box(attX+8,t+rowH-3,attW-16,2,line);if(s.eligible)box(attX+8,t+rowH-3,(attW-16)*s.attended/s.eligible,2,teal);
  label(s.completed+" / "+(s.required===null?"-":s.required),preX+presW/2,base,12,ink,true,presW-12,.5);
 });
 for(const x of [dateX,attX,preX])box(x,rowY,.65,end-rowY,line);
 box(M,end,full,.7,line);
 const legendY=Math.max(551,end+13);
 const legend=[["P",T("Present","Присутствие")],["A",T("Absent","Отсутствие")],["L",T("Late","Опоздание")],["E",T("Excused","Уваж. причина")],["M",T("Medical","Больничный")],["-",T("Not recorded","Нет отметки")]];
 let lx=M;
 legend.forEach(([v,s])=>{const c=statusColors[v];box(lx,legendY-9,15,12,c[0]);label(v,lx+7.5,legendY,9,c[1],true,13,.5);label(s,lx+19,legendY,9,muted,false,100);lx+=19+width(s,9)+13});
 label(T("P + L count as attended; E, M and unmarked records are excluded. Presentation: dated + undated + approved late; '-' = requirement not set.","P + L: посещение; E, M и нет отметки не учитываются. Презентации: с датой + без даты + одобренные поздние; '-' = норма не задана."),M,567,8.5,muted,false,full);
 label(T("Prepared by Class Representative  |  Saved records only; not an official grade.","Подготовлено старостой  |  Учтённые записи; не официальная оценка."),M,582,9,muted,false,full-85);
 label("1 / 1",R,582,9,muted,true,60,1);
 const pages=[lines.join("\n")];
 const objs=[null],reserve=()=>{objs.push(null);return objs.length-1},set=(id,s)=>{objs[id]=typeof s==="string"?enc(s):s},ref=id=>id+" 0 R",stream=(bytes,extra="")=>join([enc("<< /Length "+bytes.length+" "+extra+" >>\nstream\n"),bytes,enc("\nendstream")]);
 const cat=reserve(),tree=reserve(),font=reserve(),cid=reserve(),desc=reserve(),fontFile=reserve(),unicode=reserve(),name="/"+f.meta.name;
 const glyphmap=new Map();for(const [ch,[id,w]] of Object.entries(f.glyphs))if(!glyphmap.has(id))glyphmap.set(id,[Number(ch),w]);
 const sorted=[...glyphmap.entries()].sort((a,b)=>a[0]-b[0]);let cmap="/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /CRUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
 for(let i=0;i<sorted.length;i+=90){const group=sorted.slice(i,i+90);cmap+=group.length+" beginbfchar\n"+group.map(([id,[ch]])=>"<"+hex(id)+"> <"+hex(ch)+">").join("\n")+"\nendbfchar\n"}cmap+="endcmap\nCMapName currentdict /CMap defineresource pop\nend end";
 const bytes=Uint8Array.from(atob(f.font),x=>x.charCodeAt(0));set(fontFile,stream(bytes,"/Length1 "+bytes.length));set(unicode,stream(enc(cmap)));
 set(desc,"<< /Type /FontDescriptor /FontName "+name+" /Flags 32 /FontBBox ["+f.meta.bbox.join(" ")+"] /ItalicAngle 0 /Ascent "+f.meta.ascent+" /Descent "+f.meta.descent+" /CapHeight 700 /StemV 80 /FontFile2 "+ref(fontFile)+" >>");
 set(cid,"<< /Type /Font /Subtype /CIDFontType2 /BaseFont "+name+" /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor "+ref(desc)+" /CIDToGIDMap /Identity /DW 500 /W ["+sorted.map(([id,[,w]])=>id+" ["+w+"]").join(" ")+"] >>");
 set(font,"<< /Type /Font /Subtype /Type0 /BaseFont "+name+" /Encoding /Identity-H /DescendantFonts ["+ref(cid)+"] /ToUnicode "+ref(unicode)+" >>");
 const pageIds=[];for(let i=0;i<pages.length;i++){const id=reserve(),content=reserve();pageIds.push(id);set(content,stream(enc(pages[i])));set(id,"<< /Type /Page /Parent "+ref(tree)+" /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 "+ref(font)+" >> >> /Contents "+ref(content)+" >>");}
 set(tree,"<< /Type /Pages /Count "+pageIds.length+" /Kids ["+pageIds.map(ref).join(" ")+"] >>");set(cat,"<< /Type /Catalog /Pages "+ref(tree)+" >>");const parts=[enc("%PDF-1.7\n%CRPDF\n")],offsets=[0];let pos=parts[0].length;
 for(let i=1;i<objs.length;i++){offsets.push(pos);const a=join([enc(i+" 0 obj\n"),objs[i],enc("\nendobj\n")]);parts.push(a);pos+=a.length}
 parts.push(enc("xref\n0 "+objs.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objs.length+" /Root "+ref(cat)+" >>\nstartxref\n"+pos+"\n%%EOF\n"));return join(parts);
}
globalThis.crTeacherReportV3={build,create};
if(typeof document==="undefined")return;
const subjectSelect=$("reportSubject"),workspace=$("workspace");
if(!subjectSelect||!workspace||!$("analytics"))return;
const btn=document.createElement("button"),sendBtn=document.createElement("button"),status=document.createElement("p");
btn.id="teacherPdfV3";btn.type="button";btn.className="primary";btn.style.marginTop="12px";
sendBtn.id="teacherPdfChat";sendBtn.type="button";sendBtn.style.marginTop="8px";sendBtn.style.width="100%";
status.className="muted";status.setAttribute("role","status");status.style.margin="7px 0";
subjectSelect.after(btn,sendBtn,status);
const ru=()=>crLocale()==="ru-RU",L=(a,b)=>ru()?b:a;
function title(){btn.textContent=L("Download Teacher Report (PDF)","Скачать отчёт для преподавателя (PDF)");sendBtn.textContent=L("Send PDF to my Telegram chat","Отправить PDF в мой Telegram");}
title();document.addEventListener("cr-language-change",title);
let busyDownload=false,generation=0;
const resetStatus=()=>{generation++;status.textContent="";};
$("logout").addEventListener("click",resetStatus,true);
subjectSelect.addEventListener("change",resetStatus);
async function getAll(path,check){
 const all=[];for(let offset=0;offset<=50000;offset+=500){
  check();
  const part=await request(path+"&limit=500&offset="+offset,{cache:"no-store"});
  check();
  if(!Array.isArray(part))throw Error("Invalid report response");
  all.push(...part);if(part.length<500)return all;
 }
 throw Error("Report too large");
}
async function deliver(mode){
 if(busyDownload)return;
 const seq=++generation,auth=token,id=subjectSelect.value;
 const live=()=>generation===seq&&auth&&token===auth&&!workspace.hidden&&subjectSelect.value===id;
 const check=()=>{if(!live())throw Error(L("Report cancelled or admin sign-in required.","Отчёт отменён или требуется вход администратора."));};
 if(!live()||!id){status.textContent=L("Sign in online and choose a subject.","Войдите онлайн и выберите предмет.");return;}
 busyDownload=true;btn.disabled=sendBtn.disabled=true;status.textContent=L("Preparing saved subject records…","Подготовка сохранённых записей…");
 try{
  // Existing database RLS is owner-only. Empty/denied roster fails closed.
  const path="/rest/v1/",sq=encodeURIComponent(id),baseQ="?semester_no=eq.3&subject_id=eq."+sq;
  const [allStudents,subjects,members,assignments]=await Promise.all([
   getAll(path+"students?select=id,name&order=name,id",check),
   getAll(path+"subjects?select=id,name&id=eq."+sq+"&order=id",check),
   getAll(path+"cr_semester_students?select=student_id,is_active&semester_no=eq.3&order=student_id",check),
   getAll(path+"cr_semester_subjects?select=subject_id&semester_no=eq.3&subject_id=eq."+sq+"&order=subject_id",check)
  ]);
  const roster=allStudents.filter(s=>members.some(m=>m.student_id===s.id&&m.is_active));
  if(!roster.length||subjects.length!==1||assignments.length!==1)throw Error(L("Admin access or subject assignment required.","Требуется доступ администратора и назначение предмета."));
  const [sessions,supplements,requirements]=await Promise.all([
   getAll(path+"sessions"+baseQ+"&select=id,class_date,session_number&order=class_date,session_number,id",check),
   getAll(path+"cr_presentation_supplements"+baseQ+"&select=student_id,presented_undated,approved_later&order=student_id",check),
   getAll(path+"cr_presentation_requirements"+baseQ+"&select=required_count&order=subject_id",check)
  ]);
  const attendance=[],presentations=[];
  for(let i=0;i<sessions.length;i+=40){
   const ids=sessions.slice(i,i+40).map(s=>s.id).join(",");
   const [a,p]=await Promise.all([
    getAll(path+"attendance?select=session_id,student_id,status&session_id=in.("+ids+")&order=id",check),
    getAll(path+"presentations?select=id,session_id,student_id&session_id=in.("+ids+")&order=id",check)
   ]);
   attendance.push(...a);presentations.push(...p);
  }
  check();
  const report=build({subject:subjects[0],roster,sessions,attendance,presentations,supplements,requirements,asOf:moscowDay()});
  const bytes=create(report,ru()?"ru":"en");check();
  // A native Telegram file request needs HTTPS, not a Blob URL.
  const slug=report.subject.replace(/[^A-Za-z0-9 _.-]+/g,"-").replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g,"").slice(0,145)||id;
  const filename="CR-251-623-Teacher-"+slug+".pdf";
  const api=window.Telegram?.WebApp;
  const telegram=!!api?.initData||new URLSearchParams(location.search).get("auth")==="telegram"||new URLSearchParams(location.hash.slice(1)).has("tgWebAppVersion");
  const native=telegram&&typeof api?.downloadFile==="function"&&api.isVersionAtLeast?.("8.0");
  if(mode==="chat"||native){
   status.textContent=mode==="chat"?L("Sending PDF to your private Telegram chat…","Отправка PDF в личный чат…"):L("Preparing secure download…","Подготовка защищённой загрузки…");
   const endpoint=new URL(base+"/functions/v1/cr-admin-pdf-send");
   endpoint.searchParams.set("filename",filename);
   if(mode!=="chat")endpoint.searchParams.set("mode","download");
   const response=await fetch(endpoint.href,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+auth,"Content-Type":"application/pdf"},body:bytes,cache:"no-store",signal:AbortSignal.timeout(25000)});
   const result=await response.json();check();
   if(!response.ok)throw Error(L("PDF delivery failed. Please try again.","Не удалось передать PDF. Повторите попытку."));
   if(mode==="chat"){
    if(result.sent!==true)throw Error(L("Telegram delivery was not confirmed.","Telegram не подтвердил отправку."));
    status.textContent=L("Sent as a PDF document to your private bot chat. Open Telegram to forward it or Save to Files.","PDF отправлен в личный чат с ботом. Откройте Telegram для пересылки или сохранения.");
   }else{
    const url=new URL(result.url);
    if(url.origin!==new URL(base).origin||url.pathname!=="/functions/v1/cr-admin-pdf-send"||!/^[a-f0-9]{64}$/.test(url.searchParams.get("download")||"")||url.searchParams.get("filename")!==filename)throw Error(L("Invalid download link.","Недействительная ссылка."));
    status.textContent=L("Confirm the Telegram download prompt. You can also send the PDF to your chat.","Подтвердите загрузку в Telegram или отправьте PDF в свой чат.");
    let answered=false;
    const timer=setTimeout(()=>{if(!answered&&live())status.textContent=L("No download confirmation. Use Send PDF to my Telegram chat.","Нет подтверждения загрузки. Отправьте PDF в личный чат.");},35000);
    try{api.downloadFile({url:url.href,file_name:filename},accepted=>{answered=true;clearTimeout(timer);if(live())status.textContent=accepted?L("Telegram accepted the download. Check Files or Telegram downloads.","Telegram подтвердил загрузку. Проверьте файлы или загрузки."):L("Download was not accepted. Use Send PDF to my Telegram chat.","Загрузка не подтверждена. Отправьте PDF в свой чат.");});}
    catch(e){clearTimeout(timer);throw e;}
   }
  }else if(telegram){
   status.textContent=L("This Telegram version cannot download directly. Tap Send PDF to my Telegram chat below to receive the actual file.","Эта версия Telegram не поддерживает прямую загрузку. Отправьте PDF в личный чат кнопкой ниже.");
  }else{
   const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"})),a=document.createElement("a");
   a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   status.textContent=L("Download requested. If your browser opens a preview, use Send PDF to my Telegram chat.","Загрузка запрошена. Если открылся просмотр, отправьте PDF в личный чат.");
  }
 }catch(e){if(live())status.textContent=L("PDF delivery failed: ","Не удалось передать PDF: ")+e.message+ (mode==="chat"?"":L(" Try Send PDF to my Telegram chat."," Отправьте PDF в личный чат."));}
 finally{busyDownload=false;btn.disabled=sendBtn.disabled=false;}
}
btn.onclick=()=>deliver("download");sendBtn.onclick=()=>deliver("chat");
})();
