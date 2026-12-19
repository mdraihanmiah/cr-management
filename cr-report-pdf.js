/* TrueType subset PDF generator; no network, print dialog or remote library. */
(()=>{
"use strict";
const E=new TextEncoder(),enc=s=>E.encode(s),hex=n=>n.toString(16).padStart(4,"0").toUpperCase();
function join(parts){const out=new Uint8Array(parts.reduce((n,a)=>n+a.length,0));let at=0;for(const a of parts){out.set(a,at);at+=a.length}return out}
function create(report,language="en"){
 const f=globalThis.crReportFont;if(!f||!report?.student?.name)throw Error("PDF report unavailable");
 const ru=language==="ru",T=(a,b)=>ru?b:a;
 const glyph=c=>f.glyphs[c.codePointAt(0)]||f.glyphs[63],width=(s,size)=>Array.from(s).reduce((n,c)=>n+glyph(c)[1],0)*size/1000;
 const textHex=s=>Array.from(s).map(c=>hex(glyph(c)[0])).join("");
 const W=595.28,H=841.89,M=42,usable=W-2*M;let pages=[],lines=[],y=H-82;
 function text(s,size=11,x=M,color="0.11 0.19 0.23"){lines.push("BT /F1 "+size+" Tf "+color+" rg 1 0 0 1 "+x.toFixed(2)+" "+y.toFixed(2)+" Tm <"+textHex(String(s))+"> Tj ET");}
 function page(){if(lines.length)pages.push(lines.join("\n"));lines=[];y=H-39;text("MOSCOW POLY  |  GROUP 251-623",10,M,"0.10 0.40 0.35");y-=13;lines.push("0.12 0.51 0.42 RG 0.8 w "+M+" "+y+" m "+(W-M)+" "+y+" l S");y-=29;}
 function split(value,size,max){const out=[];for(const para of String(value??"").split(/\r?\n/)){let line="";for(const word of para.split(/\s+/)){const trial=line?line+" "+word:word;if(width(trial,size)<=max){line=trial;continue;}if(line)out.push(line);line="";for(const ch of word){if(line&&width(line+ch,size)>max){out.push(line);line=""}line+=ch}}out.push(line)}return out}
 function block(value,size=11,{indent=0,color="0.11 0.19 0.23",gap=4}={}){for(const l of split(value,size,usable-indent)){if(y<60)page();text(l,size,M+indent,color);y-=size+4}y-=gap}
 function section(a,b){if(y<130)page();y-=6;block(T(a,b),15,{color:"0.09 0.38 0.32",gap:6});}
 const stat=x=>String(x??"—"),pct=x=>x==null?"—":x+"%",status={Present:"Присутствовал",Absent:"Отсутствовал",Late:"Опоздал",Excused:"Уважительная причина","Medical Leave":"Больничный","Not recorded":"Не отмечено",Pending:"Ожидает",Overdue:"Просрочено","Awaiting approval":"На проверке",Rejected:"Отклонено",Completed:"Выполнено"};
 const S=x=>ru?(status[x]||x):x;
 page();block(T("Personal Academic Report","Личный академический отчёт"),23,{gap:8});block(report.student.name,17);block(T("Semester 3 · As of ","Семестр 3 · На дату ")+report.asOf+" (Moscow)",11);
 block(T("CR records only — not an official university transcript. Missing marks are not absences.","Записи старосты — не официальный документ университета. Отсутствие отметки не считается пропуском."),10,{gap:8});
 if(report.attendance)block(T("Overall attendance: ","Общая посещаемость: ")+pct(report.attendance.percent)+"   ("+report.attendance.attended+"/"+report.attendance.eligible+")",15,{color:"0.09 0.38 0.32"});
 section("Subject performance","Успеваемость по предметам");
 for(const c of report.courseReports||[]){if(y<120)page();block(c.name,13,{color:"0.09 0.38 0.32"});block(T("Attendance: ","Посещаемость: ")+c.attended+"/"+c.eligible+" ("+pct(c.percent)+")  ·  "+T("Presentations: ","Презентации: ")+c.given+"/"+stat(c.required),11);block(T("Present ","Присутствие ")+c.present+" · "+T("Late ","Опоздание ")+c.late+" · "+T("Absent ","Пропуск ")+c.absent+" · "+T("Excused ","Уваж. ")+c.excused+" · "+T("Medical ","Больничный ")+c.medical+" · "+T("Unmarked ","Без отметки ")+c.unrecorded,10);block(T("Dated ","С датой ")+c.dated+" · "+T("Undated ","Без даты ")+c.undated+" · "+T("Approved later ","Одобрено позже ")+c.approved+" · "+T("Awaiting review ","На проверке ")+c.awaiting,10,{gap:7});}
 if(report.combined?.length){section("Combined presentation requirement","Общее требование к презентациям");for(const c of report.combined)block(c.teacher+" · "+c.confirmed_count+"/"+c.required_count);block(T("Combined totals are separate; do not add them a second time.","Общий итог учитывается отдельно; не суммируется повторно."),10);}
 section("Attendance and presentation history","История посещаемости и презентаций");
 for(const c of report.courseReports||[]){if(y<100)page();block(c.name,13,{color:"0.09 0.38 0.32"});if(!c.classes?.length)block(T("No recorded classes","Нет записанных занятий"),10);for(const d of c.classes||[]){block(d.date+" · "+T("Class ","Занятие ")+d.number+" · "+S(d.attendance||"Not recorded")+" · "+T("Presentations: ","Презентации: ")+d.topics.length+(d.topics.length?" · "+d.topics.join("; "):""),10,{indent:5,gap:2});}y-=7;}
 if(report.tasks?.length){section("Academic tasks","Учебные задания");for(const t of report.tasks)block(t.subject+" · "+t.name+" · "+S(t.state)+(t.dueOn?" · "+t.dueOn:""),10)}
 if(report.corrections?.length){section("Attendance corrections","Исправления посещаемости");for(const c of report.corrections)block([c.subject,c.date,S(c.old||""),S(c.requested||""),S(c.decision||""),c.reason,c.note].filter(Boolean).join(" · "),10);}
 if(lines.length)pages.push(lines.join("\n"));
 // Embedded Unicode font, exact byte offsets, and ToUnicode map for selectable text.
 const objs=[null],reserve=()=>{objs.push(null);return objs.length-1},set=(id,s)=>{objs[id]=typeof s==="string"?enc(s):s},ref=id=>id+" 0 R",stream=(bytes,extra="")=>join([enc("<< /Length "+bytes.length+" "+extra+" >>\nstream\n"),bytes,enc("\nendstream")]);
 const cat=reserve(),tree=reserve(),font=reserve(),cid=reserve(),desc=reserve(),fontFile=reserve(),unicode=reserve(),name="/"+f.meta.name;
 const glyphmap=new Map();for(const [ch,[id,w]] of Object.entries(f.glyphs))if(!glyphmap.has(id))glyphmap.set(id,[Number(ch),w]);
 const sorted=[...glyphmap.entries()].sort((a,b)=>a[0]-b[0]);let cmap="/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /CRUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n";
 for(let i=0;i<sorted.length;i+=90){const group=sorted.slice(i,i+90);cmap+=group.length+" beginbfchar\n"+group.map(([id,[ch]])=>"<"+hex(id)+"> <"+hex(ch)+">").join("\n")+"\nendbfchar\n"}cmap+="endcmap\nCMapName currentdict /CMap defineresource pop\nend end";
 const bytes=Uint8Array.from(atob(f.font),x=>x.charCodeAt(0));set(fontFile,stream(bytes,"/Length1 "+bytes.length));set(unicode,stream(enc(cmap)));
 set(desc,"<< /Type /FontDescriptor /FontName "+name+" /Flags 32 /FontBBox ["+f.meta.bbox.join(" ")+"] /ItalicAngle 0 /Ascent "+f.meta.ascent+" /Descent "+f.meta.descent+" /CapHeight 700 /StemV 80 /FontFile2 "+ref(fontFile)+" >>");
 set(cid,"<< /Type /Font /Subtype /CIDFontType2 /BaseFont "+name+" /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor "+ref(desc)+" /CIDToGIDMap /Identity /DW 500 /W ["+sorted.map(([id,[,w]])=>id+" ["+w+"]").join(" ")+"] >>");
 set(font,"<< /Type /Font /Subtype /Type0 /BaseFont "+name+" /Encoding /Identity-H /DescendantFonts ["+ref(cid)+"] /ToUnicode "+ref(unicode)+" >>");
 const pageIds=[];for(let i=0;i<pages.length;i++){const id=reserve(),content=reserve();pageIds.push(id);const footer="\nBT /F1 9 Tf 0.35 0.43 0.46 rg 1 0 0 1 42 30 Tm <"+textHex(T("Academic Command Center · Page ","Academic Command Center · Страница ")+(i+1)+"/"+pages.length)+"> Tj ET";set(content,stream(enc(pages[i]+footer)));set(id,"<< /Type /Page /Parent "+ref(tree)+" /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 "+ref(font)+" >> >> /Contents "+ref(content)+" >>");}
 set(tree,"<< /Type /Pages /Count "+pageIds.length+" /Kids ["+pageIds.map(ref).join(" ")+"] >>");set(cat,"<< /Type /Catalog /Pages "+ref(tree)+" >>");const parts=[enc("%PDF-1.7\n%CRPDF\n")],offsets=[0];let pos=parts[0].length;
 for(let i=1;i<objs.length;i++){offsets.push(pos);const a=join([enc(i+" 0 obj\n"),objs[i],enc("\nendobj\n")]);parts.push(a);pos+=a.length}
 parts.push(enc("xref\n0 "+objs.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(x=>String(x).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objs.length+" /Root "+ref(cat)+" >>\nstartxref\n"+pos+"\n%%EOF\n"));return join(parts);
}
async function save(report,lang="en"){const bytes=create(report,lang),file=new File([bytes],"semester-3-personal-report.pdf",{type:"application/pdf"});if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:"Personal Academic Report"});return}const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
globalThis.crReportPDF={create,save};
})();
