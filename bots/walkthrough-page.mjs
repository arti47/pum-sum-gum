// Builds the published walkthrough page from the bots' full playthrough
// (bots/reports/walkthrough/walkthrough.json + shots/). Run: node bots/walkthrough-page.mjs
// The page carries the data inline; the screenshots are published beside it as shots/*.jpg.
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "reports/walkthrough");
const w = JSON.parse(readFileSync(path.join(dir, "walkthrough.json"), "utf8"));

const steps = w.steps.map((s) => ({ n: s.n, ch: s.chapter, shot: s.shot, t: s.title, story: s.story || "", dice: s.dice || "", rules: s.rules || [], ok: s.ok !== false }));
const rules = w.rules.map((r) => ({ id: r.id, rule: r.rule, cite: r.cite, status: r.status, steps: steps.filter((s) => s.rules.includes(r.id)).map((s) => s.n) }));
const cov = (w.coverage && w.coverage.files) || [];
const ran = cov.reduce((a, f) => a + f.ran, 0), all = cov.reduce((a, f) => a + f.all, 0);
const scopes = new Set(steps.map((s) => s.ch)).size;
const data = { chapters: w.chapters, steps, rules, ran, all, seed: w.seed, at: w.at, journal: (w.journal || []).length };
const json = JSON.stringify(data).replace(/</g, "\\u003c");

const html = `<title>Unfolding Machines playthrough</title>
<meta name="claude:search" content="A step-by-step walkthrough of one complete solo game played by a bot in the Unfolding Machines app, a play aid for the Plot, Scene and Game Unfolding Machines. Each step shows a phone screenshot, what was pressed, the dice rolled and the rule from the books it used, with a checklist of every rule at the end. Looks like a green card table with cream cards.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IM+Fell+English&family=Inter:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;
--felt:light-dark(#1c4f34,#123825);--felt-hi:light-dark(#2a6a46,#1d4f33);--felt-ink:#f4eedb;--felt-ink2:#cfdcc9;
--card:light-dark(#fbf6e8,#232730);--card2:light-dark(#f1e9d4,#1b1f27);--ink:light-dark(#1d2230,#ece5d6);--ink2:light-dark(#454e66,#c3bba9);
--rule:light-dark(#d8cdb1,#3b4150);--accent:light-dark(#a8452a,#f4875f);--brass:#d8b15e;--rim:#5b3a20;--sum:light-dark(#26625e,#6cc3b9)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse at 50% 0,var(--felt-hi),var(--felt) 60%) fixed,var(--felt);color:var(--felt-ink);font:16px/1.55 "Source Serif 4",Georgia,serif;overflow-x:clip}
.band{padding-block:clamp(28px,4vw,64px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1240px;margin:0 auto}
h1,h2,h3{font-family:"IM Fell English",Georgia,serif;font-weight:400;line-height:1.05;margin:0}
h1{font-size:clamp(36px,6vw,56px)}h2{font-size:clamp(28px,4vw,40px)}h3{font-size:22px}
.hero{margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 3rem);background:linear-gradient(#2a1a0e,#5b3a20 2px,transparent 2px),radial-gradient(ellipse at 30% 20%,var(--felt-hi),var(--felt) 70%)}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:clamp(20px,4vw,56px);align-items:center}
.lede{font-size:18px;color:var(--felt-ink2);max-width:60ch;margin:16px 0 24px}
.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
.fig{background:rgba(0,0,0,.18);border:1px solid rgba(244,238,219,.2);border-radius:12px;padding:12px 14px}
.fig b{display:block;font:700 30px/1.1 Inter,system-ui,sans-serif;color:var(--brass)}
.fig span{font:13px/1.3 Inter,system-ui,sans-serif;color:var(--felt-ink2)}
.fan{position:relative;overflow:hidden;padding:20px;height:clamp(360px,52vw,560px)}
.fan img{position:absolute;top:28px;left:50%;width:min(46%,250px);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.45);border:6px solid #f4eedb}
.fan img:nth-child(1){transform:translateX(-115%) rotate(-9deg) translateY(30px)}
.fan img:nth-child(2){transform:translateX(-50%);z-index:2}
.fan img:nth-child(3){transform:translateX(15%) rotate(9deg) translateY(30px)}
nav.scroll{display:flex;gap:8px;overflow-x:auto;padding:12px max(5vw,16px);background:#3d2716;position:sticky;top:0;z-index:5;border-block:1px solid #7b5130}
nav.scroll a{flex:none;font:600 13px/1 Inter,system-ui,sans-serif;color:#f6e8cc;text-decoration:none;padding:10px 12px;border-radius:999px;border:1px solid #7b5130;min-height:36px;display:flex;align-items:center}
nav.scroll a:hover,nav.scroll a:focus-visible{background:#5b3a20;outline:2px solid var(--brass)}
html{scroll-padding-top:72px}
.ch{margin-top:clamp(28px,4vw,48px)}
.ch-head{display:flex;gap:16px;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid rgba(244,238,219,.25);padding-bottom:12px;margin-bottom:20px}
.ch-head p{margin:0;color:var(--felt-ink2);flex:1 1 320px}
.steps{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:18px}
.step{background:var(--card);color:var(--ink);border-radius:14px;box-shadow:0 10px 24px rgba(0,0,0,.3);display:grid;grid-template-columns:minmax(0,190px) minmax(0,1fr);overflow:hidden}
.step img{width:100%;height:100%;max-height:420px;object-fit:cover;object-position:top;display:block;background:var(--card2);cursor:zoom-in;border-right:1px solid var(--rule)}
.step .tx{padding:14px 16px 16px}
.n{font:700 12px/1 Inter,system-ui,sans-serif;color:var(--accent);margin-bottom:6px}
.step h3{margin-bottom:8px;color:var(--ink)}
.step p{margin:0 0 10px;color:var(--ink2);font-size:15px}
.dice{font:13px/1.45 Inter,system-ui,sans-serif;background:var(--card2);border-left:3px solid var(--accent);padding:8px 10px;border-radius:0 8px 8px 0;margin:0 0 10px;color:var(--ink)}
.dice::before{content:"Dice  ";font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font:600 12px/1.25 Inter,system-ui,sans-serif;border:1px solid var(--rule);border-radius:999px;padding:5px 9px;color:var(--ink);background:transparent;text-decoration:none}
.chip small{font-weight:400;color:var(--ink2)}
@media(max-width:560px){.step{grid-template-columns:1fr}.step img{max-height:360px;border-right:0;border-bottom:1px solid var(--rule)}.hero .wrap{grid-template-columns:1fr}}
.sheet{background:var(--card);color:var(--ink);border-radius:16px;padding:clamp(16px,3vw,32px);box-shadow:0 14px 30px rgba(0,0,0,.35)}
.sheet h2{color:var(--ink);margin-bottom:6px}.sheet>p{color:var(--ink2);margin:0 0 18px;max-width:70ch}
.tbl{overflow-x:auto}
table{border-collapse:collapse;width:100%;font:14px/1.4 Inter,system-ui,sans-serif}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--rule);vertical-align:top}
th{font-weight:700;color:var(--ink2);font-size:13px}
td.ok{color:var(--sum);font-weight:700;white-space:nowrap}
td a{color:var(--accent)}
.bar{height:10px;border-radius:5px;background:var(--card2);overflow:hidden;margin:6px 0 2px}.bar i{display:block;height:100%;background:var(--sum)}
dialog{border:0;padding:0;background:transparent;max-width:min(96vw,460px)}dialog::backdrop{background:rgba(0,0,0,.75)}
dialog img{width:100%;border-radius:12px;display:block}
dialog button{position:absolute;top:8px;right:8px;min-width:44px;min-height:44px;border-radius:999px;border:0;background:#f4eedb;color:#1d2230;font:700 18px Inter,sans-serif;cursor:pointer}
footer{color:var(--felt-ink2);font:13px/1.5 Inter,system-ui,sans-serif}
@media(max-width:600px){table{font-size:13px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px}.stack td{display:flow-root;border:0;padding:3px 0;padding-inline-start:8em;text-align:start}.stack td::before{content:attr(data-l);float:inline-start;width:7.5em;margin-inline-start:-8em;white-space:normal;color:var(--ink2)}.stack td:empty{display:none}}
</style>
<script>new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true})</script>

<header class="band hero"><div class="wrap">
  <div>
    <h1>One whole solo game, played by a bot</h1>
    <p class="lede">A play-bots run through Unfolding Machines, from an empty app to a written ending: one game, four storylines on four kinds of plot sheet, the fiction rolled with GUM. Every function and every rule the app automates is used at least once, and every roll is re-checked against the books by a referee that reads the same tables.</p>
    <div class="figs" id="figs"></div>
  </div>
  <div class="fan" id="fan" aria-hidden="true"></div>
</div></header>
<nav class="scroll" id="toc" aria-label="Chapters"></nav>
<main class="band"><div class="wrap" id="chapters"></div>
<div class="wrap ch" id="checklist"></div></main>
<footer class="band"><div class="wrap" id="foot"></div></footer>
<dialog id="zoom"><button type="button" id="zx" aria-label="Close">×</button><img id="zimg" alt=""></dialog>
<script type="application/json" id="data">${json}</script>
<script>{
const D=JSON.parse(document.getElementById('data').textContent);
const esc=(s)=>String(s).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=Object.fromEntries(D.rules.map((r)=>[r.id,r]));
const slug=(t)=>'ch-'+t.split(' ')[0];
const checked=D.rules.filter((r)=>r.status==='checked').length;
document.getElementById('figs').innerHTML=[[D.steps.length,'steps, each on screen'],[D.chapters.length,'chapters'],[D.rules.length,'rules used, '+checked+' re-checked by the referee'],[Math.round(100*D.ran/D.all)+'%','of the app\\'s functions ran ('+D.ran+' of '+D.all+')']].map(([b,s])=>'<div class="fig"><b>'+esc(b)+'</b><span>'+esc(s)+'</span></div>').join('');
const pick=[D.steps.find((s)=>/track/i.test(s.t))||D.steps[20],D.steps[Math.floor(D.steps.length/3)],D.steps.find((s)=>/end|seal|resolv/i.test(s.t))||D.steps[40]];
document.getElementById('fan').innerHTML=pick.map((s)=>'<img src="shots/'+esc(s.shot)+'" alt="">').join('');
document.getElementById('toc').innerHTML=D.chapters.map((c)=>'<a href="#'+slug(c.title)+'">'+esc(c.title)+'</a>').join('')+'<a href="#rules">Rules checklist</a>';
document.getElementById('chapters').innerHTML=D.chapters.map((c)=>{
  const st=D.steps.filter((s)=>s.ch===c.title);
  return '<section class="ch" id="'+slug(c.title)+'"><div class="ch-head"><h2>'+esc(c.title)+'</h2><p>'+esc(c.intro||'')+'</p></div><div class="steps">'+st.map((s)=>
    '<article class="step" id="s'+s.n+'"><img loading="lazy" src="shots/'+esc(s.shot)+'" alt="Screen after: '+esc(s.t)+'" data-z="'+esc(s.shot)+'"><div class="tx"><div class="n">Step '+s.n+'</div><h3>'+esc(s.t)+'</h3>'+
    (s.story?'<p>'+esc(s.story)+'</p>':'')+(s.dice?'<div class="dice">'+esc(s.dice)+'</div>':'')+
    (s.rules.length?'<div class="chips">'+s.rules.map((id)=>{const r=R[id];return r?'<a class="chip" href="#r-'+esc(id)+'">'+esc(r.rule.split(':')[0])+' <small>'+esc(r.cite)+'</small></a>':''}).join('')+'</div>':'')+
    '</div></article>').join('')+'</div></section>'}).join('');
document.getElementById('checklist').innerHTML='<section class="sheet" id="rules"><h2>Every rule, and where it was used</h2><p>The rules the app automates, each cited to its book and page. <b>Re-checked</b> means the bot\\'s referee re-derived the result from the data files and the book\\'s procedure and it matched; <b>shown</b> means the step was played and looked at, with nothing to compute.</p>'+
 '<div class="bar" aria-hidden="true"><i style="width:'+(100*checked/D.rules.length)+'%"></i></div><p style="font:13px Inter,sans-serif;color:var(--ink2);margin:0 0 14px">'+checked+' of '+D.rules.length+' re-checked · '+(D.rules.length-checked)+' shown</p>'+
 '<div class="tbl"><table class="stack"><thead><tr><th>Rule</th><th>Book and page</th><th>Result</th><th>Steps</th></tr></thead><tbody>'+
 D.rules.map((r)=>'<tr id="r-'+esc(r.id)+'"><td>'+esc(r.rule)+'</td><td>'+esc(r.cite)+'</td><td class="ok">'+(r.status==='checked'?'✓ Re-checked':'✓ Shown')+'</td><td>'+(r.steps.length?r.steps.map((n)=>'<a href="#s'+n+'">'+n+'</a>').join(', '):'—')+'</td></tr>').join('')+'</tbody></table></div></section>';
document.getElementById('foot').innerHTML='<p>Played by play-bots 1.7.0 with seed '+esc(D.seed)+', '+D.journal+' journal entries written. Unfolding Machines is a play aid for the Plot Unfolding Machine v9.0, the Scene Unfolding Machine v8.0 Rev2 and the Game Unfolding Machine v2.2 by JeansenVaars; table text quoted here is theirs, CC BY-NC-SA.</p>';
const dlg=document.getElementById('zoom'),zi=document.getElementById('zimg');
document.addEventListener('click',(e)=>{const z=e.target.closest('[data-z]');if(z){zi.src='shots/'+z.dataset.z;zi.alt=z.alt;dlg.showModal();}});
document.getElementById('zx').onclick=()=>dlg.close();dlg.addEventListener('click',(e)=>{if(e.target===dlg)dlg.close();});
}</script>
`;
writeFileSync(path.join(dir, "index.html"), html);
console.log(`walkthrough page: ${steps.length} steps, ${rules.length} rules → ${path.join(dir, "index.html")}`);
