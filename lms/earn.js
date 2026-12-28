/* Central admin: "My earning" is the part of each trainer course sale that stays with the admin.
   It reads the sales that trainers.js has loaded from Firebase (lmsSales). It stores nothing of its own. */
"use strict";
const saleAmt=s=>Math.max(0,Math.round(+s.amount||0)), saleTrainer=s=>Math.round(saleAmt(s)*int(s.share,0,100,0)/100), saleMine=s=>saleAmt(s)-saleTrainer(s);
const saleDate=s=>s.at&&s.at.toDate?s.at.toDate():null, monthName=d=>d?d.toLocaleDateString("en-IN",{month:"long",year:"numeric"}):"No date";
function myEarnPage(){
  if(!newRules){ app.innerHTML=needRules; return; }
  const sum=(f,L)=>(L||sales).reduce((a,s)=>a+f(s),0), nowMonth=monthName(new Date()), months={};
  sales.forEach(s=>{ const m=monthName(saleDate(s)); (months[m]=months[m]||[]).push(s); });
  app.innerHTML=`<div class="tilez"><div><b>${money(sum(saleMine))}</b>My earning</div><div><b>${money(sum(saleMine,months[nowMonth]||[]))}</b>My earning this month</div><div><b>${money(sum(saleAmt))}</b>Received from students</div><div><b>${money(sum(saleTrainer))}</b>Share of trainers</div><div><b>${money(sum(saleTrainer,sales.filter(s=>!s.paid)))}</b>Still to send to trainers</div></div>
  <div class="card acc c-teal"><h2>💵 My earning by month</h2><p class="muted">Only sales of trainer courses are counted here. Fees of your own courses are not in this page.</p>${sales.length?`<table class="tb"><thead><tr><th>Month</th><th class="n">Sales</th><th class="n">Received</th><th class="n">My earning</th></tr></thead><tbody>${Object.keys(months).map(m=>`<tr><td>${esc(m)}</td><td class="n">${months[m].length}</td><td class="n">${money(sum(saleAmt,months[m]))}</td><td class="n"><b>${money(sum(saleMine,months[m]))}</b></td></tr>`).join("")}</tbody></table>`:"<p>No sale yet.</p>"}</div>
  <div class="card acc c-amber"><h2>Each sale</h2>${sales.map(s=>{const d=saleDate(s);return `<div class="srow" data-earn="${esc(s.id)}" style="border-left-color:#0d9488"><div class="row"><div style="flex:1;min-width:200px"><b>${esc(s.who)}</b><br><small class="muted">${esc(s.courseTitle)} · by ${esc(nameOf(s.owner))}${d?" · "+d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):""}</small><br><small>Paid ${money(saleAmt(s))} · Trainer ${money(saleTrainer(s))} (${int(s.share,0,100,0)}%, ${s.paid?"sent":"not sent yet"})</small></div><b style="font-size:1.15rem">${money(saleMine(s))}</b><button class="btn sm ghost del" data-saledel="${esc(s.id)}">Remove the sale</button></div></div>`}).join("")||"<p>No sale yet.</p>"}<p class="muted">Remove only a wrong entry or a test. It also goes away from the earnings of the trainer. The course of the student stays open.</p></div>`;
}
SCREENS.myearn=myEarnPage;
document.addEventListener("click",async e=>{
  const b=e.target.closest("button"); if(!b||!b.dataset.saledel) return;
  const s=sales.find(x=>x.id===b.dataset.saledel); if(!s) return;
  if(!confirm("Remove this sale for ever? "+s.who+", "+money(saleAmt(s))+(s.paid?". The share was marked as sent to the trainer.":"."))) return;
  b.disabled=true;
  try{ await db.collection("lmsSales").doc(s.id).delete(); await load(); myEarnPage(); toast("The sale is removed."); }
  catch(x){ console.warn(x); b.disabled=false; toast("It did not work. Please try again."); }
});
