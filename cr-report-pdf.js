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
 // A4 overview, using top-left coordinates in points.
 const navy="0.07 0.14 0.23",ink="0.10 0.19 0.29",muted="0.29 0.36 0.44",teal="0.02 0.52 0.47",green="0.15 0.63 0.45",red="0.85 0.25 0.31",pale="0.94 0.96 0.98",edge="0.84 0.88 0.91",white="1 1 1",bg="0.974 0.981 0.99";
 function box(x,t,w,h,c,r=0,border=false){
 if(w<=0||h<=0)return;const b=H-t-h,a=x+w,z=H-t;r=Math.min(w/2,h/2,r);const k=r*.552285;
 lines.push("q "+c+" rg "+edge+" RG 0.6 w "+(r?
 [x+r,b,"m",a-r,b,"l",a-r+k,b,a,b+r-k,a,b+r,"c",a,z-r,"l",a,z-r+k,a-r+k,z,a-r,z,"c",x+r,z,"l",x+r-k,z,x,z-r+k,x,z-r,"c",x,b+r,"l",x,b+r-k,x+r-k,b,x+r,b,"c h"].join(" "):[x,b,w,h,"re"].join(" "))+(border?" B":" f")+" Q");
 }
 function label(value,x,t,size=9,col=ink,bold=false,max=550,align=0){
 const s=String(value??"");size=Math.min(size,max*1000/(width(s,1000)||1));x-=align*width(s,size);
 lines.push("q "+col+" rg "+col+" RG BT /F1 "+size.toFixed(3)+" Tf "+(bold?(size*.032).toFixed(3)+" w 2 Tr ":"0 Tr ")+"1 0 0 1 "+x.toFixed(2)+" "+(H-t).toFixed(2)+" Tm <"+textHex(s)+"> Tj ET Q");
 }
 function arc(cx,cy,r,p,col,thick){
 if(!p)return;const pts=[];for(let i=0;i<=72;i++){const angle=(i*p/72-.25)*Math.PI*2;pts.push((cx+r*Math.cos(angle)).toFixed(2),(H-cy-r*Math.sin(angle)).toFixed(2),i?"l":"m")}
 lines.push("q "+col+" RG "+thick+" w 1 J "+pts.join(" ")+" S Q");
 }
 const courses=report.courseReports||[],att=report.attendance,pr=report.presentation;
 const fraction=(a,b)=>b?(a/b*100).toFixed(1)+"%":"—";
 const review=courses.reduce((a,b)=>a+(b.awaiting||0),0),done=pr.completedTowardKnown??pr.given;
 const shortName=s=>({"Business Communication and Negotiation Practices":T("Business Communication","Деловое общение"),"International Financial Reporting Standards":T("IFRS","МСФО"),"Entrepreneurial Activity":T("Entrepreneurial Activity","Предпринимательство"),"Law Studies":T("Law Studies","Правоведение"),"Industry Economy":T("Industry Economy","Экономика отрасли")}[s]||s);
 const latest=courses.flatMap(c=>c.classes.map(d=>({...d,course:c.name}))).filter(d=>d.attendance||d.topics.length).sort((a,b)=>b.date.localeCompare(a.date)||b.number-a.number);
 function overview(list,offset){
 lines=[];box(0,0,W,H,bg);box(0,0,W,5,navy);
 box(21,24,28,28,navy,6);arc(35,38,7,.82,"0.58 0.92 0.83",3.3);
 label("MOSCOW POLY",57,36,12,navy,true);label(T("GROUP 251-623","ГРУППА 251-623"),57,48,8,muted);
 label(T("ACADEMIC COMMAND CENTER","АКАДЕМИЧЕСКИЙ ЦЕНТР"),574,36,9,muted,true,230,1);
 label(T("CR records summary","Сводка старосты"),574,48,8,muted,false,240,1);
 label(T("PERSONAL ACADEMIC REPORT","ЛИЧНЫЙ АКАДЕМИЧЕСКИЙ ОТЧЁТ"),21,86,21,navy,true);
 label(report.student.name,22,108,11,ink,true,260);
 label(T("Semester ","Семестр ")+report.semester+"   |   "+T("As of ","На ")+report.asOf+T(" (Moscow)"," (Москва)"),573,108,9,muted,false,276,1);
 box(21,123,553,.8,edge);
 const cards=[
 [T("ATTENDANCE","ПОСЕЩАЕМОСТЬ"),fraction(att.attended,att.eligible),att.attended+" / "+att.eligible+T(" classes"," занятий"),T("Late included","С опозданиями"),teal],
 [T("PRESENTATIONS","ПРЕЗЕНТАЦИИ"),done+" / "+(pr.knownSubjects?pr.required:"—"),fraction(done,pr.required)+T(" completed"," выполнено"),T("Known requirements","Заданные требования"),navy],
 [T("AWAITING REVIEW","НА ПРОВЕРКЕ"),review,T("Submitted later","Сдано позже"),review?T("Under review","На проверке"):T("None pending","Проверено"),"0.68 0.33 0.02"],
 [T("ABSENCES","ПРОПУСКИ"),att.absent+" / "+att.eligible,fraction(att.absent,att.eligible)+T(" missed"," пропущено"),T("Absent only","Неявки"),red]];
 cards.forEach(([title,value,sub,tag,color],i)=>{
 const x=21+i*140;box(x,139,133,103,white,6,true);label(title,x+11,159,9,ink,true,112);
 label(value,x+11,185,19,color,true,i?111:73);label(sub,x+11,202,9,muted,false,112);
 box(x+10,212,Math.min(112,width(tag,8)+15),18,i===2?"1 0.94 0.82":pale,8);label(tag,x+17,224,8,i===2?color:ink,true,98);
 if(!i){arc(x+104,180,15,1,edge,4.6);if(att.eligible)arc(x+104,180,15,att.attended/att.eligible,teal,4.6)}
 });
 box(21,257,553,251,white,6,true);
 label(T("SUBJECT PERFORMANCE & ATTENDANCE","УСПЕВАЕМОСТЬ И ПОСЕЩАЕМОСТЬ"),33,280,10.5,navy,true);
 label(T("Recorded classes only","Только учтённые занятия"),562,280,8,muted,false,168,1);
 box(31,293,533,25,pale,3);
 const cols=[38,210,294,391,466,534];
 [T("Subject","Предмет"),T("Attendance","Процент"),T("Progress","Прогресс"),T("Attended / Absent","Был / Пропуск"),T("Credited*","Зачтено*"),T("In review","Проверка")].forEach((v,i)=>label(v,cols[i],309,8,ink,true,[139,55,80,74,63,54][i],i?.5:0));
 list.forEach((c,i)=>{
 const mid=336+i*34;if(i)box(31,mid-17,533,.55,edge);
 const name=split(c.name,8.6,142);if(name.length>2)name.splice(1,name.length-1,name.slice(1).join(" "));
 name.forEach((s,j)=>label(s,38,mid+3+(j-(name.length-1)/2)*10,8.6,ink,false,142));
 const pc=c.eligible?c.attended/c.eligible:0;
 label(fraction(c.attended,c.eligible),210,mid+3,9.5,navy,true,54,.5);
 box(252,mid-3,84,6,edge,3);box(252,mid-3,84*pc,6,teal,3);
 [c.attended+" / "+c.absent,c.given+" / "+stat(c.required),c.awaiting||0].forEach((v,j)=>label(v,cols[j+3],mid+3,9.2,ink,false,58,.5));
 });
 label(T("* Credited / required. A dash means no target is set.","* Зачтено / требуется. Прочерк означает, что норма не задана."),35,499,7.8,muted,false,513);
 box(21,522,269,217,white,6,true);box(302,522,272,217,white,6,true);
 label(T("ATTENDANCE BY SUBJECT","ПОСЕЩАЕМОСТЬ ПО ПРЕДМЕТАМ"),33,544,10,navy,true,243);
 label(T("RECENT CLASS RECORDS","ПОСЛЕДНИЕ ЗАНЯТИЯ"),314,544,10,navy,true,245);
 list.forEach((c,i)=>{const t=560+i*28;
 label(shortName(c.name),33,t+11,8.2,ink,false,104);const bar=c.eligible?130*c.attended/c.eligible:0;
 box(145,t,130,15,c.eligible?red:edge);box(145,t,bar,15,green);
 });
 box(34,714,7,7,green,2);label(T("Attended","Был"),45,721,8,muted);box(117,714,7,7,red,2);label(T("Absent","Пропуск"),128,721,8,muted);box(193,714,7,7,edge,2);label(T("No data","Нет данных"),204,721,8,muted);
 latest.slice(0,5).forEach((d,i)=>{const t=554+35*i;box(313,t,250,31,pale,3);label(d.date+"   ·   "+T("Class ","Занятие ")+d.number,320,t+12,8.1,ink,true,149);
 label(S(d.attendance||"Not recorded"),556,t+12,8.1,d.attendance==="Absent"?red:teal,true,86,1);
 label(shortName(d.course)+(d.topics.length?"   ·   "+T("Presentations ","Презентации ")+d.topics.length:""),320,t+24,8.3,muted,false,230)});
 if(!latest.length)label(T("No recorded classes","Нет записанных занятий"),317,574,9,muted);
 label(T("Excused, medical leave and unmarked classes are excluded from attendance.","Пропуски по уважительной причине, больничные и занятия без отметок не учитываются."),22,759,8.3,muted,false,548);
 label(T("Class representative records · Not an official transcript","Данные старосты · Неофициальная сводка"),22,776,8.3,muted,false,545);
 box(21,791,553,.7,edge);pages.push(lines.join("\n"));lines=[];
 }
 for(let i=0;i<Math.max(1,courses.length);i+=5)overview(courses.slice(i,i+5),i);
  function historyPage(){
 lines=[];box(0,0,W,H,bg);box(0,0,W,5,navy);
 label("MOSCOW POLY   /   251-623",23,31,9,teal,true);label(report.student.name+"   ·   "+report.asOf,572,31,9,ink,true,324,1);
 label(T("CLASS HISTORY","ИСТОРИЯ ЗАНЯТИЙ"),23,60,17,navy,true);
 box(21,74,553,22,navy,3);[T("Date","Дата"),T("Class","Занятие"),T("Attendance","Посещаемость"),T("Presentations","Презентации")].forEach((v,i)=>label(v,[32,128,196,363][i],89,9,white,true));return 100;
 }
 let top=historyPage();
 function finishLog(){box(21,791,553,.7,edge);pages.push(lines.join("\n"));lines=[]}
 for(const c of courses){
 function head(){
 box(21,top,553,20,"0.88 0.94 0.94",3);
 label(c.name,32,top+13,9.3,navy,true,330);
 label(c.attended+" / "+c.eligible+"   ·   "+fraction(c.attended,c.eligible),563,top+13,9,teal,true,170,1);top+=20;
 }
 if(top+48>785){finishLog();top=historyPage()}head();
 if(!c.classes.length){label(T("No recorded classes","Нет записанных занятий"),32,top+11,9,muted);top+=16}
 for(const d of c.classes){
 const topic=d.topics.length?d.topics.length+"   "+d.topics.filter(Boolean).join(" / "):"—";
 const parts=split(topic,8.5,196);
 for(let i=0;i<parts.length;i++){
 if(top+16>785){finishLog();top=historyPage();head()}
 box(21,top,553,16,white);
 if(!i){label(d.date,32,top+11,9);label(d.number,133,top+11,9);
 const col=d.attendance==="Absent"?red:d.attendance==="Present"?teal:muted;
 box(196,top+6,5,5,col,2);label(S(d.attendance||"Not recorded"),207,top+11,8.7,col,true,146)}
 label(parts[i],363,top+11,8.5,ink,false,197);top+=16;box(25,top-.4,544,.4,edge);
 }
 }
 top+=6;
 }
 finishLog();
 if(report.combined?.length||report.tasks?.length||report.corrections?.length){page();block(report.student.name+"   ·   "+report.asOf,14);}


 if(report.combined?.length){section("Combined presentation requirement","Общее требование к презентациям");for(const c of report.combined)block(c.teacher+" · "+c.confirmed_count+"/"+c.required_count);block(T("Combined totals are separate; do not add them a second time.","Общий итог учитывается отдельно; не суммируется повторно."),10);}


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
