/* Central admin: the requests of trainers to add a student. Only the admin opens a course. */
"use strict";
let requests=[], reqRules=true, sayNo=null;
const REQMAIL=/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,100}\.[a-z]{2,20}$/;
/* A request is written by another person: keep only plain text of a normal length. */
const cleanReq=(id,x)=>({id,owner:str(x.owner,128),courseId:str(x.courseId,80),courseTitle:str(x.courseTitle,120),email:str(x.email,150).toLowerCase(),name:str(x.name,100),phone:cleanPhone(str(x.phone,20)),note:str(x.note,300),status:str(x.status,4),why:str(x.why,500),at:x.at&&x.at.toMillis?x.at.toMillis():0});
const waitR=()=>requests.filter(r=>r.status==="wait");
const loadTrainers=load;
load=async function(){
  await loadTrainers();
  try{ requests=(await rows(db.collection("lmsRequests"))).map(d=>cleanReq(d.id,d.data())).sort((a,b)=>b.at-a.at); reqRules=true; }catch(e){ requests=[]; reqRules=false; }
  badge();
};
const oldBadge=badge;
badge=function(){ oldBadge(); const n=waitT().length+waitC().length+waitR().length, b=$("#trN"); b.hidden=!n; b.textContent=n; };
const moreBackup=window.backupMore; window.backupMore=()=>({...moreBackup(),requests});
const reqProblem=r=>!courses[r.courseId]||courses[r.courseId].owner!==r.owner?"This course is not live, or it is not a course of this trainer.":!REQMAIL.test(r.email)?"The email is not correct.":!trainers[r.owner]||trainers[r.owner].state!=="ok"?"This trainer is not active.":"";
function requestRow(r){
  const old=students.find(s=>s.email===r.email), p=reqProblem(r), has=old&&idsOf(old).includes(r.courseId);
  return `<div class="srow" data-rq="${esc(r.id)}" style="border-left-color:#f59e0b"><div class="row"><div style="flex:1;min-width:220px"><b>${esc(r.name)}</b><br><small class="muted" style="overflow-wrap:anywhere">${esc(r.email)}<br>${esc(title(r.courseId))} · by ${esc(nameOf(r.owner))}</small>${r.note?`<p style="margin:6px 0 0">${esc(r.note)}</p>`:""}${old&&old.active!==true?'<p class="err" style="margin:6px 0 0">This student is turned off now.</p>':has?'<p class="err" style="margin:6px 0 0">This student has the course already.</p>':""}</div>${r.phone?`<a class="btn sm ghost" target="_blank" rel="noopener" href="${esc(waLink("Hello "+r.name+", this is about your course "+title(r.courseId)+".",r.phone))}">WhatsApp</a>`:""}</div>
  ${p?`<p class="err">${esc(p)}</p>`:""}<div class="row" style="margin-top:10px"><input type="number" min="0" inputmode="numeric" data-rqamt placeholder="Amount received (₹)" aria-label="Amount received from ${esc(r.name)}" style="max-width:220px"><button class="btn sm" data-rqok="${esc(r.id)}" ${p?"disabled":""}>Approve and assign</button><button class="btn sm ghost" data-rqno="${esc(r.id)}">Not now</button></div>
  ${sayNo===r.id?`<label for="rqW">Reason for the trainer (optional)</label><textarea id="rqW" rows="2" maxlength="500"></textarea><button class="btn sm" data-rqnosend="${esc(r.id)}">Send the answer</button>`:""}</div>`;
}
function requestBox(){
  if(!reqRules) return '<div class="card acc c-amber"><h2>🙋 Student requests</h2><p>Publish the newest Firebase rules (v8). After that, trainers can send you student requests.</p></div>';
  const w=waitR().sort((a,b)=>a.at-b.at), done=requests.filter(r=>r.status!=="wait").slice(0,10);
  return `<div class="card acc c-amber"><h2>🙋 Student requests</h2><p class="muted">Check the payment first. "Approve and assign" opens the course for this Gmail. The amount goes to Sales with the share of the trainer.</p>${w.map(requestRow).join("")||"<p>No request is waiting.</p>"}${done.length?`<details><summary>Last ${done.length} answered</summary>${done.map(r=>`<div class="srow" style="border-left-color:${r.status==="ok"?"#0d9488":"#b42318"}"><div class="row"><div style="flex:1;min-width:200px"><b>${esc(r.name)}</b><br><small class="muted">${esc(r.courseTitle)} · by ${esc(nameOf(r.owner))}</small></div><span class="status" style="background:${r.status==="ok"?"#065f46":"#b42318"}">${r.status==="ok"?"Assigned":"Not accepted"}</span>${r.status==="ok"&&r.phone?`<a class="btn sm" target="_blank" rel="noopener" href="${esc(waLink("Hi "+r.name.split(" ")[0]+", your course \""+title(r.courseId)+"\" is ready. Sign in with this Gmail: "+r.email+". Start here: "+courseLink(r.courseId),r.phone))}">Tell the student</a>`:""}</div></div>`).join("")}</details>`:""}</div>`;
}
const trainersBase=trainersPage;
trainersPage=function(){ trainersBase(); if(newRules) app.insertAdjacentHTML("afterbegin",requestBox()); };
SCREENS.trainers=trainersPage;
const todayBase=SCREENS.today;
SCREENS.today=function(){ todayBase(); const n=waitR().length; if(n) app.insertAdjacentHTML("afterbegin",`<div class="hint"><b>🙋 ${n} ${n===1?"student request":"student requests"} from trainers</b> <button class="btn sm" data-v="trainers">Open the requests</button></div>`); };
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b) return; const d=b.dataset;
  try{
    if(d.rqno){ sayNo=sayNo===d.rqno?null:d.rqno; return trainersPage(); }
    if(d.rqnosend){ const why=$("#rqW").value.trim(), ref=db.collection("lmsRequests").doc(d.rqnosend); b.disabled=true;
      await db.runTransaction(async t=>{ const x=await t.get(ref); if(!x.exists||x.data().status!=="wait") throw {code:"gone"}; t.update(ref,{status:"no",why,doneAt:now()}); });
      sayNo=null; await load(); trainersPage(); return toast("✓ The trainer sees your answer."); }
    if(d.rqok){ const r=requests.find(x=>x.id===d.rqok), raw=$("[data-rqamt]",b.closest(".srow")).value.trim(), amt=Math.round(+raw||0), seen=students.find(s=>s.email===r.email);
      if(reqProblem(r)) return toast(reqProblem(r)); if(amt<0) return toast("Write a correct amount.");
      if(!amt&&!confirm("No amount is written. Open the course without a sale?")) return;
      if(seen&&seen.active!==true&&!confirm("This student is turned off. Approving turns on all courses of this student. Continue?")) return;
      if(seen&&seen.active===true&&idsOf(seen).includes(r.courseId)&&!confirm("This student has the course already. Continue?")) return;
      b.disabled=true; const ref=db.collection("lmsRequests").doc(r.id), stu=db.collection("lmsStudents").doc(r.email);
      await db.runTransaction(async t=>{ const x=await t.get(ref), s=await t.get(stu); if(!x.exists||x.data().status!=="wait") throw {code:"gone"}; const old=s.exists?s.data():null, who=String(old&&old.name||r.name).slice(0,100);
        t.set(stu,{active:true,name:who,courses:[...new Set([...(old?idsOf(old):[]),r.courseId])],...(r.phone&&!(old&&old.phone)?{phone:r.phone}:{}),...(old?{}:{addedAt:now()})},{merge:true});
        if(amt) t.set(db.collection("lmsSales").doc(),{courseId:r.courseId,courseTitle:title(r.courseId),owner:r.owner,who,amount:amt,share:shareOf(r.owner),paid:false,at:now()});
        t.update(ref,{status:"ok",why:"",who,doneAt:now()}); });
      await load(); trainersPage(); return toast("✓ The course is open for "+r.name+"."); }
  }catch(x){ console.warn(x); b.disabled=false; if(x.code==="gone"){ await load(); trainersPage(); return toast("The trainer took this request back, or it is answered already."); } toast(x.code==="permission-denied"?"Firebase did not allow this. Please publish the newest rules (v8).":"It did not work. Please try again."); }
});
