/* Admin: the student report, with charts and the lessons of each student. */
"use strict";
const RC=["#2fb8a0","#3b82f6","#8b5cf6","#f59e0b","#ef4444","#ec4899","#10b981"], KS=[["new","Never signed in","#b42318"],["none","Not started","#b45309"],["stalled","Stopped","#f59e0b"],["active","In progress","#0d9488"],["exam","Exam left","#c2570c"],["done","Completed","#7c3aed"]];
let repCourse="";
const doneOf=(s,id)=>((prog[s.email]||{})[id]||{}).done||[];
function report(){
  const ids=Object.keys(courses).filter(i=>students.some(s=>s.active===true&&idsOf(s).includes(i))), box=$("#rep"); if(!box) return;
  if(!ids.length){ box.innerHTML=""; return; }
  const id=fCourse&&ids.includes(fCourse)?fCourse:ids.includes(repCourse)?repCourse:ids.includes(PRESALES)?PRESALES:ids[0]; repCourse=id;
  const c=courses[id], S=students.filter(s=>s.active===true&&idsOf(s).includes(id)), X=S.map(s=>state(s,id)), T=S.length||1, cnt=k=>X.filter(x=>x.k===k).length, avg=Math.round(X.reduce((a,x)=>a+x.pct,0)/T), msgs=feedback.filter(f=>(f.courseId||PRESALES)===id).length; let at=0;
  const stops=KS.map(k=>{const f=at;at+=cnt(k[0])/T*100;return `${k[2]} ${f}% ${at}%`}).join(","), tile=(k,i,b,l)=>`<div class="tile ${k}"><span class="ic">${i}</span><b>${esc(b)}</b><small>${esc(l)}</small></div>`;
  box.innerHTML=`<div class="card acc c-purple"><h2>📊 Student report</h2><label for="repC">Course</label><select id="repC" style="max-width:480px">${ids.map(i=>`<option value="${esc(i)}" ${i===id?"selected":""}>${esc(title(i))}</option>`).join("")}</select>
  <div class="tiles" style="margin-top:14px">${tile("t1","👥",String(S.length),"Students")}${tile("t2","📈",avg+"%","Average progress")}${tile("t3","⏸️",String(cnt("stalled")),"Stopped for 5 days or more")}${tile("t4","🏆",String(X.filter(x=>x.t&&x.n>=x.t).length),"Completed all lessons")}${tile("t1","💬",String(msgs),"Reviews and questions")}</div>
  <div class="charts"><div><h3>Where students are</h3><div class="donut" style="background:radial-gradient(closest-side,#fff 62%,transparent 64%),conic-gradient(${stops})"><b>${S.length}</b></div><div class="legend">${KS.map(k=>`<div><i style="background:${k[2]}"></i>${k[1]} <b>${cnt(k[0])}</b></div>`).join("")}</div></div>
  <div><h3>Average completion by module</h3>${(c.modules||[]).map((m,i)=>{const n=(m.lessons||[]).length,a=n?Math.round(S.reduce((z,s)=>z+m.lessons.filter(l=>doneOf(s,id).includes(lessonId(l))).length/n,0)/T*100):0;return `<div class="mrow"><div class="mlab"><span><i style="background:${RC[i%7]}"></i>${esc(m.title)}</span><b>${a}%</b></div><div class="pbar"><i style="width:${a}%;background:${RC[i%7]}"></i></div></div>`}).join("")}</div></div></div>`;
}
/* Inside one student: a bar for each module, the facts, each lesson, reviews and questions. */
function courseDetail(s,id){
  const c=courses[id], x=state(s,id), d=doneOf(s,id), p=(prog[s.email]||{})[id]||{}, q=Object.values(x.quiz||{}).map(Number).filter(v=>!isNaN(v)), L=lessonsOf(c), last=L.findIndex(l=>lessonId(l)===p.last), cert=certs.find(z=>z.email===s.email&&z.courseId===id), M=feedback.filter(f=>f.email===s.email&&(f.courseId||PRESALES)===id); let k=0;
  const fact=(a,b)=>`<div><small>${a}</small><b>${esc(b)}</b></div>`, day=v=>v&&v.toDate?v.toDate().toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"–";
  return `<div class="mini">${(c.modules||[]).map((m,i)=>{const n=(m.lessons||[]).length,a=(m.lessons||[]).filter(l=>d.includes(lessonId(l))).length;return `<span title="${esc(m.title)}: ${a} of ${n}"><i style="height:${pct(a,n)}%;background:${RC[i%7]}"></i></span>`}).join("")}</div>
  <div class="facts">${fact("Lessons",x.n+" / "+x.t)}${fact("Joined",day(s.addedAt))}${fact("Final exam",x.ex?(x.ex.passed?"Passed ":"Not passed ")+(x.ex.pct|0)+"%":"–")}${fact("Module quizzes",q.length?Math.round(q.reduce((a,b)=>a+b,0)/q.length)+"% ("+q.length+")":"–")}${fact("Certificate",cert?cert.id+(cert.issued?"":" (to check)"):"Not yet")}</div>
  <p class="muted" style="margin:6px 0">${last>=0?"Last opened: "+(last+1)+". "+esc(L[last].title):"No lesson opened yet"}</p>
  <details><summary style="font-size:.88rem">Lessons, reviews and questions</summary>${(c.modules||[]).map(m=>`<p><b>${esc(m.title)}</b><br>${(m.lessons||[]).map(l=>{k++;return `<span class="chipl ${d.includes(lessonId(l))?"ok":""}" title="${esc(l.title)}">${k}</span>`}).join("")}</p>`).join("")}${M.map(m=>`<div class="qitem ${m.type==="review"?"rev":"ask"}">${m.type==="review"?"★".repeat(m.rating|0):"Lesson "+(m.lesson|0)}: ${esc(m.text)}</div>`).join("")||'<p class="muted">No reviews or questions yet.</p>'}</details>`;
}
document.addEventListener("change",e=>{ if(e.target.id==="repC"){ repCourse=e.target.value; if(fCourse){ fCourse=""; $("#fC").value=""; } studentRows(); } });
