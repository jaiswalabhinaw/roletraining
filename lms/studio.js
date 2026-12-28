/* Trainer studio: a trainer sees only their own courses, students, questions and earnings.
   It uses the course form of admin.js. Everything is saved as a draft; only the central admin can publish it. */
"use strict";
let me=null, meta={}, people=[], asked=[], mySales=[];
const uid=()=>auth.currentUser.uid, my=()=>db.collection("lmsTrainers").doc(uid()), inr=n=>"₹"+Math.round(+n||0).toLocaleString("en-IN");
const STATE={draft:["Draft","#64748b"],review:["Waiting for review","#b45309"],back:["Changes asked","#b42318"],live:["Live","#065f46"]};
const chip=i=>{ const s=STATE[meta[i].status]||STATE.draft; return `<span class="status" style="background:${s[1]}">${s[0]}</span>`; };
load=async function(){
  const [d,s]=await Promise.all([rows(db.collection("lmsDrafts").where("owner","==",uid())),rows(db.collection("lmsSales").where("owner","==",uid()))]);
  courses={};meta={};d.forEach(x=>{ courses[x.id]=x.data(); meta[x.id]={status:x.data().status,why:x.data().why||""}; }); mySales=s.map(x=>x.data()); people=[]; asked=[];
  await Promise.all(Object.keys(courses).map(async i=>{ try{ const r=db.collection("lmsRooms").doc(i), [p,q]=await Promise.all([rows(r.collection("people")),rows(r.collection("questions"))]); p.forEach(x=>people.push({c:i,...x.data()})); q.forEach(x=>asked.push({c:i,id:x.id,...x.data()})); }catch(e){} }));   // a course that was never live has no room
};
/* ---------- the course form ---------- */
const openForm=openCourse, drawPane=pane;
openCourse=function(id,data){ openForm(id,data); D.trainer=me.name; D.show="all"; D.wa=""; D.price=""; builder(); };
pane=function(){
  drawPane(); const P=$("#pane");
  if(step===0){ const f=$("#f-trainer"); f.disabled=true; f.value=me.name; }
  if(step===3){ ["show","wa","price"].forEach(k=>{ const x=$("#f-"+k); if(x){ const l=$(`label[for="f-${k}"]`); if(l) l.remove(); x.remove(); } }); $("h2",P).insertAdjacentHTML("afterend",`<label for="f-ask">Price you want, in ₹ (only the central admin sees it)</label><input id="f-ask" data-f="ask" type="number" min="0" value="${esc(D.ask||"")}">`); $$("p.muted",P).forEach(p=>p.textContent="The buyer pays the central admin. The admin opens the course for the student and sends you your share."); }
  if(step===4){ const bad=checks().some(x=>!x[0]&&x[2]); $("h2",P).textContent="5. Check and send"; $(".msg",P).innerHTML="The central admin looks at your course first. It is public only after that."; const s=$("#sl"); if(s){ $('label[for="sl"]').remove(); s.remove(); } $$("p",P).forEach(p=>{ if(/^Address/.test(p.textContent)) p.remove(); }); const b=$("[data-pub]",P); b.textContent="🚀 Send for review"; b.disabled=bad; }
};
async function put(status){
  if(!D.title.trim()){ toast("Write the course name first."); return false; }
  if(cid&&meta[cid]&&meta[cid].status==="review"){ toast("Take the course back first, then change it."); return false; }
  const id=cid||(slugOf(D.title).slice(0,50)||"course")+"-"+Math.random().toString(36).slice(2,7), c=clone(D);
  c.modules.forEach((m,i)=>{ m.id=String(i+1); m.quiz=(m.quiz||[]).map(q=>{ const right=q.options[q.answer], o=q.options.filter(x=>x.trim()); return {...q,options:o,answer:Math.max(0,o.indexOf(right))}; }); m.lessons.forEach(l=>{ if(!l.id) l.id=newLesson().id; if(l.resources) l.resources=l.resources.filter(r=>r.url||r.title); }); });
  c.ask=Math.max(0,+c.ask||0); c.owner=uid(); c.status=status; c.why=""; delete c.updatedAt;
  await db.collection("lmsDrafts").doc(id).set({...c,updatedAt:now()}); cid=id; courses[id]=c; meta[id]={status,why:""}; dirty=false; return true;
}
store=()=>put("draft");
publish=async function(){ if(checks().some(x=>!x[0]&&x[2])) return; if(await put("review")){ toast("✓ Sent. The central admin checks it first."); D=null; go("courses"); } };
/* ---------- screens ---------- */
courseList=function(){
  D=null; const ids=Object.keys(courses);
  app.innerHTML=`<div class="btns" style="margin:0 0 16px"><button class="btn hot" data-new>➕ Create a course</button></div><div class="cgrid">${ids.map(i=>{const c=courses[i],s=meta[i].status;return `<article class="cc"><div class="cv" style="background:${cover(c)[0]}"><i>${cover(c)[1]}</i><b>${esc(c.title||i)}</b></div><div class="cb"><div>${chip(i)}</div><p>${(c.modules||[]).length} modules, ${lessonsOf(c).length} lessons</p>${s==="back"&&meta[i].why?`<p class="msg bad" style="white-space:pre-line">${esc(meta[i].why)}</p>`:""}<div class="btns" style="margin-top:auto">${s==="review"?`<button class="btn sm ghost" data-take="${esc(i)}">Take back</button>`:`<button class="btn sm" data-edit="${esc(i)}">Edit</button>`}</div>${s==="live"?'<small class="muted">A change goes live after a new review. Until then students see the present course.</small>':""}</div></article>`}).join("")}</div>${ids.length?"":'<div class="card">No course yet. Create your first one.</div>'}`;
};
function homePage(){
  const L=Object.keys(courses), open=asked.filter(q=>!q.answer).length, sum=mySales.reduce((a,s)=>a+s.amount*s.share/100,0);
  app.innerHTML=`<div class="card banner-top"><h1>Hello, ${esc(me.name.split(" ")[0])}</h1><p class="muted">This is your studio. You see only your own courses and students.</p><button class="btn hot" data-new>➕ Create a course</button></div>${L.filter(i=>meta[i].status==="back").map(i=>`<div class="hint"><b>${esc(courses[i].title)}: changes asked</b><br><span style="white-space:pre-line">${esc(meta[i].why)}</span></div>`).join("")}
  <div class="tilez"><div><b>${L.filter(i=>meta[i].status==="live").length}</b>Live courses</div><div><b>${people.length}</b>Students</div><div><b>${open}</b>Open questions</div><div><b>${inr(sum)}</b>Your share so far</div></div>
  <div class="card g2"><div><h2>You can</h2><ul><li>Create and change your courses</li><li>See the progress of your students</li><li>Answer their questions</li><li>Send a request to add a student</li><li>See your share of each sale</li></ul></div><div><h2>The central admin does</h2><ul><li>Checks and publishes your course</li><li>Takes the payment and opens the course</li><li>Verifies certificates</li><li>Keeps student contact details private</li></ul></div></div>`;
}
const titleOf=i=>(courses[i]||{}).title||i;
function peoplePage(){ app.innerHTML=`<div class="card acc c-teal"><h2>👥 My students</h2>${people.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name))).map(s=>{const p=pct(s.done|0,s.total|0);return `<div class="srow" style="border-left-color:#0d9488"><b>${esc(s.name)}</b> <small class="muted">${esc(titleOf(s.c))}</small><div class="goalbar" style="height:8px;margin:8px 0"><i style="width:${Math.min(100,p)}%"></i></div><small>${s.done|0} of ${s.total|0} lessons${s.exam>=0?", exam "+(s.exam|0)+"%":""}</small></div>`}).join("")||"<p>No students yet. A student is listed after opening your course for the first time.</p>"}<p class="muted">Phone numbers and emails are private. The central admin sends the reminders.</p></div>`; }
function askedPage(){ const L=asked.slice().sort((a,b)=>!!a.answer-!!b.answer); app.innerHTML=`<div class="card acc c-blue"><h2>💬 Questions from students</h2>${L.map(q=>`<div class="srow" style="border-left-color:${q.answer?"#0d9488":"#f59e0b"}"><b>${esc(q.name)}</b> <small class="muted">${esc(titleOf(q.c))}, lesson ${q.lesson|0}</small><p style="white-space:pre-line">${esc(q.text)}</p>${q.answer?`<div class="msg" style="white-space:pre-line"><b>You:</b> ${esc(q.answer)}</div>`:`<textarea rows="3" maxlength="2000" aria-label="Your answer"></textarea><button class="btn sm" data-ans="${esc(q.id)}" data-room="${esc(q.c)}">Send the answer</button>`}</div>`).join("")||"<p>No questions yet.</p>"}</div>`; }
function earnPage(){ const sum=f=>mySales.filter(f).reduce((a,s)=>a+s.amount*s.share/100,0); app.innerHTML=`<div class="tilez"><div><b>${inr(sum(()=>true))}</b>Your share</div><div><b>${inr(sum(s=>s.paid))}</b>Sent to you</div><div><b>${inr(sum(s=>!s.paid))}</b>Coming</div></div><div class="card acc c-amber"><h2>💰 Each sale</h2><p class="muted">Your share now: ${me.share|0}% of what the buyer pays.</p>${mySales.length?`<table class="tb"><thead><tr><th>Student</th><th>Course</th><th class="n">Paid</th><th class="n">Your share</th><th>Status</th></tr></thead><tbody>${mySales.map(s=>`<tr><td>${esc(s.who)}</td><td>${esc(s.courseTitle)}</td><td class="n">${inr(s.amount)}</td><td class="n">${inr(s.amount*s.share/100)}</td><td>${s.paid?"Sent":"Coming"}</td></tr>`).join("")}</tbody></table>`:"<p>No sale yet.</p>"}</div>`; }
const form=x=>`<label for="tN">Full name *</label><input id="tN" maxlength="100" value="${esc(x.name||"")}"><label for="tT">What will you teach? *</label><input id="tT" maxlength="150" value="${esc(x.topic||"")}"><div class="g2"><div><label for="tE">Experience, for example 8 years</label><input id="tE" maxlength="40" value="${esc(x.exp||"")}"></div><div><label for="tP">WhatsApp number *</label><input id="tP" inputmode="tel" maxlength="20" value="${esc(x.phone||"")}"></div></div><label for="tL">LinkedIn profile</label><input id="tL" maxlength="200" placeholder="https://" value="${esc(x.linkedin||"")}"><label for="tA">About you, in a few lines</label><textarea id="tA" rows="3" maxlength="600">${esc(x.about||"")}</textarea>`;
function read(){ const v=i=>$("#"+i).value.trim(), x={name:v("tN"),topic:v("tT"),exp:v("tE"),phone:cleanPhone(v("tP")),linkedin:v("tL"),about:v("tA")}; if(x.name.length<3||!x.topic){ toast("Write your name and what you will teach."); return null; } if(!/^\d{10,15}$/.test(x.phone)){ toast("Write a correct WhatsApp number."); return null; } if(x.linkedin&&!safeUrl(x.linkedin)){ toast("The LinkedIn link must start with https://"); return null; } return x; }
function profilePage(){ app.innerHTML=`<div class="card acc c-purple" style="max-width:680px"><h2>👤 Profile</h2><p class="muted">Your name, topic and experience are public. Your number, email and LinkedIn go only to the central admin.</p>${form(me)}<div class="btns"><button class="btn" data-prof>Save</button></div></div>`; }
Object.assign(SCREENS,{home:homePage,courses:courseList,people:peoplePage,asked:askedPage,earn:earnPage,profile:profilePage});
/* ---------- registration ---------- */
const TERMS=["The content is my own work, or I have the right to teach it.","The central admin checks each course and can hide it.","The buyer pays the central admin, who sends me my agreed share.","I do not ask students for payment or contact details outside this platform.","I promise no job and no fixed result to students."];
function steps(n){ return `<ol class="flow">${["Sign in with Google","Tell us about you","We check it","Open your studio"].map((x,i)=>`<li class="${i<n?"ok":i===n?"on":""}">${i<n?"✓ ":""}${x}</li>`).join("")}</ol>`; }
function gate(u){
  if(!u){ app.innerHTML=steps(0)+'<div class="card banner-top"><h1>Teach on Role Based Training</h1><p class="muted">Bring your real work experience. Build your course in your own studio and sell it in our marketplace.</p><button class="btn hot" data-gin>Sign in with Google</button></div>'; return; }
  const st=me&&me.state;
  if(st==="wait") app.innerHTML=steps(2)+`<div class="card" style="text-align:center"><h1>Thank you, ${esc(me.name.split(" ")[0])}</h1><p>We check your request and message you on WhatsApp.</p></div>`;
  else if(st==="off") app.innerHTML='<div class="card" style="text-align:center"><h1>Your studio is paused</h1><p>Please message us on WhatsApp.</p><a class="btn" href="'+esc(waLink("Hi, my trainer studio is paused."))+'">Message us</a></div>';
  else app.innerHTML=steps(1)+`<div class="card acc c-teal" style="max-width:680px"><h2>About you</h2>${st==="no"?'<p class="msg bad">Your last request was not accepted. You can change it and send it again.</p>':""}${form(me||{name:u.displayName||""})}<h3>Trainer terms</h3><ul>${TERMS.map(t=>`<li>${esc(t)}</li>`).join("")}</ul><label style="font-weight:400"><input type="checkbox" id="tC" style="width:auto;margin-right:8px">I accept these terms.</label><div class="btns"><button class="btn" data-apply>Send my request</button></div></div>`;
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b) return; const d=b.dataset;
  try{
    if(d.gin!=null) return await googleSignIn();
    if(d.apply!=null){ const x=read(); if(!x) return; if(!$("#tC").checked) return toast("Please accept the trainer terms."); b.disabled=true; const u=auth.currentUser; await my().set({...x,email:u.email.toLowerCase(),state:"wait",share:70,terms:"v1",at:now()}); me={...x,state:"wait",share:70}; gate(u); return scrollTo(0,0); }
    if(d.prof!=null){ const x=read(); if(!x) return; b.disabled=true; await my().update(x); Object.assign(me,x); profilePage(); return toast("✓ Saved. Your next published course uses it."); }
    if(d.take){ b.disabled=true; await db.collection("lmsDrafts").doc(d.take).update({status:"draft",updatedAt:now()}); await load(); courseList(); return toast("It is a draft again."); }
    if(d.ans){ const t=b.previousElementSibling.value.trim(); if(!t) return toast("Write your answer."); b.disabled=true; await db.collection("lmsRooms").doc(d.room).collection("questions").doc(d.ans).update({answer:t,answeredAt:now()}); asked.find(q=>q.id===d.ans).answer=t; askedPage(); return toast("✓ The student sees your answer."); }
  }catch(x){ console.warn(x); b.disabled=false; if(String(x.code||"").startsWith("auth/")) toast(authError(x.code)); else toast("It did not work. Please try again."); }
});
auth.onAuthStateChanged(async u=>{
  $("#authBtn").textContent=u?"Sign out":"Sign in"; $("#tabs").classList.add("hidden"); me=null; if(!u) return gate(null);
  // The central admin is known by the Firebase rules: only that account can list the students.
  let boss=false; try{ await db.collection("lmsStudents").limit(1).get(); boss=true; }catch(e){}
  if(boss){ let open=true; try{ await db.collection("lmsTrainers").limit(1).get(); }catch(e){ open=false; }
    app.innerHTML=`<div class="card banner-top"><h1>You are the central admin</h1><p class="muted">Signed in as ${esc(u.email)}. You approve trainers and publish their courses in the admin page.</p><div class="btns"><a class="btn hot" href="/admin-preview.html">Open my admin</a><a class="btn ghost" href="/lms/admin.html">Course admin</a></div></div><div class="${open?"msg":"msg bad"}">${open?"✅ Trainer registration is open. To try it as a trainer, sign in here with another Gmail.":"⚠️ Trainer registration is closed: the Firebase rules v7 are not published yet. Publish them, then reload this page."}</div>`; return; }
  try{ const s=await my().get(); me=s.exists?s.data():null; if(!me||me.state!=="ok") return gate(u); await load(); $("#tabs").classList.remove("hidden"); go("home"); }
  catch(e){ console.warn(e); app.innerHTML=`<div class="card" style="text-align:center"><h1>${e.code==="permission-denied"?"Trainer registration opens soon":"Could not load"}</h1><p>${e.code==="permission-denied"?"Please come back a little later.":"Check your internet connection and reload."}</p></div>`; }
});
