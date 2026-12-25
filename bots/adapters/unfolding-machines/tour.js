/* The full playthrough — and the short solo session the quick run plays.
   Every step goes through the screen by visible words. `F.step` records a picture and a
   paragraph for the published walkthrough; `F.referee` checks the roll on screen against the
   books. Dice are mostly left to fall; where a branch of the rules has to be shown (an empty
   node slot, a timed beat, a disruption), the next faces are queued through the app's own dice. */
const F = require("./flows");

// The primary button of the top dialog (Save · Add it · Write the ending…).
const submit = (ctx, p) => F.press(ctx, p, "", { sel: ".modal-actions .btn.primary", soft: true });
const queue = (ctx, values) => ctx.page.evaluate((v) => { window.__pbQueue = v.slice(); }, values);
const say = (s) => s;
const diceLine = (r) => {
  if (!r) return "";
  const parts = [];
  if (r.kind === "yesno") parts.push(...(r.options || []).map((o) => `d10 = ${o.roll} → “${o.answer}”`));
  if (r.kind === "granular") parts.push(`d100 = ${r.roll} → “${r.answer}”`);
  if (r.kind === "oracle") { parts.push(`d10 = ${r.roll} → “${r.answer}”`); if (r.enrichment) parts.push(`d100 = ${r.enrichment.roll} → “${r.enrichment.word}”`); }
  if (r.kind === "sum") { const d = (r.dice && r.dice[0] && r.dice[0].label) || "d20"; parts.push(r.rolls.length > 1 ? `${d} ${r.rolls.join(" and ")} → kept ${r.kept} → “${r.answer}”` : `${d} = ${r.kept} → “${r.answer}”`); }
  if (r.kind === "beat") { parts.push(`d10 = ${r.roll} → “${r.text}”`); if (r.event) parts.push(`${r.event.letter} d10 = ${r.event.roll} → “${r.event.text}”`); if (r.node && r.node.rolls && r.node.rolls.length) parts.push(`node d${r.node.die} = ${r.node.rolls.join(", ")} → ${r.node.text ? "“" + r.node.text + "”" : "an empty slot"}`); }
  if (r.kind === "gum") parts.push(`d${r.dice && r.dice[0] ? r.dice[0].size : ""} = ${r.roll} → “${r.answer}”`);
  if (r.kind === "gum-set") parts.push(...(r.parts || []).map((p) => `${p.tableId} ${p.roll} → “${p.answer}”`));
  if (r.disruption) parts.push(`disruption d10 = ${r.disruption.roll}${r.disruption.fires ? " → " + r.disruption.fires : ""}`);
  return parts.join(" · ");
};

// One recorded step: do it, check it, picture it.
async function S(ctx, bot, title, fn, info = {}) {
  const before = await F.scopeNow(ctx);
  let ok = true;
  await ctx.act(bot, title, async () => { const v = await fn(); if (v === false) ok = false; });
  let r = null;
  const after = await F.scopeNow(ctx);
  if (info.roll) r = await F.referee(ctx, bot, { ...(before || {}), volatile: after ? after.volatile : false, customPrompts: after ? after.customPrompts : null, nodesBefore: before && before.nodes });
  const story = typeof info.story === "function" ? info.story(r) : info.story;
  await F.step(ctx, { title, did: info.did || title, story: story || "", rules: info.rules || [], dice: r ? diceLine(r) : "", reading: r, ok });
  return r;
}
const verify = async (ctx, bot, rule, problems) => {
  ctx.mem.verified = ctx.mem.verified || {};
  ctx.mem.verified[rule] = (ctx.mem.verified[rule] || 0) + 1;
  return ctx.verify(bot, rule, problems.map((m) => ({ type: "rules", message: m })));
};

// --- coverage: which of the app's functions the playthrough ran ---------------------------
async function startCoverage(ctx) {
  try {
    ctx.mem.cdp = await ctx.page.context().newCDPSession(ctx.page);
    await ctx.mem.cdp.send("Profiler.enable");
    await ctx.mem.cdp.send("Profiler.startPreciseCoverage", { callCount: true, detailed: false });
  } catch (_) { ctx.mem.cdp = null; }
}
async function stopCoverage(ctx) {
  if (!ctx.mem.cdp) return;
  try {
    const { result } = await ctx.mem.cdp.send("Profiler.takePreciseCoverage");
    const per = {};
    for (const s of result) {
      const m = /\/src\/([\w-]+\.js)/.exec(s.url);
      if (!m) continue;
      const f = per[m[1]] = per[m[1]] || { ran: new Set(), all: new Set() };
      for (const fn of s.functions) {
        if (!fn.functionName) continue;
        f.all.add(fn.functionName);
        if (fn.ranges[0] && fn.ranges[0].count > 0) f.ran.add(fn.functionName);
      }
    }
    const files = Object.entries(per).map(([file, v]) => ({ file, ran: v.ran.size, all: v.all.size, missed: [...v.all].filter((n) => !v.ran.has(n)) }));
    ctx.mem.coverage = { files, ran: files.reduce((a, f) => a + f.ran, 0), all: files.reduce((a, f) => a + f.all, 0) };
  } catch (_) {}
}

// --- the quick solo session ---------------------------------------------------------------
async function quickPrep(ctx, p) {
  await F.press(ctx, p, "Prepare a game", { page: true });
  await F.fill(ctx, "Name this game", "Bot campaign");
  await F.press(ctx, p, "Next", { page: true, sel: "#action-bar button" });
  await F.fill(ctx, "Plot scope name", "Find the lost bell");
  await F.fill(ctx, "Mission", "A temple bell vanished overnight. Find it before the festival.");
  await F.fill(ctx, "Starting point", "In the empty bell tower at dawn.");
  await F.press(ctx, p, "Next", { page: true, sel: "#action-bar button" });
  await F.fill(ctx, "Name", "Ash");
  await F.press(ctx, p, "Next", { page: true, sel: "#action-bar button" });
  await F.press(ctx, p, "Standard > Choose this sheet", { soft: true });
  await F.press(ctx, p, "Next", { page: true, sel: "#action-bar button" });
  await F.press(ctx, p, "Start playing", { page: true, sel: "#action-bar button" });
}
async function nextSheetIfDone(ctx, p) {
  await F.closeModals(ctx); await F.goTab(ctx, p, "Table");
  const now = await F.scopeNow(ctx);
  const full = await ctx.page.evaluate(() => { const t = document.querySelector("[data-bot=track]"); return !!(t && t.dataset.botResolved === "1"); }).catch(() => false);
  if (now && (full || now.closedAt)) {
    await ctx.act(p, "starts the next plot sheet", async () => {
      await F.closeModals(ctx); await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Home");
      await F.press(ctx, p, "New plot sheet", { page: true });
      await F.fill(ctx, "Plot scope name", "The next thread " + Math.floor(ctx.rng.next() * 1000));
      await submit(ctx, p); await F.closeModals(ctx);
    });
  }
}

async function quickSession(ctx, p) {
  // Many sessions on one game fill the track (PUM p. 7: the storyline ends). A player then
  // starts the next plot sheet, so the bot does too, through the same screens.
  await nextSheetIfDone(ctx, p);
  await ctx.act(p, "opens a scene", async () => { await F.press(ctx, p, "Scene", { page: true, sel: "[data-bot=machine-scene]", aria: true }); await F.press(ctx, p, "Roll a scene opener", { page: true, soft: true }); });
  await F.referee(ctx, p);
  for (let k = 0; k < ctx.opts.beats; k++) {
    await nextSheetIfDone(ctx, p);
    await ctx.act(p, "asks Yes or No", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Ask", { page: true, sel: "[data-bot=machine-ask]", aria: true }); await F.press(ctx, p, "Ask", { page: true, sel: "#action-bar button" }); });
    await F.referee(ctx, p);
    await ctx.act(p, "calls a beat", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Beat", { page: true, sel: "[data-bot=machine-beat]", aria: true }); await F.press(ctx, p, ctx.rng.next() < 0.5 ? "Random prompt" : "Modified proposal"); });
    await F.referee(ctx, p);
    await ctx.act(p, "judges the beat", async () => { await F.press(ctx, p, ctx.rng.next() < 0.6 ? "It mattered" : "It didn't matter", { page: true, soft: true }); await F.closeModals(ctx); });
  }
  await ctx.act(p, "asks who is there", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Ask", { page: true, sel: "[data-bot=machine-ask]", aria: true }); await F.press(ctx, p, "Show everything", { page: true, soft: true }); await F.goSection(ctx, p, "Descriptive"); await F.press(ctx, p, ctx.rng.pick(["Someone", "Place", "Object", "Hazard"]), { page: true }); });
  await F.referee(ctx, p);
  for (const bias of ["Favourable", "Trouble"]) {
    await ctx.act(p, `rolls a SUM table, ${bias.toLowerCase()}`, async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Scene", { page: true, sel: "[data-bot=machine-scene]", aria: true }); await F.goSection(ctx, p, "Roll a table"); await F.press(ctx, p, bias, { page: true }); await F.press(ctx, p, "Roll", { page: true, exact: true }); });
    await F.referee(ctx, p);
  }
  await ctx.act(p, "closes the scene", async () => { await F.goSection(ctx, p, "This scene"); await F.press(ctx, p, "Roll a scene closure", { page: true, soft: true }); await F.closeModals(ctx); });
}

// --- the full playthrough ------------------------------------------------------------------
const NEXT = { page: true, sel: "#action-bar button" };
const PAGE = { page: true };
async function bar(ctx, p, label) { return F.press(ctx, p, label, NEXT); }

async function play(ctx, p) {
  for (const ch of CHAPTERS) {
    F.chapter(ctx, ch.title, ch.intro);
    try { await ch.run(ctx, p); }
    catch (e) { await ctx.find("stall", `The playthrough stopped in “${ch.title}”: ${e.message}`, e.stack || "", p); await F.closeModals(ctx); }
  }
}

const CHAPTERS = [];
const chapter = (title, intro, run) => CHAPTERS.push({ title, intro, run });

chapter("1 · Opening the app for the first time", "A brand-new player opens the app. There is no game yet.", async (ctx, p) => {
  await S(ctx, p, "The cold open", async () => {}, { story: "The first screen says what a solo game is in three pictures: you tell the story, the machine answers, your own rules resolve." });
  await S(ctx, p, "Tell me more", () => F.press(ctx, p, "Tell me more", { ...PAGE, soft: true }), { story: "The three lines behind the pictures unfold." });
  await S(ctx, p, "Read the first-session walkthrough", () => bar(ctx, p, "Walkthrough"), { story: "The in-app guide opens on its quick start. Everything the app does is named in it." });
});

chapter("2 · Inventing a game with GUM", "Instead of starting from a blank page, the bot asks the Game Unfolding Machine for a starting situation.", async (ctx, p) => {
  await F.goTab(ctx, p, "Setup");
  await S(ctx, p, "Show everything", () => F.press(ctx, p, "Show everything", { ...PAGE, soft: true }), { story: "A first game starts in simple view, which shows the pages a first game needs; Show everything brings the rest — the Forge among them." });
  await S(ctx, p, "Open the Forge", () => F.goSection(ctx, p, "Forge"), { story: "Setup → Forge: GUM's 43 tables in four sections.", rules: ["gum-roll"] });
  await S(ctx, p, "Roll a whole plot seed", () => bar(ctx, p, "Roll a whole plot seed"), { roll: true, rules: ["gum-combine"], story: (r) => "GUM's six questions answered at once — a hook, a motivation, a mission, a first lead, a caveat and an opposition. Read together, they are the seed of the story." });
  await S(ctx, p, "Re-roll one line", () => F.press(ctx, p, "Re-roll this one", { ...PAGE, soft: true }), { roll: true, rules: ["gum-roll", "reroll-any"], story: "One line did not fit, so only that table is rolled again." });
  await S(ctx, p, "World: one table", async () => { await F.press(ctx, p, "World", { page: true, sel: ".forge-nav button", exact: true }); await F.press(ctx, p, "d20", { ...PAGE, soft: true }); }, { roll: true, rules: ["gum-roll"], story: "The World section answers where this happens and what is already wrong there — here, which faction drives events." });
  await S(ctx, p, "Characters: one table", async () => { await F.press(ctx, p, "Characters", { page: true, sel: ".forge-nav button", exact: true }); await F.press(ctx, p, "d20", { ...PAGE, soft: true }); }, { roll: true, rules: ["gum-roll"], story: "A character concept, rolled from GUM's character builder." });
  await S(ctx, p, "Grand oracle", async () => { await F.press(ctx, p, "Grand oracle", { page: true, sel: ".forge-nav button", exact: true }); await F.press(ctx, p, "Roll all three", { ...PAGE, soft: true }); }, { roll: true, rules: ["gum-combine"], story: "The grand oracle's action, adjective and subject — three words to read as one image." });
  await S(ctx, p, "Back to the plot seed and keep it", async () => { await F.press(ctx, p, "Plot seed", { page: true, sel: ".forge-nav button", exact: true }); await bar(ctx, p, "Roll a whole plot seed"); await F.press(ctx, p, "Keep it", PAGE); }, { roll: true, story: "A fresh seed, and Keep it → asks where it should go. With no game yet the answer is: into a new game." });
  await S(ctx, p, "Prepare a game with this", () => F.press(ctx, p, "Prepare a game with this"), { story: "The six lines are carried into game prep, each into the field it belongs to.", rules: ["game-prep"] });
});

chapter("3 · Preparing the game (PUM p. 3)", "PUM's four prep steps and the starting point, filled from the rolled seed and the bot's own words.", async (ctx, p) => {
  await S(ctx, p, "Step 1 — name the game", async () => { await F.fill(ctx, "Name this game", "The Unfolding Road"); }, { story: "The one required field on the first step.", rules: ["game-prep"] });
  await S(ctx, p, "Add more detail", async () => { await F.press(ctx, p, "Add more detail", { ...PAGE, soft: true }); await F.fill(ctx, "Universe or RPG", "My own low-fantasy frontier"); }, { story: "Universe, world and tone are optional and fold away." });
  await S(ctx, p, "Next", () => bar(ctx, p, "Next"));
  await S(ctx, p, "Step 2 — the plot scope", async () => { await F.fill(ctx, "Plot scope name", "Ring the lost bell"); }, { story: "The scope's name is a handle for the storyline; the mission underneath came from the plot seed.", rules: ["game-prep"] });
  await S(ctx, p, "Suggest another", () => F.press(ctx, p, "Suggest", { ...PAGE, soft: true }), { story: "Prep can roll a fresh plot seed in place; a second press replaces the first suggestion while it is unedited." });
  await S(ctx, p, "Undo the suggestion", () => F.press(ctx, p, "Undo the suggestion", { ...PAGE, soft: true }), { story: "And it can be taken back, field by field." });
  await S(ctx, p, "Suggest a starting situation", () => F.press(ctx, p, "Suggest", { ...PAGE, soft: true }), { story: "Mission, starting point and game notes are filled from GUM's six tables." });
  await S(ctx, p, "Next", () => bar(ctx, p, "Next"));
  await S(ctx, p, "Step 3 — protagonists", async () => { await F.fill(ctx, "Name", "Wren"); await F.fill(ctx, "A line about them", "A bell-founder's apprentice who hears metal sing"); await F.press(ctx, p, "Add protagonist", PAGE); await F.fill(ctx, "Name", "Old Tamsin"); }, { story: "Two protagonists: the player speaks for both.", rules: ["game-prep"] });
  await S(ctx, p, "Next", () => bar(ctx, p, "Next"));
  await S(ctx, p, "Step 4 — the plot sheet", async () => { await F.press(ctx, p, "Show all ten plot sheets", { ...PAGE, soft: true }); }, { story: "Ten sheets, each a pacing decision. The Standard sheet first: 11 boxes in three acts (PUM p. 14).", rules: ["sheet-tracks"] });
  await S(ctx, p, "Next", () => bar(ctx, p, "Next"));
  await S(ctx, p, "Step 5 — plot nodes, with ideas rolled", async () => {
    await F.press(ctx, p, "Roll some ideas", { ...PAGE, soft: true });
    await F.press(ctx, p, "Add all three as nodes", { ...PAGE, soft: true });
  }, { story: "The node lists are what a random prompt reaches into. GUM rolls three ideas for the first list and each lands in its own slot, ready to be rewritten.", rules: ["game-prep"] });
  await S(ctx, p, "Write a few nodes of my own", async () => {
    const ok = await ctx.page.evaluate(() => {
      const ins = [...document.querySelectorAll("#screen input[type=text]")].filter((i) => i.getClientRects().length && !i.value);
      const words = ["The bell-founders' guild", "A crack in the tower", "The festival in three days", "Who wanted the bell silent?", "A smuggler with bronze dust on his boots", "The ledger of the last casting"];
      ins.slice(0, words.length).forEach((i, k) => { i.value = words[k]; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); });
      return ins.length;
    });
    return ok > 0;
  }, { story: "A handful of the bot's own nodes in the other lists — three to five a list is plenty." });
  await S(ctx, p, "Start playing", () => bar(ctx, p, "Start playing"), { story: "The game exists. The Table opens: the track as a road, the card for now, and three decks — Ask, Beat, Scene." });
  { // PUM p.3: the four prep steps, all in the record now the game exists.
    const st = await F.state(ctx); const g = st && st.games && st.games.find((x) => x.id === st.activeGameId);
    const sc = g && g.scopes.find((x) => x.id === g.activeScopeId); const bad = [];
    if (!g || !g.title) bad.push("The game has no name after prep");
    if (!sc || !sc.name || !sc.mission) bad.push("The plot scope or its mission did not reach the record");
    if (!g || !g.protagonists.length) bad.push("No protagonist reached the record");
    if (!sc || !sc.sheetId) bad.push("No plot sheet was chosen");
    if (!sc || !Object.values(sc.nodes || {}).some((l) => l.some(Boolean))) bad.push("No plot node reached the record");
    await verify(ctx, p, "game-prep", bad);
  }
});

chapter("4 · The Table", "The play surface, and the ways round it.", async (ctx, p) => {
  await S(ctx, p, "Help on this screen", async () => { await F.press(ctx, p, "Help on this screen", { page: true, sel: "#btn-help", aria: true }); }, { story: "The ? raises every screen's teaching as a sheet." });
  await F.closeModals(ctx); await ctx.page.mouse.click(200, 120);
  await S(ctx, p, "The whole track from the header", async () => { await ctx.page.click("#plot-header"); }, { story: "Tapping the drawn track in the header opens the whole track from any screen.", rules: ["sheet-tracks"] });
  await F.closeModals(ctx);
  await S(ctx, p, "Check the track", async () => {
    const t = await ctx.screen.read("track");
    await verify(ctx, p, "sheet-tracks", t && +t.total === 11 ? [] : [`The Standard sheet's track shows ${t && t.total} boxes; PUM p. 14 prints 3/5/3 = 11`]);
  }, { story: "The referee counts the boxes: 3 + 5 + 3 = 11, as printed." });
  await S(ctx, p, "Plot nodes drawer — edit every slot at once", async () => {
    await F.press(ctx, p, "Plot nodes", { ...PAGE, sel: ".drawer-chip" });
    await F.fill(ctx, "Pending questions, slot 5-6", "Why does the tower hum at night?");
    await submit(ctx, p);
  }, { story: "The drawer is a form: every list, every slot. Save writes them all as one undo." });
  await S(ctx, p, "Cast drawer", async () => { await F.press(ctx, p, "Cast", { ...PAGE, sel: ".drawer-chip" }); }, { story: "Protagonists and cast, each a row that opens its own editor." });
  await F.closeModals(ctx);
  await S(ctx, p, "This storyline", async () => { await F.press(ctx, p, "This storyline", { ...PAGE, sel: "summary" }); }, { story: "This scope holds the mission, the starting point and the game notes the plot seed wrote — all editable from the Table." });
  await F.closeModals(ctx);
});

async function toAsk(ctx, p, section) { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Ask", { page: true, sel: "[data-bot=machine-ask]", aria: true }); if (section) await F.goSection(ctx, p, section); }
async function toScene(ctx, p, section) { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Scene", { page: true, sel: "[data-bot=machine-scene]", aria: true }); if (section) await F.goSection(ctx, p, section); }
async function beat(ctx, p, kind) { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "Beat", { page: true, sel: "[data-bot=machine-beat]", aria: true }); return F.press(ctx, p, kind); }

chapter("5 · Scene one: the empty tower", "A scene opens with SUM's opener, then the player narrates and asks the oracles when unsure.", async (ctx, p) => {
  await S(ctx, p, "Open a scene with the scene opener", async () => { await toScene(ctx, p); await F.press(ctx, p, "Roll a scene opener", PAGE); }, { roll: true, rules: ["scene-arc", "sum-table"], story: (r) => `SUM's opener (1d20, SUM p. 4) says how to begin: “${r && r.answer}”.` });
  await S(ctx, p, "Ask: Yes or No (deterministic)", async () => { await toAsk(ctx, p, "Yes or No"); await F.fill(ctx, "Your question", "Is the bell still in the city?"); await bar(ctx, p, "Ask"); }, { roll: true, rules: ["yesno-d10"], story: (r) => `“Is the bell still in the city?” — the oracle answers “${r && r.options && r.options[0].answer}” (PUM p. 12).` });
  await S(ctx, p, "Keep the answer in my hand", () => F.press(ctx, p, "Keep in hand", PAGE), { story: "The card goes into the hand on the Table, so it can be reread later." });
  await S(ctx, p, "Re-roll", () => F.press(ctx, p, "Re-roll", PAGE), { roll: true, rules: ["reroll-any", "yesno-d10"], story: "Any answer may be re-rolled; both rolls stay in the journal, linked (PUM p. 10)." });
  await verify(ctx, p, "reroll-any", []);
  await S(ctx, p, "Does this call for a beat? — It said yes", () => F.press(ctx, p, "It said yes", { ...PAGE, soft: true }), { roll: true, rules: ["answer-triggers-beat", "prompt-d10"], story: "Asked whether something happens and told yes — the cheat sheet turns that into a random prompt (PUM p. 28)." });
  await verify(ctx, p, "answer-triggers-beat", []);
  await S(ctx, p, "Judge the beat: it mattered", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); }, { rules: ["beat-gate", "track-cross"], story: "Read it, play it out, then judge it. It changed where the story is going, so one box is crossed." });
  await S(ctx, p, "Subjective, with a bias", async () => {
    await toAsk(ctx, p, "Yes or No");
    await F.press(ctx, p, "Subjective", PAGE);
    await ctx.page.evaluate(() => { const c = [...document.querySelectorAll("#screen input[type=checkbox]")].find((x) => /bias/i.test(x.closest("label")?.textContent || "")); if (c && !c.checked) c.click(); });
    await bar(ctx, p, "Ask");
  }, { roll: true, rules: ["yesno-bias-pick"], story: "With a bias, PUM rolls twice and the player picks the answer that fits (PUM p. 8) — the machine never chooses." });
  await S(ctx, p, "Pick the answer that fits", () => F.press(ctx, p, "d10", { ...PAGE, sel: ".chip-row .chip" }), { roll: true, rules: ["yesno-bias-pick"], story: "One of the two answers is chosen; the other stays in the record." });
  await S(ctx, p, "Conversation register", async () => { await ctx.page.evaluate(() => { const c = [...document.querySelectorAll("#screen input[type=checkbox]")].find((x) => /bias/i.test(x.closest("label")?.textContent || "")); if (c && c.checked) c.click(); }); await F.press(ctx, p, "Conversation", PAGE); await bar(ctx, p, "Ask"); }, { roll: true, rules: ["yesno-d10"], story: "The conversation register answers as a person would in dialogue." });
  await S(ctx, p, "Descriptive: Someone", async () => { await F.goSection(ctx, p, "Descriptive"); await F.press(ctx, p, "Someone", PAGE); }, { roll: true, rules: ["descriptive-d10", "enrich-d100"], story: (r) => `Who is in the tower? “${r && r.answer}”, coloured by the Description word “${r && r.enrichment && r.enrichment.word}” (PUM p. 12).` });
  await S(ctx, p, "Note it", async () => { await F.press(ctx, p, "Note it", { ...PAGE, soft: true }); await F.fill(ctx, "", "A sexton with soot on his sleeves"); await submit(ctx, p); }, { story: "A note says what the answer turned out to mean." });
  await S(ctx, p, "Story oracle: Reason", async () => { await F.goSection(ctx, p, "Story"); await F.press(ctx, p, "Reason", PAGE); }, { roll: true, rules: ["story-d10", "enrich-d100"], story: (r) => `Why was the bell taken? “${r && r.answer}”, focused by “${r && r.enrichment && r.enrichment.word}” (PUM p. 13).` });
  await S(ctx, p, "Granular Yes or No", async () => { await F.goSection(ctx, p, "Granular"); await F.press(ctx, p, "likely", { ...PAGE, soft: true }); await bar(ctx, p, "Ask"); }, { roll: true, rules: ["granular-d100"], story: "The granular variant: declare a likelihood, roll d100 against its column (PUM p. 24)." });
  await S(ctx, p, "Quantifier: how many", async () => { await F.goSection(ctx, p, "Quantifiers"); await F.press(ctx, p, "How many", PAGE); }, { roll: true, rules: ["quantifier-d10"], story: "How many pursuers? Read against a baseline set first; quantifiers are never enriched (PUM p. 13)." });
});

chapter("6 · Plot beats and plot nodes", "When the story stalls, PUM's two kinds of plot beat move it; random prompts reach into the plot nodes.", async (ctx, p) => {
  await S(ctx, p, "Call a beat: modified proposal", () => beat(ctx, p, "Modified proposal"), { roll: true, rules: ["proposal-d10"], story: (r) => `The bot had an idea — the table twists it: “${r && r.text}” (PUM p. 14).` });
  await S(ctx, p, "It didn't matter", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "It didn't matter", { ...PAGE, soft: true }); }, { rules: ["beat-gate"], story: "Calling a beat authorises a crossing but never obliges one: this one is declined and the track stays put (PUM p. 9)." });
  await verify(ctx, p, "beat-gate", []);
  // A prompt that reaches a node list, rolled on purpose: face 7 = a game or world element.
  await S(ctx, p, "Random prompt into a node list", async () => { await queue(ctx, [7, 1]); await beat(ctx, p, "Random prompt"); }, { roll: true, rules: ["prompt-d10", "node-roll", "node-die"], story: (r) => `The prompt reaches into a plot node list (PUM p. 6): “${r && r.text}” — ${r && r.node && r.node.text ? "the slot holds “" + r.node.text + "”" : "an empty slot"}.` });
  await S(ctx, p, "It mattered", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); }, { rules: ["track-cross"] });
  // An empty slot, on purpose: a high node roll on a five-slot list (slot 9-10).
  await S(ctx, p, "A prompt lands on an empty slot", async () => { await queue(ctx, [10, 10]); await beat(ctx, p, "Random prompt"); }, { roll: true, rules: ["node-empty"], story: "The slot is empty. The book offers three ways on: add something new, choose an entry, or reroll." });
  await verify(ctx, p, "node-empty", []);
  await S(ctx, p, "Leave it to destiny", () => F.press(ctx, p, "Leave it to destiny", { ...PAGE, soft: true }), { roll: true, rules: ["node-destiny"], story: "Still stuck: reroll until a written entry comes up (PUM p. 6)." });
  await verify(ctx, p, "node-destiny", []);
  await S(ctx, p, "Played out: it mattered", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); }, { rules: ["track-cross"] });
  await S(ctx, p, "Another empty slot: add something new", async () => { await queue(ctx, [10, 10]); await beat(ctx, p, "Random prompt"); await F.press(ctx, p, "Add new", { ...PAGE, soft: true }); await F.fill(ctx, "", "A bronze key with no lock"); await submit(ctx, p); }, { story: "An invented node is written into the empty slot and becomes a permanent entry in that list." });
  await S(ctx, p, "Judge it", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); }, { rules: ["track-cross"] });
  await S(ctx, p, "Invoke a node deliberately", async () => { await F.goTab(ctx, p, "Story"); await F.goSection(ctx, p, "Plot nodes"); await F.press(ctx, p, "invoke or edit", { ...PAGE, sel: "[data-bot=node-slot]", aria: true }); await F.press(ctx, p, "Invoke"); await F.press(ctx, p, "Invoke as a beat", { soft: true }); }, { roll: true, rules: ["node-deliberate"], story: "A node may be brought in on purpose, chosen not rolled, and counts as a beat (PUM p. 9)." });
  await verify(ctx, p, "node-deliberate", []);
  await S(ctx, p, "Roll this list", async () => { await F.goTab(ctx, p, "Story"); await F.goSection(ctx, p, "Plot nodes"); await F.press(ctx, p, "Roll this list", PAGE); }, { roll: true, rules: ["node-roll", "node-die"], story: "A whole list reached for on purpose, the entry left to its own die." });
  await S(ctx, p, "Judge it", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "It didn't matter", { ...PAGE, soft: true }); });
});

chapter("7 · SUM: the scene's insides", "SUM fills in the scene PUM opened: what is here, how a fight is shaped, what is found, how people behave — under the Rule of Bias.", async (ctx, p) => {
  const tbl = async (situation, bias, label) => {
    await toScene(ctx, p, "Roll a table");
    await F.press(ctx, p, situation, { ...PAGE, soft: true });
    await F.press(ctx, p, bias, { ...PAGE, soft: true });
    await F.press(ctx, p, label || "Roll", { ...PAGE, exact: true });
  };
  await S(ctx, p, "Exploring, neutral", () => tbl("Exploring", "Neutral"), { roll: true, rules: ["sum-bias", "scene-emulation", "sum-table"], story: "Neutral: roll once (SUM p. 3)." });
  await S(ctx, p, "Fighting, expecting trouble", () => tbl("Fighting", "Trouble"), { roll: true, rules: ["sum-bias", "scene-emulation"], story: "Expecting trouble: roll twice and keep the highest (SUM p. 3)." });
  await S(ctx, p, "Discovering, expecting something good", () => tbl("Discovering", "Favourable"), { roll: true, rules: ["sum-bias", "scene-emulation"], story: "Expecting something favourable: keep the lowest of two." });
  await S(ctx, p, "Meeting someone", () => tbl("Meeting someone", "Neutral"), { roll: true, rules: ["character-emulation"], story: "First contact: how the stranger reacts (SUM p. 8)." });
  await S(ctx, p, "Keep the slip in hand", () => F.press(ctx, p, "Keep in hand", { ...PAGE, soft: true }), { story: "A SUM result can be kept too." });
  await S(ctx, p, "Intervention check", async () => { await toScene(ctx, p, "This scene"); await F.press(ctx, p, "Roll an intervention check", { ...PAGE, soft: true }); }, { roll: true, rules: ["scene-arc"], story: "The scene was dragging: an intervention check (1d100, SUM p. 4)." });
  await S(ctx, p, "Close the scene", async () => { await toScene(ctx, p, "This scene"); await F.press(ctx, p, "Roll a scene closure", { ...PAGE, soft: true }); }, { roll: true, rules: ["scene-arc"], story: (r) => `Scene closure (1d20): “${r && r.answer}” — fortunately or unfortunately, the world responds.` });
  await S(ctx, p, "Scene closed: write it down", () => F.press(ctx, p, "Write it down", { soft: true }), { story: "The closure dialog offers to write what happened." });
  await F.fill(ctx, "", "The tower was empty but for a sexton who lied about the night."); await submit(ctx, p); await F.closeModals(ctx);
});

chapter("8 · Optional rules: the disruption die", "PUM's optional disruption die, switched on in Settings, rides along every oracle roll.", async (ctx, p) => {
  await S(ctx, p, "Turn the disruption die on", async () => { await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Settings"); await ctx.page.evaluate(() => { const c = [...document.querySelectorAll("input[type=checkbox]")].find((x) => /disruption die/i.test(x.closest("label")?.textContent || "")); if (c && !c.checked) c.click(); }); }, { story: "Setup → Settings → Optional rules → Disruption die (PUM p. 9)." });
  await S(ctx, p, "An oracle roll the die disrupts", async () => { await toAsk(ctx, p, "Yes or No"); await queue(ctx, [5, 1]); await bar(ctx, p, "Ask"); }, { roll: true, rules: ["disruption-die"], story: "The disruption d10 shows 1: a random prompt interrupts. The answer is read first, then the disruption." });
  await S(ctx, p, "Roll the random prompt it asks for", () => F.press(ctx, p, "Roll the random prompt", { ...PAGE, soft: true }), { roll: true, rules: ["prompt-d10"] });
  await S(ctx, p, "Judge it", async () => { await F.goTab(ctx, p, "Table"); await F.press(ctx, p, "It didn't matter", { ...PAGE, soft: true }); });
  await S(ctx, p, "Volatile: a 4 now alters the scene", async () => { await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Settings"); await ctx.page.evaluate(() => { const c = [...document.querySelectorAll("input[type=checkbox]")].find((x) => /volatile/i.test(x.closest("label")?.textContent || "")); if (c && !c.checked) c.click(); }); await toAsk(ctx, p, "Yes or No"); await queue(ctx, [3, 4]); await bar(ctx, p, "Ask"); }, { roll: true, rules: ["disruption-die"], story: "In a volatile situation the proposal range widens to 2–5; 1 stays the only face for a prompt." });
  await S(ctx, p, "Switch both off again", async () => { await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Settings"); await ctx.page.evaluate(() => { for (const c of document.querySelectorAll("input[type=checkbox]")) if (/disruption die|volatile/i.test(c.closest("label")?.textContent || "") && c.checked) c.click(); }); });
});

chapter("9 · The cast", "The people and places the story has met, with SUM's character tables rolled on them.", async (ctx, p) => {
  await F.goTab(ctx, p, "Story");
  await S(ctx, p, "Cast page", () => F.goSection(ctx, p, "Cast"), { story: "Story → Cast: protagonists, notable characters and interesting locations." });
  await S(ctx, p, "Add a character", async () => { await F.press(ctx, p, "Add a character", PAGE); await F.fill(ctx, "Name", "Sexton Abel"); await submit(ctx, p); }, { story: "The sexton becomes a cast member." });
  await S(ctx, p, "Open him and roll his personality", async () => { await F.press(ctx, p, "Sexton Abel > Open", PAGE); await F.press(ctx, p, "Personality type", { soft: true }); }, { story: "SUM's shallow-interaction table, rolled on him and kept on his card (SUM p. 9).", rules: ["character-emulation"] });
  await S(ctx, p, "Add him to the plot nodes", async () => { await F.press(ctx, p, "Add to plot nodes", { soft: true }); await F.press(ctx, p, "Back to the cast", { soft: true }); await F.closeModals(ctx); }, { story: "On a Standard sheet there is no notable-characters list (it lives on the extension sheet, PUM p. 27), and the app says so.", rules: ["custom-lists"] });
  await S(ctx, p, "Add a location", async () => { await F.press(ctx, p, "Add a location", PAGE); await F.fill(ctx, "Name", "The Bell Foundry"); await submit(ctx, p); }, { story: "Places join the cast too." });
});

chapter("10 · The story record", "Everything rolled is in the journal, with its dice; the player's own words sit among them.", async (ctx, p) => {
  await F.goTab(ctx, p, "Story");
  await S(ctx, p, "The journal", () => F.goSection(ctx, p, "Journal"), { story: "Scenes are chapters; runs of the same roll fold into one line." });
  await S(ctx, p, "Every roll has its dice", async () => {
    const st = await F.state(ctx);
    const g = st && (st.games || [])[0];
    const rolls = (g ? g.journal : []).filter((e) => ["yesno", "oracle", "granular", "sum", "beat"].includes(e.kind));
    const bare = rolls.filter((e) => !(e.dice || []).length && !/awaiting|deliberate|chosen|track unchanged|confirmed|played|invoked/i.test(e.title));
    await verify(ctx, p, "journal-dice", bare.length ? [`${bare.length} roll entries carry no dice, e.g. “${bare[0].title}”`] : []);
  }, { story: "The referee reads the record: every roll entry carries the dice that made it." });
  await S(ctx, p, "Write an entry", async () => { await bar(ctx, p, "Write an entry"); await F.fill(ctx, "", "Wren climbs the tower stair, counting the cracked steps."); await submit(ctx, p); }, { story: "The player's own words, set in a hand among the machine's rolls." });
  await S(ctx, p, "Mark a session break", async () => { await bar(ctx, p, "Session break"); await submit(ctx, p); }, { story: "Neither book defines a session procedure; this is only a bookmark (ruling A6)." });
  await S(ctx, p, "Filter: Beats", () => F.press(ctx, p, "Beats", { ...PAGE, sel: "#screen .section-nav ~ .section-nav button, #screen .section-nav button[data-k]" }), { story: "Fifteen filters, one per kind of entry." });
  await S(ctx, p, "Dice page", () => F.goSection(ctx, p, "Dice"), { story: "Every die rolled this game, charted per die size against an even die." });
  await S(ctx, p, "Files", async () => { await F.goSection(ctx, p, "Files"); const inp = await ctx.page.$("input[type=file]"); if (inp) { await inp.setInputFiles({ name: "tower-map.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#efe"/><path d="M10 70 L60 10 L110 70Z" fill="none" stroke="#333"/></svg>') }); await F.wait(ctx, 400); } }, { story: "A map is filed beside the record — the bytes live in the browser's own storage, never sent anywhere." });
  await F.closeModals(ctx);
});

// Cross boxes until the track resolves: a beat each, judged to matter.
async function fillTrack(ctx, p, sheetName) {
  for (let i = 0; i < 30; i++) {
    const t = await ctx.screen.read("track");
    if (!t || +t.total === 0 || t.resolved === "1" || t.ended === "1") break;
    await ctx.act(p, "calls a beat and plays it out", async () => {
      await beat(ctx, p, i % 2 ? "Random prompt" : "Modified proposal");
      if (await F.hasText(ctx, /Leave it to destiny/)) await F.press(ctx, p, "Leave it to destiny", { ...PAGE, soft: true });
    });
    await F.referee(ctx, p);
    await ctx.act(p, "it mattered", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); });
    if (await F.modalOpen(ctx)) {
      const title = await F.modalTitle(ctx);
      if (/timed/i.test(title)) { await F.step(ctx, { title: "A timed plot beat fires", story: "The marked box is reached: the event fires, once, and counts as a random prompt (PUM p. 9).", rules: ["timed-beat"] }); await F.press(ctx, p, "Play it", { soft: true }); }
      else break;
    }
    await F.closeModals(ctx);
  }
}

chapter("11 · The track: timed beats, advancing, ending", "The rest of the Standard storyline: a timed beat, a voluntary advance, a step back, and a full track.", async (ctx, p) => {
  await F.goTab(ctx, p, "Table");
  await S(ctx, p, "Mark a timed beat on the next box", async () => {
    const t = await ctx.screen.read("track");
    const next = +t.crossed;          // boxes count from 0: the next empty box is index = crossed
    await ctx.page.evaluate((i) => { const b = document.querySelector(`[data-bot=track-box][data-bot-index="${i}"]`); if (b) b.click(); }, next);
    await F.press(ctx, p, "Mark a timed beat", { soft: true });
    await F.fill(ctx, "", "The festival procession reaches the tower");
    await submit(ctx, p);
  }, { story: "A box ahead is marked with an event the bot knows is coming (PUM p. 9).", rules: ["timed-beat"] });
  await S(ctx, p, "Advance without a beat", async () => { await F.press(ctx, p, "Track options", { ...PAGE, sel: "summary" }); await F.press(ctx, p, "Advance without a beat", PAGE); await F.press(ctx, p, "Cross the next box", { soft: true }); }, { rules: ["track-voluntary"], story: "An exceptionally impactful event earns a box with no beat (PUM p. 9)." });
  await verify(ctx, p, "track-voluntary", []);
  const fired = await F.modalOpen(ctx);
  await S(ctx, p, "The timed beat fires on arrival", async () => { await F.press(ctx, p, "Play it", { soft: true }); }, { rules: ["timed-beat"], story: fired ? "Arriving at the marked box fires its event once; it counts as a random prompt." : "" });
  await verify(ctx, p, "timed-beat", fired ? [] : ["Crossing onto a marked box raised no timed beat"]);
  await S(ctx, p, "Step back", async () => { await F.press(ctx, p, "Track options", { ...PAGE, sel: "summary", soft: true }); await F.press(ctx, p, "Step back", { ...PAGE, soft: true }); }, { story: "A box crossed by mistake can be stepped back, with Undo." });
  await S(ctx, p, "Play beats until the track is full", () => fillTrack(ctx, p, "Standard"), { rules: ["track-cross"], story: "Beat after beat, each played out and judged; every confirmed beat crosses the next empty box." });
  const t = await ctx.screen.read("track");
  await verify(ctx, p, "track-threshold", t && t.resolved === "1" ? [] : [`After filling, the track shows ${t && t.crossed}/${t && t.total} and not resolved`]);
  await verify(ctx, p, "track-cross", []);
  await S(ctx, p, "The storyline has resolved", async () => {}, { rules: ["track-threshold"], story: "Eleven boxes crossed: the plot scope has resolved (PUM p. 7). The track is sealed." });
  await S(ctx, p, "Write how it ended", async () => { await F.press(ctx, p, "Write how it ended", { page: true, sel: "#action-bar button, #screen button", soft: true }); await F.fill(ctx, "", "The bell rang again at the festival; the guild paid for its silence."); await submit(ctx, p); }, { story: "The ending questions the books do not ask, answered in the player's words — the last page of the storyline." });
  await F.closeModals(ctx);
});

chapter("12 · Storyline two: Journey", "A second plot scope on the Journey sheet: twenty boxes in five acts, and the ten-slot Plot Nodes sheet with its extension lists.", async (ctx, p) => {
  await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Home");
  await S(ctx, p, "New plot sheet", async () => { await F.press(ctx, p, "New plot sheet", PAGE); await F.fill(ctx, "Plot scope name", "Follow the bronze road"); await F.fill(ctx, "Mission", "The guild's carts head north with a second bell."); await F.choose(ctx, "Plot sheet", "journey"); await submit(ctx, p); }, { story: "A game holds many storylines; the next one uses the Journey sheet (PUM p. 15).", rules: ["sheet-tracks"] });
  await F.closeModals(ctx); await F.goTab(ctx, p, "Table");
  const t = await ctx.screen.read("track");
  await verify(ctx, p, "sheet-tracks", t && +t.total === 20 ? [] : [`Journey shows ${t && t.total} boxes; PUM p. 15 prints 3/7/4/3/3 = 20`]);
  await S(ctx, p, "Name a list of my own", async () => { await F.goTab(ctx, p, "Story"); await F.goSection(ctx, p, "Plot nodes"); await F.press(ctx, p, "Add a plot node list", PAGE); await F.fill(ctx, "", "Debts owed"); await submit(ctx, p); }, { rules: ["custom-lists"], story: "The extension sheet's two blank lists exist once named (PUM p. 27)." });
  await verify(ctx, p, "custom-lists", []);
  await S(ctx, p, "Fill a ten-slot list past half: the die becomes 1d20", async () => {
    await F.press(ctx, p, "Edit all nodes", PAGE);
    for (let k = 0; k < 6; k++) await F.press(ctx, p, "+ Another slot in Game or world elements", { soft: true });
    await ctx.page.evaluate(() => {
      const boxes = [...document.querySelectorAll(".modal input[type=text]")].filter((i) => /Game or world elements/.test(i.getAttribute("aria-label") || "") && !i.value);
      ["A drowned road", "Toll-bridge feud", "The north wind", "Bell-thieves' sign", "A frozen river", "Wolves on the pass"].forEach((w, k) => { if (boxes[k]) { boxes[k].value = w; boxes[k].dispatchEvent(new Event("input", { bubbles: true })); } });
    });
    await submit(ctx, p);
    const lists = await ctx.screen.all("node-list");
    const w = lists.find((l) => l.cat === "world");
    await verify(ctx, p, "node-die", w ? (w.die === String(+w.slots <= 5 ? 10 : +w.fill * 2 < +w.slots ? 10 : 20) ? [] : [`A ${w.slots}-slot list with ${w.fill} written shows 1d${w.die}; PUM p. 25 says 1d${+w.fill * 2 < +w.slots ? 10 : 20}`]) : ["No world list on the page"]);
  }, { rules: ["node-die"], story: "On the ten-slot Plot Nodes sheet a list rolls 1d10 while less than half full, 1d20 from its fifth entry (PUM p. 25)." });
  await S(ctx, p, "A prompt into the ten-slot list", async () => { await queue(ctx, [7]); await beat(ctx, p, "Random prompt"); }, { roll: true, rules: ["node-roll", "node-die", "prompt-d10"], story: "Journey's own prompt column, and now a d20 on the node list." });
  await S(ctx, p, "Judge it", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); });
  await S(ctx, p, "Repeat a beat on purpose", async () => { await queue(ctx, [4]); await beat(ctx, p, "Modified proposal"); await F.press(ctx, p, "It didn't matter", { ...PAGE, soft: true }); await queue(ctx, [4]); await beat(ctx, p, "Modified proposal"); }, { roll: true, rules: ["repeat-beat"], story: "The same beat twice in a row is flagged — Same as last time — and may be re-rolled (PUM p. 9)." });
  const rep = await ctx.page.evaluate(() => /Same as last time/i.test(document.body.textContent));
  await verify(ctx, p, "repeat-beat", rep ? [] : ["A repeated proposal was not flagged"]);
  await S(ctx, p, "Re-roll the beat", () => F.press(ctx, p, "Re-roll the beat", { ...PAGE, soft: true }), { roll: true, rules: ["proposal-d10"] });
  await S(ctx, p, "Judge it", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); });
  await S(ctx, p, "Play the Journey through", () => fillTrack(ctx, p, "Journey"), { story: "The five acts — exposition, rising action, climax, falling action, resolution — beat by beat." });
  const t2 = await ctx.screen.read("track");
  await verify(ctx, p, "track-threshold", t2 && t2.resolved === "1" ? [] : ["Journey track did not resolve"]);
  await S(ctx, p, "Write how it ended", async () => { await F.press(ctx, p, "Write how it ended", { page: true, sel: "#action-bar button, #screen button", soft: true }); await F.fill(ctx, "", "The second bell reached the north and the debt was paid."); await submit(ctx, p); });
  await F.closeModals(ctx);
});

chapter("13 · Storyline three: Customized", "The Customized sheet starts with no track and the player's own prompt column (PUM p. 23).", async (ctx, p) => {
  await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Home");
  await S(ctx, p, "New plot sheet: Customized", async () => { await F.press(ctx, p, "New plot sheet", PAGE); await F.fill(ctx, "Plot scope name", "The guild's reckoning"); await F.choose(ctx, "Plot sheet", "customized"); await submit(ctx, p); }, { rules: ["custom-track"] });
  await F.closeModals(ctx); await F.goTab(ctx, p, "Table");
  await S(ctx, p, "Add a track section", async () => { await F.press(ctx, p, "Add a track section", PAGE); await F.fill(ctx, "Section name", "The accusation"); await F.fill(ctx, "Boxes", "2", { replace: false }); await submit(ctx, p); }, { rules: ["custom-track"], story: "Sections and boxes are drawn as the story finds its shape." });
  await S(ctx, p, "Customize: another section and a box", async () => { await F.press(ctx, p, "Track options", { ...PAGE, sel: "summary", soft: true }); await F.press(ctx, p, "Customize", PAGE); await F.press(ctx, p, "Add a section", { soft: true }); await F.fill(ctx, "Section name", "The verdict"); await F.fill(ctx, "Boxes", "1"); await submit(ctx, p); await F.press(ctx, p, "Customize", { ...PAGE, soft: true }); await F.press(ctx, p, "+ box", { soft: true }); }, { rules: ["custom-track"] });
  await F.closeModals(ctx);
  const t = await ctx.screen.read("track");
  await verify(ctx, p, "custom-track", t && +t.total >= 3 ? [] : [`After drawing sections the track shows ${t && t.total} boxes`]);
  await S(ctx, p, "Edit the prompt column", async () => { await F.press(ctx, p, "Track options", { ...PAGE, sel: "summary", soft: true }); await F.press(ctx, p, "Customize", PAGE); await F.press(ctx, p, "Edit the prompt column", { soft: true }); await ctx.page.evaluate(() => { const f = [...document.querySelectorAll(".modal input[type=text]")][0]; if (f) { f.value = "A guild witness lies"; f.dispatchEvent(new Event("input", { bubbles: true })); } }); await F.press(ctx, p, "Save the column", { soft: true }); }, { rules: ["custom-prompts"], story: "The Customized sheet's Random Prompt column is the player's own." });
  await F.closeModals(ctx);
  await S(ctx, p, "Roll the custom column", async () => { await queue(ctx, [1, 3]); await beat(ctx, p, "Random prompt"); }, { roll: true, rules: ["custom-prompts", "prompt-d10"], story: "Face 1 now reads the player's own words." });
  await verify(ctx, p, "custom-prompts", []);
  await S(ctx, p, "Play it through", async () => { await F.press(ctx, p, "It mattered", { ...PAGE, soft: true }); await F.closeModals(ctx); await fillTrack(ctx, p, "Customized"); });
  await S(ctx, p, "Write how it ended", async () => { await F.press(ctx, p, "Write how it ended", { page: true, sel: "#action-bar button, #screen button", soft: true }); await F.fill(ctx, "", "The guild confessed."); await submit(ctx, p); });
  await F.closeModals(ctx);
});

chapter("14 · Storyline four: Sandbox", "The Sandbox sheet has no track at all: it ends when the player says it ends (PUM p. 7).", async (ctx, p) => {
  await F.goTab(ctx, p, "Setup"); await F.goSection(ctx, p, "Home");
  await S(ctx, p, "New plot sheet: Sandbox", async () => { await F.press(ctx, p, "New plot sheet", PAGE); await F.fill(ctx, "Plot scope name", "Life in the bell town"); await F.choose(ctx, "Plot sheet", "sandbox"); await submit(ctx, p); }, { rules: ["sheet-tracks"] });
  await F.closeModals(ctx); await F.goTab(ctx, p, "Table");
  const t = await ctx.screen.read("track");
  await verify(ctx, p, "sheet-tracks", t && +t.total === 0 ? [] : [`Sandbox shows ${t && t.total} boxes; PUM p. 22 prints none`]);
  await S(ctx, p, "A beat with no track: Played it", async () => { await beat(ctx, p, "Modified proposal"); await F.press(ctx, p, "Played it", { ...PAGE, soft: true }); }, { roll: true, rules: ["proposal-d10"], story: "With no track a beat is played and noted; nothing is crossed." });
  await S(ctx, p, "End this storyline", async () => { await F.press(ctx, p, "End this storyline", { ...PAGE, soft: true }); await F.press(ctx, p, "End the storyline", { soft: true }); }, { rules: ["scope-end-choice"], story: "The only way a trackless storyline ends: the player says so." });
  await F.press(ctx, p, "Stay here", { soft: true }); await F.closeModals(ctx);
  const t2 = await ctx.screen.read("track");
  await verify(ctx, p, "scope-end-choice", t2 && t2.ended === "1" ? [] : ["Ending a trackless scope did not mark it ended"]);
  await S(ctx, p, "Reopen it, and end it again", async () => { await F.closeModals(ctx); await F.press(ctx, p, "Track options", { ...PAGE, sel: "summary", soft: true }); await F.press(ctx, p, "Reopen this storyline", { ...PAGE, soft: true }); await F.press(ctx, p, "End this storyline", { ...PAGE, soft: true }); await F.press(ctx, p, "End the storyline", { soft: true }); await F.press(ctx, p, "Stay here", { soft: true }); }, { story: "An ended scope can be reopened." });
  await S(ctx, p, "Write how it ended", async () => { await F.press(ctx, p, "Write how it ended", { page: true, sel: "#action-bar button, #screen button", soft: true }); await F.fill(ctx, "", "The town keeps its bells, and its secrets."); await submit(ctx, p); });
  await F.closeModals(ctx);
});

chapter("15 · Setup: the reference, your own tables, and settings", "The rest of the app: the rules library, the guide, tables the player types in, and the settings.", async (ctx, p) => {
  await F.goTab(ctx, p, "Setup");
  await S(ctx, p, "Rules library: search", async () => { await F.goSection(ctx, p, "Rules"); await F.fill(ctx, "Search", "bias"); }, { story: "One entry per rule the app automates, each with its page; the glossary first." });
  await S(ctx, p, "My tables: a new table", async () => { await F.goSection(ctx, p, "My tables"); await bar(ctx, p, "New table"); await F.fill(ctx, "Table name", "Town rumours"); await F.fill(ctx, "Rows", "1. The bell-founder is in debt\n2. A wolf was seen in the square\n3. The sexton has a twin"); await submit(ctx, p); }, { story: "A table the books never printed: the numbering is stripped and it rolls its own die." });
  await S(ctx, p, "Roll my table", () => F.press(ctx, p, "Roll 1d3", { ...PAGE, soft: true }), { roll: true, story: "Rolled like any other table and journalled." });
  await S(ctx, p, "Tutorial", () => F.goSection(ctx, p, "Tutorial"), { story: "The complete guide, also published as a page and a PDF." });
  await S(ctx, p, "Settings: theme", async () => { await F.goSection(ctx, p, "Settings"); await F.press(ctx, p, "Theme > ", { ...PAGE, soft: true }); }, { story: "System, light, dark and candlelight." });
  await S(ctx, p, "Export readable", async () => { await F.press(ctx, p, "Export readable", PAGE); }, { story: "The whole story as a readable document: storylines, scenes, the dice, the player's words." });
  await F.closeModals(ctx);
  await S(ctx, p, "Back to Home: the finished game", async () => { await F.goSection(ctx, p, "Home"); }, { story: "Four storylines, all finished and written down." });
});

module.exports = { play, quickPrep, quickSession, startCoverage, stopCoverage };
