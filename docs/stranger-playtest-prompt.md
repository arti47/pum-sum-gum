# Stranger playtest — the prompt for any game

Paste everything below the line into a Claude Code session in any web game project. It installs
the play bots if they are missing, saves the skill as `/stranger-playtest` in that project and
runs the first playtest. Afterwards, typing `/stranger-playtest` is enough.

Keep this file in step with `.claude/skills/stranger-playtest/`: it carries both files verbatim.
To rebuild it after changing them, ask Claude to "rebuild docs/stranger-playtest-prompt.md from
the skill".

---

Run a stranger playtest of this game: an AI player who has never played a solo RPG plays the app
from the screen alone and reports every hesitation, surprise and stuck moment.

1. If `.claude/skills/stranger-playtest/SKILL.md` does not exist in this project, create it and
   `.claude/skills/stranger-playtest/report.mjs` with exactly the contents below, and commit them.
2. Then follow that skill from step 0: install and port play-bots if it is missing (bot files need
   no asking; ask me before changing the app), write the five goals in this game's own words,
   run the stranger, build and show me the report page, turn the findings into scripted checks,
   and then ask me which findings to fix, one question at a time with your recommendation first.
3. Report progress as percentages only, with a short summary at 100%. Never change how a game
   rule behaves unless the rulebook says the app is wrong, and show me the rule and the page first.

## `.claude/skills/stranger-playtest/SKILL.md`

````markdown
---
name: stranger-playtest
description: Step B of a test run, done by a bot — an AI stranger who has never played a solo RPG plays the app from the screen alone (start a game, play the core loop once, survive a reload, finish and read the record, come back a week later), thinking aloud and noting every hesitation, surprise and stuck moment. Produces a step-by-step report page with screenshots, turns each finding into a scripted play-bots check, then asks the owner which to fix. Portable to any web game app. Use when asked for a stranger playtest, a step-B test run, "/stranger-playtest", or "would a first-timer get stuck?".
---

# Stranger playtest (step B, done by a bot)

The owner's own step-B test is: a private window, nothing saved, press only what the app offers,
and write a line every time you **hesitate**, are **surprised** or get **stuck**. This skill has
an AI stranger do exactly that, then turns what it found into checks that re-run on their own.
It works in any web game project. Nothing here is specific to one game.

## 0. Make sure play-bots is there (install if missing)

- `ls node_modules/play-bots bots/adapters 2>/dev/null`. If play-bots is missing:
  `npx --yes github:arti47/play-bots init`, `npm install`, then port it as
  `node_modules/play-bots/README.md` ("Porting to another game") says, at least far enough that
  `npx play-bots ux drive new` opens the app and `npx play-bots ux` runs. A port is bot files
  only; ask the owner before changing the app itself.
- Check the driver: `npx play-bots ux drive new --persona newbie --goal check`, `… look`,
  `… end gave-up`, then delete that test session from `bots/reports/ux-ai/`.

## 1. Write the five goals in the game's own words

Read the app's README or spec (you may; the stranger may not) and phrase the five stages below in
this game's words — what the game calls a game, a session, a scene, a turn. **Never name a button,
a tab or a screen**: the stranger must find those itself, or the test is spoiled.

| Stage | Goal, in general form |
|---|---|
| 1 · Start | From an empty app, get to the point where you are actually playing |
| 2 · Play | Do the thing the game is about, once, end to end — and act on what the app tells you |
| 3 · Interrupt | Part-way through, the page reloads. Pick up where you were |
| 4 · Finish | Bring that play to an end, then find the record of what happened and read it back |
| 5 · Return | A week later, come back and carry on |

## 2. Run the stranger

Spawn the `ux-stranger` agent (installed by play-bots) with persona **newbie** and this added to
its brief: *"You have also never played a solo RPG — one where you are the player and the
storyteller at once."* Give it the five goals in order, and these extra instructions:

- Use `interrupt reload` during stage 3 and `interrupt week` for stage 5.
- **Keep a log** as you go: after every tap, append one JSON line to
  `bots/reports/stranger/log.jsonl` with
  `{"stage":1-5,"shot":"<the SCREENSHOT path from the last look>","did":"what you tapped or typed",
  "thought":"your think","predicted":"your predict","outcome":"ok|surprise|stuck",
  "note":"what happened instead, or why stuck"}`. Write it with `echo '…' >> file` only;
  read no other file.
- At the end, after quiz, explain and critic: `end done` (or `end gave-up`), then report back as
  the agent's own instructions say.

Clear `bots/reports/stranger/` before the run. Run it in the foreground: the next steps need it.

## 3. Build the report page

`node .claude/skills/stranger-playtest/report.mjs` reads the log and the newest session in
`bots/reports/ux-ai/`, copies the screenshots beside it and writes
`bots/reports/stranger/index.html`: the five stages as chapters, every step with its picture,
the stranger's thought, what it expected and what happened. Surprises and stuck moments are
flagged and listed at the top, then come the quiz, the teach-back and the critique. Look at the
page yourself before showing it. Then make it a shareable page: an Artifact, with `files` mapping
each `shots/…` path to its file.

## 4. Turn the findings into scripted checks

For each stuck moment and real surprise, add a task to the adapter's `ux.tasks` that replays that
goal by visible label and `expect`s what the stranger needed to see. A task that fails before any
fix is fine: it is the regression check that proves the fix later. Run `npx play-bots ux
--personas newbie` and note which new tasks fail. Do not loosen a check to make it pass, and do
not add `ux.accept` unless the owner accepts the finding.

## 5. Report, then ask

Tell the owner, plainly: whether the stranger reached each stage, then every finding in order
(the screen, what it expected, what happened, the smallest change that would help), the quiz
score and the teach-back. Then **ask which to fix**, one question at a time, recommended answer
first. Change nothing in the app until they answer, and never change how a rule behaves unless
the rulebook says the app is wrong.

Commit the new tasks, `bots/history/` and the log; `bots/reports/` stays ignored.

## Using it in another game

Paste `docs/stranger-playtest-prompt.md` into a session in that project. It installs play-bots if
it is missing, saves this skill there and runs it. After that, typing `/stranger-playtest` is
enough.
````

## `.claude/skills/stranger-playtest/report.mjs`

````js
// Builds the stranger playtest page from bots/reports/stranger/log.jsonl and the newest
// session in bots/reports/ux-ai/. Game-agnostic: run from any project root.
//   node .claude/skills/stranger-playtest/report.mjs [--title "…"]
import fs from "fs";
import path from "path";

const root = process.cwd();
const out = path.join(root, "bots/reports/stranger");
const logFile = path.join(out, "log.jsonl");
if (!fs.existsSync(logFile)) { console.error("No log at " + logFile); process.exit(1); }
const ti = process.argv.indexOf("--title");
const title = ti > 0 ? process.argv[ti + 1] : "A stranger plays";

const steps = fs.readFileSync(logFile, "utf8").split("\n").filter((l) => l.trim()).flatMap((l) => {
  try { return [JSON.parse(l)]; } catch { return []; }
});
const aiDir = path.join(root, "bots/reports/ux-ai");
const sessions = fs.existsSync(aiDir) ? fs.readdirSync(aiDir).filter((f) => f.endsWith(".json")).sort() : [];
const session = sessions.length ? JSON.parse(fs.readFileSync(path.join(aiDir, sessions.at(-1)), "utf8")) : {};

fs.mkdirSync(path.join(out, "shots"), { recursive: true });
steps.forEach((s, i) => {
  s.n = i + 1;
  const src = s.shot && (path.isAbsolute(s.shot) ? s.shot : path.join(root, s.shot));
  if (src && fs.existsSync(src)) {
    const name = `s${String(s.n).padStart(3, "0")}${path.extname(src)}`;
    fs.copyFileSync(src, path.join(out, "shots", name));
    s.img = "shots/" + name;
  }
});

const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const STAGES = { 1: "Start", 2: "Play", 3: "Interrupt", 4: "Finish", 5: "Return" };
const flagged = steps.filter((s) => s.outcome === "surprise" || s.outcome === "stuck");
const badge = (o) => o === "stuck" ? '<b class="tag stuck">Stuck</b>' : o === "surprise" ? '<b class="tag surprise">Surprise</b>' : '<b class="tag ok">As expected</b>';

const stepHtml = (s) => `<article class="step ${esc(s.outcome)}" id="s${s.n}">
  ${s.img ? `<img src="${s.img}" alt="Screen at step ${s.n}" loading="lazy">` : '<div class="noimg">no picture</div>'}
  <div class="body"><p class="k">Step ${s.n} ${badge(s.outcome)}</p>
  <h3>${esc(s.did)}</h3>
  ${s.thought ? `<p><span class="l">Thinking</span> ${esc(s.thought)}</p>` : ""}
  ${s.predicted ? `<p><span class="l">Expected</span> ${esc(s.predicted)}</p>` : ""}
  ${s.note ? `<p class="note"><span class="l">${s.outcome === "stuck" ? "Why stuck" : "What happened"}</span> ${esc(s.note)}</p>` : ""}
  </div></article>`;

const chapters = Object.entries(STAGES).map(([k, name]) => {
  const list = steps.filter((s) => String(s.stage) === k);
  if (!list.length) return "";
  return `<section class="ch" id="stage-${k}"><h2>${k} · ${name}</h2>${list.map(stepHtml).join("")}</section>`;
}).join("");

const qa = session.quiz && (session.quiz.answers || session.quiz.questions);
const quiz = Array.isArray(qa)
  ? `<p>Marked by the driver: ${session.quiz.right ?? "?"} of ${session.quiz.total ?? qa.length}.</p><ol>${qa.map((q) => `<li><b>${esc(q.q || q.question)}</b><br>${esc(q.a || q.answer || "—")}${q.truth ? ` <small>(the app said: ${esc(q.truth)})</small>` : ""}${q.right === true ? " ✓" : q.right === false ? " ✗" : ""}</li>`).join("")}</ol>`
  : session.quiz ? `<pre>${esc(JSON.stringify(session.quiz, null, 1))}</pre>` : "<p>No quiz taken.</p>";
const critique = (session.critique || []).map((c) => `<li><b>${esc(c.screen || "")}</b> ${esc(c.text || c)}</li>`).join("");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{color-scheme:light dark;--bg:light-dark(#f4f1ea,#15171c);--card:light-dark(#fffdf8,#20232a);--ink:light-dark(#1d2230,#ece7dc);--ink2:light-dark(#4b5368,#b9b2a4);--rule:light-dark(#ddd5c4,#343844);--ok:light-dark(#2f6b4f,#7fc9a4);--sur:light-dark(#8a4b0d,#e8a35b);--stk:light-dark(#a3242d,#f08a8f)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Georgia,serif}
header,main{max-width:980px;margin:0 auto;padding:16px}h1{font-size:clamp(26px,5vw,40px);margin:.4em 0 .2em}
.lede{color:var(--ink2);max-width:65ch}.sum{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.sum span{background:var(--card);border:1px solid var(--rule);border-radius:999px;padding:4px 12px;font:600 14px system-ui,sans-serif}
.box{background:var(--card);border:1px solid var(--rule);border-radius:12px;padding:16px;margin:16px 0}
.box h2{margin-top:0}.box li{margin:.4em 0}a{color:inherit}
.step{display:grid;grid-template-columns:minmax(0,200px) minmax(0,1fr);background:var(--card);border:1px solid var(--rule);border-left:5px solid var(--ok);border-radius:12px;overflow:hidden;margin:12px 0}
.step.surprise{border-left-color:var(--sur)}.step.stuck{border-left-color:var(--stk)}
.step img{width:100%;max-height:360px;object-fit:cover;object-position:top;display:block;border-right:1px solid var(--rule)}
.noimg{display:grid;place-items:center;color:var(--ink2);font:14px system-ui}
.body{padding:12px 16px}.body h3{margin:.1em 0 .4em;font-size:18px}.body p{margin:.3em 0;color:var(--ink2)}
.k{font:600 13px system-ui,sans-serif}.l{font:700 12px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.04em;color:var(--ink);margin-right:6px}
.note{color:var(--ink)!important}.tag{font:700 12px system-ui;border-radius:999px;padding:2px 8px;margin-left:6px;color:var(--card)}
.tag.ok{background:var(--ok)}.tag.surprise{background:var(--sur)}.tag.stuck{background:var(--stk)}
.ch h2{margin-top:32px;border-bottom:1px solid var(--rule);padding-bottom:4px}
@media(max-width:560px){.step{grid-template-columns:1fr}.step img{border-right:0;border-bottom:1px solid var(--rule);max-height:420px}}
</style></head><body>
<header><p class="k">Stranger playtest · ${esc(session.persona || "newbie")}</p><h1>${esc(title)}</h1>
<p class="lede">An AI player who has never played a solo RPG used the app from the screen alone, thinking aloud before every tap. Green steps went as it expected; orange surprised it; red is where it got stuck.</p>
<div class="sum"><span>${steps.length} steps</span><span>${steps.filter((s) => s.outcome === "surprise").length} surprises</span><span>${steps.filter((s) => s.outcome === "stuck").length} stuck</span><span>${session.done ? "Reached the goal" : "Did not finish"}</span></div></header>
<main>
<div class="box"><h2>Where it hesitated</h2>${flagged.length ? `<ol>${flagged.map((s) => `<li><a href="#s${s.n}">Step ${s.n}</a> · ${esc(STAGES[s.stage] || "")} — ${esc(s.note || s.did)}</li>`).join("")}</ol>` : "<p>Nowhere: every tap did what it expected.</p>"}</div>
${chapters}
<div class="box"><h2>What the app taught it (quiz)</h2>${quiz}</div>
<div class="box"><h2>How it would explain the game to a friend</h2><p>${esc(session.teachBack || "—")}</p></div>
${critique ? `<div class="box"><h2>Its critique of the hardest screens</h2><ul>${critique}</ul></div>` : ""}
</main></body></html>`;

fs.writeFileSync(path.join(out, "index.html"), html);
console.log(`stranger report: ${steps.length} steps, ${flagged.length} flagged → ${path.relative(root, path.join(out, "index.html"))}`);
````
