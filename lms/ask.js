/* Trainer studio: a trainer asks the central admin to add a student. The trainer cannot open a course. */
"use strict";
let myReq=[], onSale={}, reqOpen=true;
const REQ={wait:["Waiting for the admin","#b45309"],ok:["Course is open","#065f46"],no:["Not accepted","#b42318"]};
const goodMail=e=>/^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,100}\.[a-z]{2,20}$/.test(e);
const loadStudio=load;
load=async function(){
  await loadStudio(); onSale={}; myReq=[];
  try{ (await rows(db.collection("lmsCatalog").where("trainerId","==",uid()))).forEach(x=>{ if(x.data().public===true) onSale[x.id]=x.data().title||x.id; }); }catch(e){ console.warn(e); }
  try{ myReq=(await rows(db.collection("lmsRequests").where("owner","==",uid()))).map(x=>({id:x.id,...x.data()})); reqOpen=true; }catch(e){ reqOpen=false; }
};
/* Students who have the course, but have not opened it yet: they have no progress to read. */
function newPeople(){
  const key=(c,n)=>c+"|"+String(n||"").trim().toLowerCase(), seen=new Set(people.map(p=>key(p.c,p.name))), out=[];
  [...myReq.filter(r=>r.status==="ok").map(r=>({c:r.courseId,name:r.who||r.name})),...mySales.map(s=>({c:s.courseId,name:s.who}))].forEach(x=>{ const k=key(x.c,x.name); if(!seen.has(k)){ seen.add(k); out.push(x); } });
  return out;
}
const reqTime=r=>r.at&&r.at.toMillis?r.at.toMillis():Date.now();
function requestCard(){
  const L=Object.keys(onSale), list=myReq.slice().sort((a,b)=>reqTime(b)-reqTime(a));
  if(!reqOpen) return '<div class="card acc c-amber"><h2>➕ Add a student</h2><p>This opens soon.</p></div>';
  return `<div class="card acc c-amber"><h2>➕ Add a student</h2>${L.length?`<p class="muted">Send the details to the central admin. The admin checks the payment and opens the course.</p><div class="row"><input id="rqE" type="email" maxlength="150" placeholder="Google email of the student *" aria-label="Google email of the student"><input id="rqN" maxlength="100" placeholder="Name *" aria-label="Name of the student"><input id="rqP" inputmode="tel" maxlength="20" placeholder="WhatsApp number" aria-label="WhatsApp number of the student"></div><label for="rqC">Course *</label><select id="rqC">${L.map(i=>`<option value="${esc(i)}">${esc(onSale[i])}</option>`).join("")}</select><label for="rqT">Note for the admin</label><input id="rqT" maxlength="300" placeholder="For example: joins from Monday"><div class="btns"><button class="btn" data-rqsend>Send the request</button></div>`:"<p>You can add students after your first course is live.</p>"}
  ${list.length?`<h3>My requests</h3>${list.map(r=>{const s=REQ[r.status]||REQ.wait;return `<div class="srow" style="border-left-color:${s[1]}"><div class="row"><div style="flex:1;min-width:200px"><b>${esc(r.name)}</b><br><small class="muted" style="overflow-wrap:anywhere">${esc(r.email)}<br>${esc(r.courseTitle)}</small>${r.status==="no"&&r.why?`<p style="margin:6px 0 0;white-space:pre-line">${esc(r.why)}</p>`:""}</div><span class="status" style="background:${s[1]}">${s[0]}</span>${r.status==="wait"?`<button class="btn sm ghost" data-rqtake="${esc(r.id)}">Take back</button>`:""}</div></div>`}).join("")}`:""}</div>`;
}
const peopleList=peoplePage;
peoplePage=function(){
  peopleList(); const L=newPeople(), card=$(".card",app);
  if(L.length){
    if(!people.length) $$("p:not(.muted)",card).forEach(x=>{ x.hidden=true; });
    $("h2",card).insertAdjacentHTML("afterend",L.map(s=>`<div class="srow" style="border-left-color:#94a3b8"><b>${esc(s.name)}</b> <small class="muted">${esc(titleOf(s.c))}</small><br><small>Not started yet</small></div>`).join(""));
  }
  app.insertAdjacentHTML("beforeend",requestCard());
};
SCREENS.people=peoplePage;
const homeBase=SCREENS.home;
SCREENS.home=function(){ homeBase(); const n=people.length+newPeople().length, t=$$(".tilez>div",app)[1]; if(t) $("b",t).textContent=n; };
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b) return; const d=b.dataset;
  try{
    if(d.rqsend!=null){
      const v=i=>$("#"+i).value.trim(), email=v("rqE").toLowerCase(), name=v("rqN"), phone=cleanPhone(v("rqP")), c=$("#rqC").value;
      if(!goodMail(email)) return toast("Write a correct Google email."); if(!name) return toast("Write the name of the student."); if(phone&&!/^\d{10,15}$/.test(phone)) return toast("Write a correct WhatsApp number.");
      const same=myReq.filter(r=>r.email===email&&r.courseId===c); if(same.some(r=>r.status==="wait")) return toast("This request is waiting already."); if(same.some(r=>r.status==="ok")&&!confirm("The admin opened this course for this student before. Send the request again?")) return;
      b.disabled=true; await db.collection("lmsRequests").add({owner:uid(),courseId:c,courseTitle:onSale[c].slice(0,120),email,name,phone,note:v("rqT"),status:"wait",at:now()});
      await load(); peoplePage(); return toast("✓ Sent to the central admin.");
    }
    if(d.rqtake){ if(!confirm("Take this request back?")) return; b.disabled=true; await db.collection("lmsRequests").doc(d.rqtake).delete(); await load(); peoplePage(); return toast("The request is taken back."); }
  }catch(x){ console.warn(x); b.disabled=false; if(d.rqtake&&x.code==="permission-denied"){ await load(); peoplePage(); return toast("The admin has answered this request already."); } toast("It did not work. Please reload and try again."); }
});
