/* Shared by the student page, the admin page and the certificate check. */
"use strict";
firebase.initializeApp({apiKey:"AIzaSyAk8wNJQIszCoXoJN2sfy2__BCCIAK230E",authDomain:"rolebasedtraining-7a27e.firebaseapp.com",projectId:"rolebasedtraining-7a27e"});
const auth=firebase.auth(), db=firebase.firestore();
const PRESALES="presales-final", WA="918756680477", SITE="https://rolebasedtraining.in";
const $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const now=()=>firebase.firestore.FieldValue.serverTimestamp();
const waLink=(text,to)=>"https://wa.me/"+(to||WA)+"?text="+encodeURIComponent(text);
const safeUrl=u=>/^https:\/\//i.test(String(u||"").trim())?String(u).trim():"";
const slugOf=t=>String(t||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60);
const COVERS=[["linear-gradient(135deg,#09243b,#14507a)","🏢"],["linear-gradient(135deg,#065f46,#0d9488)","☁️"],["linear-gradient(135deg,#5b21b6,#8b5cf6)","🧠"],["linear-gradient(135deg,#9a3412,#c2570c)","🛠️"],["linear-gradient(135deg,#be185d,#d6336c)","🔐"]];
const cover=c=>COVERS[(c&&c.cover)|0]||COVERS[0];

/* What a lesson link is, and how the lesson completes. */
function linkInfo(url){
  const u=safeUrl(url); if(!u) return {kind:"none",auto:false,text:"Paste a link that starts with https://"};
  let m=u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/);
  if(m) return {kind:"youtube",id:m[1],auto:true,text:"▶ YouTube. Completes by itself after 90% is watched"};
  m=u.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if(m) return {kind:"vimeo",id:m[1],hash:m[2]||"",auto:true,text:"▶ Vimeo. Completes by itself after 90% is watched"};
  if(/\.(mp4|webm|m4v)(\?|#|$)/i.test(u)) return {kind:"file",auto:true,text:"▶ Video file. Completes by itself after 90% is watched"};
  m=u.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if(m) return {kind:"drive",id:m[1],auto:false,text:'📎 Google Drive. Student presses "Mark as done"'};
  return {kind:"link",auto:false,text:/\.(pdf|docx?|xlsx?|pptx?|csv)(\?|$)|onedrive|sharepoint|docs\.google/i.test(u)?'📎 File. Student presses "Mark as done"':'🔗 Other link. Student presses "Mark as done"'};
}
/* The first course stores only a YouTube id; newer lessons store a link and their own id. */
const lessonUrl=l=>l.url||(l.youtubeId?"https://youtu.be/"+l.youtubeId:"");
const lessonId=l=>l.id||l.youtubeId||"";
const lessonsOf=c=>(c.modules||[]).flatMap(m=>m.lessons||[]);
const poolOf=c=>(c.modules||[]).flatMap(m=>m.quiz||[]);
const examOf=c=>({count:10,pass:70,afterLessons:false,...(c.exam||{})});

/* A WhatsApp message to share a course that everyone can see. */
const courseLink=id=>SITE+(id===PRESALES?"/course/":"/lms/#/c/"+encodeURIComponent(id));
const shareLink=(id,c)=>{ const free=(c.modules||[]).some(m=>(m.lessons||[]).some(l=>l.free)), n=c.lessonCount||lessonsOf(c).length;
  return "https://wa.me/?text="+encodeURIComponent("*"+(c.title||id)+"*\n"+(c.line?c.line+"\n":"")+"\n"+n+(n===1?" lesson":" lessons")+(c.cert!==false?", exam and certificate":"")+(free?". The first lesson is free.":".")+"\n\n"+courseLink(id)); };
/* The public part of a course: no private links, no answers. */
const isPublic=(id,c)=>!!c&&(c.public===true||id===PRESALES);   // other courses are seen only by their students
function catalogOf(c){
  return {public:true,trainerId:c.owner||"",trainerAbout:c.trainerAbout||"",title:c.title||"",line:c.line||"",who:c.who||"",level:c.level||"",trainer:c.trainer||"",lang:c.lang||"",learn:c.learn||[],cover:c.cover|0,live:c.live||"",wa:c.wa||"",price:c.price||"",order:c.order||"open",cert:c.cert!==false,
    lessonCount:lessonsOf(c).length,questionCount:poolOf(c).length,exam:examOf(c),
    modules:(c.modules||[]).map(m=>({title:m.title||"",lessons:(m.lessons||[]).map(l=>l.free?{title:l.title||"",free:true,url:lessonUrl(l),description:l.description||""}:{title:l.title||"",free:false})}))};
}
const pct=(n,t)=>t?Math.round(n/t*100):0;
const weekKey=(d=new Date())=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0")};
const cleanPhone=p=>{let d=String(p||"").replace(/\D/g,"");if(d.length===10)d="91"+d;return d};
let toastT;function toast(s){let t=$("#toast");if(!t){t=document.createElement("div");t.id="toast";t.setAttribute("role","status");document.body.append(t)}t.textContent=s;t.className="on";clearTimeout(toastT);toastT=setTimeout(()=>t.className="",3500)}
function googleSignIn(){const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account"});return auth.signInWithPopup(p)}
const authError=c=>c==="auth/popup-blocked"?"Your browser blocked the Google window. Allow pop-ups for this site and try again.":c==="auth/popup-closed-by-user"?"The Google window closed before sign-in finished. Please try again.":"Sign-in failed. Please try again. ("+c+")";
