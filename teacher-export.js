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