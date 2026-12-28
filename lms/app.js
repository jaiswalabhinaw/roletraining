/* Student page: catalogue, course page, lessons, quiz, exam and certificate for every course. */
"use strict";
const app=$("#app"), WEEK_GOAL=3, NEED=0.9, SLOT=5;
let user=null, student=null, isAdmin=false, ready=false, catalog=null, reviews=null;
const courses={}, progress={};          // full course and progress, by course id
let stopVideo=()=>{};

const START=window.LMS_START||"";       // /course/ is this same page, opened on the Presales course
/* ---------- data ---------- */
const mail=()=>user?user.email.toLowerCase():"";
const myIds=()=>student?(student.courses||[PRESALES]):[];
const has=id=>myIds().includes(id);
async function loadCatalog(){
  if(catalog) return catalog;
  const s=await db.collection("lmsCatalog").get();
  catalog={}; s.forEach(d=>{ if(isPublic(d.id,d.data())) catalog[d.id]=d.data(); }); return catalog;
}
async function loadCourse(id){
  if(!courses[id]){ const s=await db.collection("lmsCourses").doc(id).get(); if(!s.exists||s.data().deleted) throw Error("missing"); courses[id]=s.data(); await loadProgress(id); room(id); }
  return courses[id];
}
const pRef=id=>db.collection("lmsProgress").doc(mail()).collection("courses").doc(id);
const oldRef=()=>db.collection("lmsProgress").doc(mail());
const blank=()=>({done:[],last:"",pos:{},week:{},exam:null,quiz:{},certId:""});
async function loadProgress(id){
  const s=await pRef(id).get().catch(()=>null), p={...blank(),...(s&&s.exists?s.data():{})};
  if(id===PRESALES){ // the first course page keeps progress in its own place: bring it along
    const o=await oldRef().get().catch(()=>null), d=o&&o.exists?o.data():null;
    if(d){ p.done=[...new Set([...(d.done||[]),...p.done])]; if(d.exam&&(!p.exam||(!p.exam.passed&&d.exam.passed))) p.exam=d.exam; p.quiz={...(d.quiz||{}),...p.quiz}; if(!p.last) p.last=d.last||""; }
  }
  progress[id]=p; return p;
}
/* A course of another trainer: that trainer sees the name and the progress of the student, nothing else. */
const roomSeen={};
async function room(id){
  const c=courses[id], p=progress[id]; if(!c||!c.owner||!p||!user) return; const d=doneIn(c,p), ex=p.exam?p.exam.pct|0:-1, k=d+"/"+ex; if(roomSeen[id]===k) return; roomSeen[id]=k;
  try{ await db.collection("lmsRooms").doc(id).collection("people").doc(user.uid).set({name:String((student&&student.name)||user.displayName||"Student").slice(0,100),done:d,total:lessonsOf(c).length,exam:ex,at:now()}); }catch(e){ delete roomSeen[id]; }
}
async function myQuestions(id,num){
  try{ const s=await db.collection("lmsRooms").doc(id).collection("questions").where("uid","==",user.uid).get(), L=s.docs.map(d=>d.data()).filter(q=>q.lesson===num), b=$("#qsL"); if(b) b.innerHTML=L.map(q=>`<div class="msg"><b>You:</b> ${esc(q.text)}${q.answer?`<br><b>Trainer:</b> <span style="white-space:pre-line">${esc(q.answer)}</span>`:'<br><small class="muted">The trainer has not answered yet.</small>'}</div>`).join(""); }catch(e){}
}
async function save(id){
  const p=progress[id], d={done:p.done.slice(0,500),last:p.last||"",pos:p.pos,week:p.week,quiz:p.quiz,certId:p.certId||"",updatedAt:now()};
  if(p.exam) d.exam={passed:!!p.exam.passed,pct:p.exam.pct|0,at:String(p.exam.at||"")};
  room(id);
  hdr();
  try{ await pRef(id).set(d); }catch(e){ toast("Progress could not be saved. Please check your internet connection."); }
  if(id===PRESALES){ const o={done:d.done,last:d.last.slice(0,20),updatedAt:now()}; if(d.exam) o.exam=d.exam; if(Object.keys(d.quiz).length&&Object.keys(d.quiz).length<=30) o.quiz=d.quiz; oldRef().set(o,{merge:true}).catch(()=>{}); }
}
/* ---------- one device at a time (same keys as the first course page) ---------- */
const K_DEV="presales-course-device-v1", K_CLAIM="presales-course-claim-v1", K_KICK="presales-course-kicked-v1";
let stopWatch=null;
async function kicked(){ if(stopWatch)stopWatch(); stopWatch=null; localStorage.removeItem(K_DEV); sessionStorage.setItem(K_KICK,"1"); await auth.signOut(); location.reload(); }
async function oneDevice(){
  const ref=db.collection("lmsSessions").doc(mail());
  try{
    let mine=localStorage.getItem(K_DEV);
    if(localStorage.getItem(K_CLAIM)||!mine){ mine=Date.now().toString(36)+Math.random().toString(36).slice(2,10); await ref.set({sid:mine,at:now()}); localStorage.setItem(K_DEV,mine); localStorage.removeItem(K_CLAIM); }
    else{ const s=await ref.get(); if(s.exists&&s.data().sid!==mine){ await kicked(); return false; } }
    stopWatch=ref.onSnapshot(s=>{ const me=localStorage.getItem(K_DEV); if(s.exists&&!s.metadata.hasPendingWrites&&!s.metadata.fromCache&&me&&s.data().sid!==me) kicked(); },()=>{});
  }catch(e){}
  return true;
}
/* ---------- progress helpers ---------- */
const doneIn=(c,p)=>lessonsOf(c).filter(l=>p.done.includes(lessonId(l))).length;
const allDone=(c,p)=>doneIn(c,p)===lessonsOf(c).length&&lessonsOf(c).length>0;
const locked=(c,p,i)=>c.order==="sequence"&&i>0&&!p.done.includes(lessonId(lessonsOf(c)[i-1]))&&!p.done.includes(lessonId(lessonsOf(c)[i]));
const nextIndex=(c,p)=>{const L=lessonsOf(c);const i=L.findIndex(l=>!p.done.includes(lessonId(l)));return i<0?0:i};
const weekDone=p=>p.week&&p.week.k===weekKey()?p.week.n|0:0;
function markDone(id,l){
  const p=progress[id], lid=lessonId(l); if(p.done.includes(lid)) return;
  p.done.push(lid); p.week={k:weekKey(),n:weekDone(p)+1}; delete p.pos[lid]; save(id);
  toast(weekDone(p)===WEEK_GOAL?"🏆 Weekly goal reached: "+WEEK_GOAL+" lessons!":"✓ Lesson completed");
}
/* ---------- video: play, count what was really watched, remember the place ---------- */
function script(src,ok){ return new Promise((y,n)=>{ if(ok()) return y(); const s=document.createElement("script"); s.src=src; s.onload=()=>{ const t=setInterval(()=>{ if(ok()){clearInterval(t);y()} },100); setTimeout(()=>{clearInterval(t);n()},9000); }; s.onerror=n; document.head.append(s); }); }
function tracker(key,onDone,onPos){
  let last=null, seen=new Set(JSON.parse(localStorage.getItem(key)||"[]")), fired=false;
  return (pos,len)=>{
    if(!len) return; const prev=last; last=pos; onPos(pos);
    if(prev===null||pos<=prev||pos-prev>3) return;      // skipping ahead does not count
    const total=Math.max(1,Math.floor(len/SLOT));
    for(let s=Math.floor(prev/SLOT);s<=Math.floor(pos/SLOT);s++) if(s<total) seen.add(s);
    localStorage.setItem(key,JSON.stringify([...seen]));
    const w=$("#watched"); if(w&&!fired) w.textContent="Watched "+Math.min(100,pct(seen.size,total))+"%. The lesson completes at 90%.";
    if(!fired&&seen.size>=total*NEED){ fired=true; onDone(); }
  };
}
function playerHTML(u,start){
  const k=linkInfo(u), t=Math.floor(start||0);
  if(k.kind==="youtube") return `<div class="video"><iframe id="vid" title="Lesson video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen src="https://www.youtube-nocookie.com/embed/${esc(k.id)}?rel=0&enablejsapi=1&start=${t}&origin=${encodeURIComponent(location.origin)}"></iframe></div>`;
  if(k.kind==="vimeo") return `<div class="video"><iframe id="vid" title="Lesson video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen src="https://player.vimeo.com/video/${esc(k.id)}${k.hash?"?h="+esc(k.hash):""}"></iframe></div>`;
  if(k.kind==="file") return `<div class="video"><video id="vid" controls playsinline controlslist="nodownload" src="${esc(safeUrl(u))}"></video></div>`;
  if(k.kind==="drive") return `<div class="video"><iframe title="Lesson file" allow="autoplay; fullscreen" allowfullscreen src="https://drive.google.com/file/d/${esc(k.id)}/preview"></iframe></div>`;
  if(k.kind==="link") return `<div class="msg">This lesson opens in a new tab. <a class="btn sm" href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">Open the lesson</a></div>`;
  return `<div class="msg bad">The link of this lesson is missing. Please tell us on WhatsApp.</div>`;
}
/* Starts watching. Calls noTrack() when the lesson has to be marked by hand. */
function watch(u,start,tick,noTrack){
  stopVideo(); let live=true, timer=0, player=null; const k=linkInfo(u), el=$("#vid");
  stopVideo=()=>{ live=false; clearInterval(timer); stopVideo=()=>{}; };
  if(!k.auto){ noTrack(); return; }
  if(k.kind==="youtube") script("https://www.youtube.com/iframe_api",()=>window.YT&&YT.Player).then(()=>{ if(!live||!el.isConnected) return; player=new YT.Player(el); timer=setInterval(()=>{ if(player.getPlayerState&&player.getPlayerState()===1) tick(player.getCurrentTime(),player.getDuration()); },1000); }).catch(()=>live&&noTrack());
  if(k.kind==="vimeo") script("https://player.vimeo.com/api/player.js",()=>window.Vimeo&&Vimeo.Player).then(()=>{ if(!live) return; player=new Vimeo.Player(el); if(start>5) player.setCurrentTime(start).catch(()=>{}); let t0=0; player.on("timeupdate",d=>{ if(live&&Date.now()-t0>900){t0=Date.now();tick(d.seconds,d.duration)} }); }).catch(()=>live&&noTrack());
  if(k.kind==="file"){ let t0=0; el.addEventListener("loadedmetadata",()=>{ if(start>5&&start<el.duration-5) el.currentTime=start; }); el.addEventListener("timeupdate",()=>{ if(live&&Date.now()-t0>900){t0=Date.now();tick(el.currentTime,el.duration)} }); el.addEventListener("error",()=>live&&noTrack()); }
}
/* ---------- the website home page also lists this student's courses (names only, removed at sign-out) ---------- */
const K_MINE="rbt-my-courses-v1";
async function rememberMine(){
  try{ if(!student){ localStorage.removeItem(K_MINE); return; }
    const L=[]; for(const id of myIds()){ const c=await loadCourse(id).catch(()=>null); if(c) L.push({id,title:c.title||id,line:c.line||c.intro||"",level:c.level||"",lessons:lessonsOf(c).length,cover:c.cover|0,href:"/lms/#/c/"+encodeURIComponent(id)}); }
    if(user) localStorage.setItem(K_MINE,JSON.stringify(L)); }catch(e){}
}
/* ---------- course menu in the header ---------- */
const OLD_PRESALES={title:"Presales Masterclass",line:"From qualification and discovery to sizing, RFP bids and commercial proposals.",cover:1,lessonCount:47,level:""};
async function courseMenu(){
  const cat=await loadCatalog(), mine=myIds(); for(const id of mine) await loadCourse(id).catch(()=>{});
  const other=Object.keys(cat).filter(id=>!has(id)), nm=id=>(courses[id]||cat[id]||(id===PRESALES?OLD_PRESALES:{title:id})).title;
  const li=id=>`<a href="#/c/${esc(id)}">${esc(nm(id))}</a>`;
  $("#cmenuList").innerHTML=`<a href="#/"><b>All courses</b></a>${mine.length?`<small>My courses</small>${mine.map(li).join("")}<small>More courses</small>`:""}${other.map(li).join("")}${!cat[PRESALES]&&!has(PRESALES)?`<a href="/course/">${esc(OLD_PRESALES.title)}</a>`:""}`;
}
document.addEventListener("click",e=>{ const m=$("#cmenu"); if(m.open&&(!m.contains(e.target)||e.target.closest("a"))) m.open=false; });
$("#cmenu").addEventListener("toggle",()=>{ if($("#cmenu").open) courseMenu().catch(()=>{}); });
/* ---------- screens ---------- */
const buy=(c,id)=>waLink(c.wa||("Hi, I want to join the "+c.title+" course."));
const card=(id,c,extra)=>`<article class="cc"><div class="cv" style="background:${cover(c)[0]}"><i aria-hidden="true">${cover(c)[1]}</i><b>${esc(c.title)}</b></div><div class="cb">${extra}</div></article>`;
async function home(){
  const cat=await loadCatalog(), ids=Object.keys(cat); let mine="";
  if(user&&student){
    const rows=[];
    for(const id of myIds()){ try{ const c=await loadCourse(id), p=progress[id], n=doneIn(c,p), t=lessonsOf(c).length;
      rows.push(card(id,c,`<div class="bar2"><i style="width:${pct(n,t)}%"></i></div><p>${n} of ${t} lessons done</p><p class="muted">This week: ${Math.min(weekDone(p),99)} of ${WEEK_GOAL} lessons ${weekDone(p)>=WEEK_GOAL?"🏆":""}</p><a class="btn sm" style="margin-top:auto" href="#/c/${esc(id)}${n<t?"/l/"+(nextIndex(c,p)+1):""}">${n===0?"Start":n<t?"▶ Continue":"Open"}</a>`)); }catch(e){} }
    mine=`<h1>Hello${student.name?", "+esc(student.name.split(" ")[0]):""}</h1><h2 style="margin-top:14px">📘 My courses</h2>${rows.length?`<div class="cgrid" id="mine">${rows.join("")}</div>`:'<div class="card">No course is open for you yet. Please message us on WhatsApp.</div>'}<h2 style="margin-top:30px">🛒 All courses</h2>`;
  }else if(user) mine=`<div class="msg">You are signed in as ${esc(user.email)}. No course is open for this email yet. After you join a course on WhatsApp, we add this email. <a href="${waLink("Hi, I joined a course. My Google email is "+user.email)}">Message us</a></div>`;
  else mine='<div class="card banner-top"><h1>Learn the real work, not only the theory</h1><p class="muted">Case studies, sizing, templates and an exam. The first lesson of each course is free.</p></div>';
  // The marketplace: every course for everyone. Presales opens on its first page until it is published here.
  const all=ids.map(id=>({id,c:cat[id],href:"#/c/"+id})); if(!cat[PRESALES]) all.unshift({id:PRESALES,c:OLD_PRESALES,href:has(PRESALES)?"#/c/"+PRESALES:"/course/"});
  const levels=[...new Set(all.map(x=>x.c.level).filter(Boolean))];
  app.innerHTML=mine+`<div class="row mk"><input id="mkT" type="search" placeholder="Search a course or a lesson" aria-label="Search a course or a lesson">${levels.length>1?`<select id="mkL" aria-label="Level"><option value="">Every level</option>${levels.map(l=>`<option>${esc(l)}</option>`).join("")}</select>`:""}</div><p class="muted" id="mkN" role="status"></p><div class="cgrid" id="all"></div><div class="card" style="margin-top:24px"><h2>Do you teach?</h2><p>Build your course in your own studio. We check it and add it to this marketplace.</p><a class="btn ghost" href="/lms/studio.html">Become a trainer</a></div>`;
  const words=x=>[x.c.title,x.c.line,x.c.who,x.c.trainer,...(x.c.modules||[]).flatMap(m=>[m.title,...m.lessons.map(l=>l.title)])].join(" ").toLowerCase();
  const draw=()=>{ const q=$("#mkT").value.trim().toLowerCase(), l=$("#mkL")?$("#mkL").value:"", L=all.filter(x=>(!q||words(x).includes(q))&&(!l||x.c.level===l));
    $("#mkN").textContent=L.length?L.length+(L.length===1?" course":" courses"):"No course matches. Try another word.";
    $("#all").innerHTML=L.map(x=>{ const free=(x.c.modules||[]).flatMap(m=>m.lessons).some(k=>k.free)||x.c===OLD_PRESALES; return card(x.id,x.c,`<p>${esc(x.c.line)}</p><div>${has(x.id)?'<span class="pill live">✓ You have this course</span> ':free?'<span class="pill live">Free lesson</span> ':""}<span class="tag">${x.c.lessonCount|0} ${(x.c.lessonCount|0)===1?"lesson":"lessons"}</span>${x.c.level?`<span class="tag">${esc(x.c.level)}</span>`:""}${x.c.lang?`<span class="tag">${esc(x.c.lang)}</span>`:""}</div>${x.c.trainer?`<p class="muted">👨‍🏫 ${x.c.trainerId?`<a href="#/t/${esc(x.c.trainerId)}">${esc(x.c.trainer)}</a>`:esc(x.c.trainer)}</p>`:""}<a class="btn sm mint" style="margin-top:auto" href="${esc(x.href)}">${has(x.id)?"Open the course":"See lessons and details"}</a>${x.c===OLD_PRESALES?"":`<a class="btn sm wa" target="_blank" rel="noopener" aria-label="Share ${esc(x.c.title)} on WhatsApp" href="${esc(shareLink(x.id,x.c))}">↗ Share on WhatsApp</a>`}`); }).join(""); };
  $("#mkT").addEventListener("input",draw); if($("#mkL")) $("#mkL").addEventListener("change",draw); draw();
}
async function coursePage(id){
  const cat=(await loadCatalog())[id]; let c=cat, p=null;
  if(has(id)){ try{ c=await loadCourse(id); p=progress[id]; }catch(e){} }
  if(!c){ app.innerHTML=`<div class="card" style="text-align:center"><h1>${user?"This course is not open for this email":"Sign in to see this course"}</h1><p class="muted">${user?"You are signed in as "+esc(user.email)+".":"This course is only for its students."}</p><div class="btns" style="justify-content:center">${user?"":'<button class="btn mint" data-signin>Sign in with Google</button>'}<a class="btn ghost" href="#/">See all courses</a></div></div>`; return; }
  const free=(cat?cat.modules:c.modules).flatMap(m=>m.lessons).findIndex(l=>l.free), L=lessonsOf(c), n=p?doneIn(c,p):0; let i=-1;
  const rv=(await loadReviews()).filter(r=>r.courseId===id), ex=examOf(c);
  app.innerHTML=`<p><a href="#/">← All courses</a></p><div class="hero2" style="background:${cover(c)[0]}"><div>${c.level||c.lang?`<span class="tag">${esc([c.level,c.lang].filter(Boolean).join(" · "))}</span>`:""}<h1>${esc(c.title)}</h1><p>${esc(c.line||c.intro||"")}</p><div class="btns">${p?`<a class="btn hot" href="#/c/${esc(id)}/l/${nextIndex(c,p)+1}">${n?"▶ Continue":"▶ Start the course"}</a>`:`${free>=0?`<a class="btn hot" href="#/c/${esc(id)}/l/${free+1}">▶ Watch the free lesson</a>`:""}<a class="btn ghost" href="${esc(buy(c,id))}">Buy on WhatsApp</a>`}${cat?`<a class="btn wa" target="_blank" rel="noopener" href="${esc(shareLink(id,cat))}">↗ Share on WhatsApp</a>`:""}</div></div><div class="big" aria-hidden="true">${cover(c)[1]}</div></div>
  <div class="two"><div>${(c.learn||[]).length?`<div class="card acc c-blue"><h2>📚 What you will learn</h2><ul>${c.learn.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`:""}
  <div class="card acc c-teal"><h2>🎬 Lessons</h2>${c.modules.map((m,mi)=>`<h3>Module ${mi+1}: ${esc(m.title)}</h3>${m.lessons.map(l=>{ i++; const d=p&&p.done.includes(lessonId(l)), lk=p?locked(c,p,i):!l.free; return `<div class="lk"><b>${d?"✅":i+1}</b>${lk?`<span>${esc(l.title)}</span><span aria-label="Locked">🔒</span>`:`<a href="#/c/${esc(id)}/l/${i+1}">${esc(l.title)}</a><span>${!p&&l.free?'<span class="pill live">Free</span>':""}</span>`}</div>`; }).join("")}${p&&(m.quiz||[]).length?`<div class="lk"><b>❓</b><a href="#/c/${esc(id)}/q/${mi+1}">Module quiz</a><span>${p.quiz[mi+1]!=null?p.quiz[mi+1]+"%":""}</span></div>`:""}`).join("")}</div>
  ${rv.length?`<div class="card acc c-pink"><h2>⭐ Student reviews</h2>${rv.map(r=>`<div class="rev"><span class="stars">${"★".repeat(r.rating|0)}</span><p>${esc(r.text)}</p><b>${esc(r.name||"Student")}</b></div>`).join("")}</div>`:""}
  ${p?`<div class="card acc c-purple" id="fb"><h2>⭐ Your feedback</h2><p class="muted">It goes privately to the trainer first.</p><label>Rating</label><select id="fbR"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Okay</option><option value="2">2 - Poor</option><option value="1">1 - Bad</option></select><label>Your review</label><textarea id="fbT" maxlength="2000"></textarea><button class="btn sm" id="fbS" data-id="${esc(id)}">Send review</button></div>`:""}</div>
  <aside>${p?`<div class="card acc c-amber"><h2>This week</h2><div class="goalbar"><i style="width:${Math.min(100,pct(weekDone(p),WEEK_GOAL))}%"></i></div><p>${weekDone(p)} of ${WEEK_GOAL} lessons ${weekDone(p)>=WEEK_GOAL?"🏆":""}</p><p class="muted">Course: ${n} of ${L.length} lessons</p></div>`:""}
  ${c.cert!==false?`<div class="card goal"><div class="medal">🏅</div><h2>Certificate</h2><p class="muted">Finish all lessons and score ${ex.pass}% in the final exam.</p>${p?`<a class="btn sm" href="#/c/${esc(id)}/exam">${p.exam&&p.exam.passed?"See my certificate":"Final exam"}</a>`:""}</div>`:""}
  ${p?"":`<div class="card acc c-amber"><h2>${esc(c.price||"Ask for the fee")}</h2>${c.live?`<p class="muted">${esc(c.live)}</p>`:""}${c.trainer?`<p>👨‍🏫 ${c.trainerId?`<a href="#/t/${esc(c.trainerId)}">${esc(c.trainer)}</a>`:esc(c.trainer)}</p>`:""}${c.who?`<p class="muted">For: ${esc(c.who)}</p>`:""}<a class="btn" href="${esc(buy(c,id))}">Buy on WhatsApp</a></div>`}</aside></div>`;
}
async function loadReviews(){ if(!reviews){ try{ reviews=(await db.collection("lmsPublicReviews").get()).docs.map(d=>d.data()); }catch(e){ reviews=[]; } } return reviews; }
/* The quiz of a module is offered at its last lesson. */
const modQuiz=(c,l)=>{ const n=(c.modules||[]).findIndex(m=>(m.quiz||[]).length&&m.lessons[m.lessons.length-1]===l); return n<0?null:{n:n+1,m:c.modules[n]}; };
const K_QA="presales-course-qa-v1", qaAll=()=>{ try{ return JSON.parse(localStorage.getItem(K_QA))||{}; }catch(e){ return {}; } };   // copies of the questions, same place as the first course page
const qaHTML=lid=>(qaAll()[lid]||[]).map(q=>`<div class="qitem">${esc(q.text)}<br><small class="muted">Sent to the trainer · ${esc(q.at)}</small></div>`).join("");
const K_NOTES="presales-course-notes-v1", notes=()=>{ try{ return JSON.parse(localStorage.getItem(K_NOTES))||{}; }catch(e){ return {}; } };   // same place as the first course page
async function lessonPage(id,num){
  const cat=(await loadCatalog())[id]; let c=cat, p=null;
  if(has(id)){ try{ c=await loadCourse(id); p=progress[id]; }catch(e){} }
  const L=c?lessonsOf(c):[], i=num-1, l=L[i];
  if(!l){ location.hash="#/c/"+id; return; }
  if(!p&&!l.free){ app.innerHTML=`<div class="card" style="text-align:center"><h1>🔒 This lesson is for students of the course</h1><p class="muted">${user?"This email does not have this course yet.":"Already a student? Sign in with your Google account."}</p><div class="btns" style="justify-content:center">${user?"":'<button class="btn mint" data-signin>Sign in with Google</button>'}<a class="btn ghost" href="${esc(buy(c,id))}">Buy on WhatsApp</a></div></div>`; return; }
  if(p&&locked(c,p,i)){ app.innerHTML=`<div class="card"><h1>🔒 Finish the lesson before this one first</h1><p><a class="btn" href="#/c/${esc(id)}/l/${nextIndex(c,p)+1}">Go to my next lesson</a></p></div>`; return; }
  const lid=lessonId(l), start=p?(p.pos[lid]|0):0, done=p&&p.done.includes(lid), u=lessonUrl(l); let k=-1;
  app.innerHTML=`<p><a href="#/c/${esc(id)}">← ${esc(c.title)}</a></p><div class="lay"><nav aria-label="Lessons">${c.modules.map((m,mi)=>`<h4>${mi+1}. ${esc(m.title)}</h4>${m.lessons.map(x=>{k++;const lk=p?locked(c,p,k):!x.free;return lk?`<a class="lock" aria-disabled="true">🔒 ${esc(x.title)}</a>`:`<a href="#/c/${esc(id)}/l/${k+1}" class="${k===i?"on ":""}${p&&p.done.includes(lessonId(x))?"done":""}">${esc(x.title)}</a>`}).join("")}`).join("")}</nav>
  <div><div class="card"><span class="tag">Lesson ${num} of ${L.length}</span><h1>${esc(l.title)}</h1>${playerHTML(u,start)}<p class="muted" id="watched">${done?"✓ Completed":linkInfo(u).auto&&p?"The lesson completes after you watch 90%.":""}</p>${start>5&&!done?`<p class="muted">You continue from ${Math.floor(start/60)}:${String(start%60).padStart(2,"0")}.</p>`:""}
  <button class="btn mint hidden" id="doneBtn">✓ Mark as done</button>${l.description?`<h3>About this lesson</h3><p style="white-space:pre-line">${esc(l.description)}</p>`:""}${l.impact?`<h3>Why it matters</h3><p style="white-space:pre-line">${esc(l.impact)}</p>`:""}
  ${p&&(l.resources||[]).some(r=>safeUrl(r.url))?`<h3>Files</h3>${l.resources.filter(r=>safeUrl(r.url)).map(r=>`<a class="resItem" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">📎 ${esc(r.title||r.name||"File")}</a>`).join("")}`:""}
  <div class="navrow">${i>0&&(p||L[i-1].free)?`<a class="btn ghost" href="#/c/${esc(id)}/l/${i}">← Previous</a>`:"<span></span>"}${p?`<a class="btn" id="nextBtn" href="#/c/${esc(id)}${i+1<L.length?"/l/"+(i+2):"/exam"}">${i+1<L.length?"Next lesson →":"Final exam →"}</a>`:""}</div></div>
  ${p&&modQuiz(c,l)?`<div class="card acc c-purple"><h2>❓ Module check: ${esc(modQuiz(c,l).m.title)}</h2><p class="muted">This is the last lesson of the module. Check what you learned.${p.quiz[modQuiz(c,l).n]!=null?` Your best score: ${p.quiz[modQuiz(c,l).n]|0}%.`:""}</p><a class="btn" href="#/c/${esc(id)}/q/${modQuiz(c,l).n}">Take the module quiz</a></div>`:""}
  ${p?`<div class="card"><h2>📝 My notes</h2><textarea id="ntT" rows="4" placeholder="Write your notes for this lesson" aria-label="My notes">${esc(notes()[lid]||"")}</textarea><div class="btns"><button class="btn ghost sm" id="ntS" data-lid="${esc(lid)}">Save notes</button><small class="muted" id="ntM">Notes stay in this browser.</small></div></div>
  <div class="card"><h2>💬 Ask about this lesson</h2><p class="muted">Your question goes privately to the trainer.</p><textarea id="qsT" rows="3" maxlength="2000" placeholder="Write your question" aria-label="Your question"></textarea><div class="btns"><button class="btn sm" id="qsS" data-id="${esc(id)}" data-n="${num}">Send question</button></div><div id="qsL">${c.owner?"":qaHTML(lid)}</div></div>`:""}
  ${p?"":`<div class="card goal"><h2>Did you like this lesson?</h2><p class="muted">Leave your WhatsApp number. We will send the course details.</p><div class="row"><input id="ldN" placeholder="Your name" maxlength="80" aria-label="Your name"><input id="ldP" placeholder="WhatsApp number" inputmode="tel" maxlength="20" aria-label="WhatsApp number"><button class="btn hot" id="ldS" data-id="${esc(id)}">Send me the details</button></div><p class="err" id="ldM"></p><p><a href="${esc(buy(c,id))}">Or message us on WhatsApp</a></p>${cat?`<a class="btn sm wa" target="_blank" rel="noopener" href="${esc(shareLink(id,cat))}">↗ Share this course on WhatsApp</a>`:""}</div>`}</div></div>`;
  if(!p){ stopVideo(); return; }
  if(c.owner) myQuestions(id,num);
  p.last=lid; const hand=$("#doneBtn"); if(!done){ let saved=Date.now(), pos=start; const finish=()=>{ markDone(id,l); hand.classList.add("hidden"); const w=$("#watched"); if(w) w.textContent="✓ Completed"; };
    hand.onclick=()=>{ finish(); lessonPage(id,num); };
    const keep=()=>{ if(pos>5&&!p.done.includes(lid)){ p.pos[lid]=Math.floor(pos); save(id); } };
    watch(u,start,tracker("lms-seen-"+mail()+"-"+id+"-"+lid,finish,x=>{ pos=x; if(Date.now()-saved>45000){ saved=Date.now(); keep(); } }),()=>hand.classList.remove("hidden"));
    const old=stopVideo; stopVideo=()=>{ keep(); old(); };
  }else stopVideo();
}
/* ---------- the public page of a trainer ---------- */
async function trainerPage(tid){
  const cat=await loadCatalog(), L=Object.keys(cat).filter(id=>cat[id].trainerId&&cat[id].trainerId===tid), c=L.length?cat[L[0]]:null;
  if(!c){ app.innerHTML='<div class="card"><h1>This trainer has no open course now</h1><p><a href="#/">See all courses</a></p></div>'; return; }
  app.innerHTML=`<p><a href="#/">← All courses</a></p><div class="card banner-top"><h1>👨‍🏫 ${esc(c.trainer)}</h1><p class="muted">${esc(c.trainerAbout)}</p></div><div class="cgrid" id="all">${L.map(id=>card(id,cat[id],`<p>${esc(cat[id].line)}</p><div><span class="tag">${cat[id].lessonCount|0} lessons</span>${cat[id].level?`<span class="tag">${esc(cat[id].level)}</span>`:""}</div><a class="btn sm mint" style="margin-top:auto" href="#/c/${esc(id)}">See lessons and details</a>`)).join("")}</div>`;
}
/* ---------- quiz and exam ---------- */
const quizHTML=qs=>qs.map((q,i)=>`<div class="qq">${i+1}. ${esc(q.q)}</div>${q.options.map((o,j)=>`<label class="opt"><input type="radio" name="q${i}" value="${j}">${esc(o)}</label>`).join("")}`).join("");
function grade(qs){ let s=0; const h=qs.map((q,i)=>{ const x=$(`input[name="q${i}"]:checked`), ok=!!x&&+x.value===+q.answer; if(ok)s++; return `<div class="qq ${ok?"ok":"bad"}">${i+1}. ${ok?"Correct":"Not quite. Correct answer: "+esc(q.options[q.answer])}</div>`; }).join(""); return {pct:pct(s,qs.length),html:`<div class="score">Score: ${s} of ${qs.length}</div>${h}`}; }
async function quizPage(id,mi){
  if(!has(id)){ location.hash="#/c/"+id; return; }
  const c=await loadCourse(id), m=c.modules[mi-1]; if(!m||!(m.quiz||[]).length){ location.hash="#/c/"+id; return; }
  app.innerHTML=`<p><a href="#/c/${esc(id)}">← ${esc(c.title)}</a></p><div class="card"><h1>Quiz: ${esc(m.title)}</h1><div id="qs">${quizHTML(m.quiz)}</div><div class="btns"><button class="btn" id="qGo">Check my answers</button></div><div id="qR" role="status"></div></div>`;
  $("#qGo").onclick=()=>{ const g=grade(m.quiz), p=progress[id]; $("#qR").innerHTML=g.html; if(!(p.quiz[mi]>=g.pct)){ p.quiz[mi]=g.pct; save(id); } };
}
async function examPage(id){
  if(!has(id)){ location.hash="#/c/"+id; return; }
  const c=await loadCourse(id), p=progress[id], ex=examOf(c), pool=poolOf(c), left=lessonsOf(c).length-doneIn(c,p);
  const back=`<p><a href="#/c/${esc(id)}">← ${esc(c.title)}</a></p>`;
  if(p.exam&&p.exam.passed&&left===0&&c.cert!==false) return certPage(id,back);
  if(!pool.length){ app.innerHTML=back+'<div class="card"><h1>No exam yet</h1><p class="muted">The trainer has not added the questions yet.</p></div>'; return; }
  if(ex.afterLessons&&left){ app.innerHTML=back+`<div class="card"><h1>Final exam</h1><p>The exam opens after all lessons. ${left} ${left===1?"lesson is":"lessons are"} left.</p><a class="btn" href="#/c/${esc(id)}/l/${nextIndex(c,p)+1}">Go to my next lesson</a></div>`; return; }
  if(p.exam&&p.exam.passed){ app.innerHTML=back+`<div class="card"><h1>🎉 Exam passed: ${p.exam.pct}%</h1><p>${left?`Finish the last ${left} lessons to get your certificate.`:"Well done!"}</p>${left?`<a class="btn" href="#/c/${esc(id)}/l/${nextIndex(c,p)+1}">Go to my next lesson</a>`:""}</div>`; return; }
  const qs=[...pool]; for(let i=qs.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [qs[i],qs[j]]=[qs[j],qs[i]]; } const set=qs.slice(0,ex.count);
  app.innerHTML=back+`<div class="card"><h1>Final exam</h1><p class="muted">${set.length} questions. You need ${ex.pass}%. You can try again.</p>${quizHTML(set)}<div class="btns"><button class="btn" id="exGo">Finish the exam</button></div><div id="exR" role="status"></div></div>`;
  $("#exGo").onclick=async()=>{ if($$("input[type=radio]:checked").length<set.length&&!confirm("Some questions have no answer. Finish anyway?")) return;
    const g=grade(set), ok=g.pct>=ex.pass; p.exam={passed:ok||!!(p.exam&&p.exam.passed),pct:Math.max(g.pct,p.exam?p.exam.pct:0),at:new Date().toISOString()}; await save(id); $("#exGo").disabled=true;
    $("#exR").innerHTML=g.html+`<div class="msg ${ok?"":"bad"}"><b>${ok?"🎉 Passed: ":"Not passed yet: "}${g.pct}%</b></div><button class="btn" id="exN">${ok?"Continue":"Try again"}</button>`; $("#exN").onclick=()=>route(); };
}
async function certPage(id,back){
  const c=await loadCourse(id), p=progress[id]; let cert=null, valid=false;
  if(p.certId){ const s=await db.collection("lmsCerts").doc(p.certId).get().catch(()=>null); if(s&&s.exists) cert=s.data(); valid=!!(cert&&cert.issued); }
  if(!cert){
    app.innerHTML=back+`<div class="card goal"><div class="medal">🏅</div><h1>You finished the course!</h1><p>Write your name as it should be on the certificate. It cannot be changed later.</p><div class="row" style="max-width:460px;margin:0 auto"><input id="cN" maxlength="100" value="${esc((student&&student.name)||user.displayName||"")}" aria-label="Your full name"><button class="btn" id="cG">Get my certificate</button></div><p class="err" id="cE"></p></div>`;
    $("#cG").onclick=async()=>{ const name=$("#cN").value.trim(); if(name.length<3){ $("#cE").textContent="Please write your full name."; return; } $("#cG").disabled=true;
      const cid="RBT-"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase().replace(/[^A-Z0-9]/g,"X");
      try{ await db.collection("lmsCerts").doc(cid).set({email:mail(),name,courseId:id,courseTitle:c.title.slice(0,120),pct:p.exam.pct|0,issued:false,at:now()}); p.certId=cid; await save(id); certPage(id,back); }catch(e){ $("#cG").disabled=false; $("#cE").textContent="Could not save the certificate. Please try again."; } };
    return;
  }
  const link=location.origin+"/lms/verify.html?id="+encodeURIComponent(p.certId), q=qrcode(0,"M"); q.addData(link); q.make();
  const d=cert.at&&cert.at.toDate?cert.at.toDate():new Date();
  const li="https://www.linkedin.com/profile/add?"+new URLSearchParams({startTask:"CERTIFICATION_NAME",name:cert.courseTitle,organizationName:"RoleBasedTraining.in",issueYear:d.getFullYear(),issueMonth:d.getMonth()+1,certId:p.certId,certUrl:link});
  app.innerHTML=`<div class="noprint">${back}<div class="msg">${valid?"✅ Verified by the trainer. Anyone can check this certificate with the QR code.":"⏳ The trainer checks your result first. After that, the QR code shows it as verified."}</div></div><div class="cert"><div class="brandline">RoleBasedTraining.in</div><div class="k">Certificate of Completion</div><p class="lead">This certifies that</p><div class="n">${esc(cert.name)}</div><p class="lead">has successfully completed</p><div class="t">${esc(cert.courseTitle)}</div><p class="muted">${lessonsOf(c).length} lessons and the final assessment</p><div class="foot"><div><b>${d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})}</b><small>Date of issue</small></div><img class="qr" alt="QR code to check this certificate" src="${q.createDataURL(4,0)}"><div><b class="sign">${esc(c.trainer||"Abhishek")}</b><small>Trainer</small></div></div><div class="cid">Certificate ID ${esc(p.certId)}</div></div><div class="btns noprint" style="justify-content:center"><button class="btn" onclick="print()">Print or save as PDF</button><a class="btn ghost" target="_blank" rel="noopener" href="${esc(li)}">Add to LinkedIn</a><a class="btn wa" target="_blank" rel="noopener" href="${esc("https://wa.me/?text="+encodeURIComponent("I completed "+cert.courseTitle+" on RoleBasedTraining.in. My certificate: "+link))}">↗ Share on WhatsApp</a><a class="btn ghost" href="${esc(link)}">Check page</a></div>`;
}
/* ---------- routing and clicks ---------- */
let turn=0;
async function route(){
  const my=++turn; stopVideo(); if(!ready) return;
  let [,a,id,b,n]=location.hash.split("/");
  if(!location.hash.startsWith("#/")){ const own=student&&(!START||has(START)); if(location.hash==="#home"||(own&&!location.hash)){ a="home"; id=START&&has(START)?START:undefined; } else if(START){ a="c"; id=START; } b=n=undefined; }   // empty or old addresses
  if(!START&&a==="c"&&id===PRESALES){ location.replace("/course/"+location.hash); return; }                  // the Presales course has one address
  const ex=$("#extra"); if(ex) ex.hidden=!(a==="c"&&id===START&&!b);
  app.innerHTML='<div class="card">Loading…</div>';
  try{ if(a==="home") await myHome(id&&decodeURIComponent(id)); else if(a==="t"&&id) await trainerPage(id); else if(a!=="c"||!id) await home(); else if(b==="l") await lessonPage(id,+n); else if(b==="q") await quizPage(id,+n); else if(b==="exam") await examPage(id); else await coursePage(id); }
  catch(e){ console.warn(e); if(my===turn&&e.code==="permission-denied") app.innerHTML='<div class="card banner-top"><h1>New courses are coming here soon</h1><p class="muted">The Presales Masterclass is open now.</p><p><a class="btn hot" href="/course/">Go to the course</a></p></div>'; else if(my===turn) app.innerHTML='<div class="card"><h1>This page could not load</h1><p>Check your internet connection and try again.</p><button class="btn" onclick="location.reload()">Try again</button></div>'; }
  if(a==="c"&&id&&courses[id]&&has(id)) setCur(id); hdr();
  scrollTo(0,0);
}
async function signIn(){ localStorage.setItem(K_CLAIM,"1"); try{ await googleSignIn(); }catch(e){ localStorage.removeItem(K_CLAIM); toast(authError(e.code||"error")); } }
$("#authBtn").onclick=async()=>{ if(!user) return signIn(); if(stopWatch)stopWatch(); stopWatch=null; stopVideo(); localStorage.removeItem(K_DEV); localStorage.removeItem(K_MINE); await auth.signOut(); location.hash="#/"; location.reload(); };
document.addEventListener("click",async e=>{
  const t=e.target.closest("button"); if(!t) return;
  if(t.dataset.signin!=null) signIn();
  if(t.id==="ldS"){ const name=$("#ldN").value.trim(), phone=$("#ldP").value.trim(), m=$("#ldM"); if(name.length<2||!/^\+?[\d ()-]{8,20}$/.test(phone)){ m.textContent="Please write your name and a correct WhatsApp number."; return; } t.disabled=true;
    try{ await db.collection("leads").add({name:name.slice(0,100),phone:phone.slice(0,20),interest:("Course: "+((catalog[t.dataset.id]||{}).title||t.dataset.id)).slice(0,100),source:"Free lesson",page:("/lms/#/c/"+t.dataset.id).slice(0,150),createdAt:now()}); t.closest(".card").innerHTML="<h2>✅ Thank you!</h2><p>We will message you on WhatsApp.</p>"; }catch(x){ t.disabled=false; m.textContent="Could not send. Please message us on WhatsApp."; } }
  if(t.id==="ntS"){ const n=notes(); n[t.dataset.lid]=$("#ntT").value; try{ localStorage.setItem(K_NOTES,JSON.stringify(n)); $("#ntM").textContent="✓ Saved in this browser"; }catch(x){ $("#ntM").textContent="This browser could not save the notes."; } return; }
  if(t.id==="qsS"){ const text=$("#qsT").value.trim(); if(!text){ toast("Please write your question."); return; } t.disabled=true;
    const own=courses[t.dataset.id]&&courses[t.dataset.id].owner;
    if(own){ try{ await db.collection("lmsRooms").doc(t.dataset.id).collection("questions").add({uid:user.uid,name:String((student&&student.name)||user.displayName||"Student").slice(0,100),lesson:+t.dataset.n,text,at:now()}); $("#qsT").value=""; toast("✓ Your question was sent to the trainer."); myQuestions(t.dataset.id,+t.dataset.n); }catch(x){ toast("Could not send. Please try again."); } t.disabled=false; return; }
    try{ await db.collection("lmsFeedback").add({type:"comment",text,rating:0,lesson:+t.dataset.n,name:((student&&student.name)||user.displayName||"").slice(0,100),email:mail(),published:false,createdAt:now(),courseId:t.dataset.id}); $("#qsT").value=""; toast("✓ Your question was sent to the trainer."); const lq=lessonId(lessonsOf(courses[t.dataset.id])[+t.dataset.n-1]), all=qaAll(); (all[lq]=all[lq]||[]).push({text,at:new Date().toLocaleDateString("en-IN"),sent:true}); try{ localStorage.setItem(K_QA,JSON.stringify(all)); }catch(y){} $("#qsL").innerHTML=qaHTML(lq); }catch(x){ toast("Could not send. Please try again."); } t.disabled=false; return; }
  if(t.id==="fbS"){ const text=$("#fbT").value.trim(); if(!text){ toast("Please write a few words."); return; } t.disabled=true;
    try{ await db.collection("lmsFeedback").add({type:"review",text,rating:+$("#fbR").value,lesson:0,name:((student&&student.name)||user.displayName||"").slice(0,100),email:mail(),published:false,createdAt:now(),courseId:t.dataset.id}); $("#fb").innerHTML="<h2>✅ Thank you for your review</h2>"; }catch(x){ t.disabled=false; toast("Could not send. Please try again."); } }
});
addEventListener("hashchange",route); addEventListener("pagehide",()=>stopVideo());
auth.onAuthStateChanged(async u=>{
  user=u; student=null; isAdmin=false; $("#authBtn").textContent=u?"Sign out":"Sign in"; $("#whoami").textContent=u?u.email:"";
  if(u){ try{ await db.collection("lmsStudents").limit(1).get(); isAdmin=true; }catch(e){} try{ const s=await db.collection("lmsStudents").doc(mail()).get(); if(s.exists&&s.data().active===true) student=s.data(); }catch(e){} if(student&&!isAdmin&&!(await oneDevice())) return; }
  $("#admLink").classList.toggle("hidden",!isAdmin); ready=true; route(); rememberMine();
  if(sessionStorage.getItem(K_KICK)){ sessionStorage.removeItem(K_KICK); toast("You were signed out because this account signed in on another device."); }
});
