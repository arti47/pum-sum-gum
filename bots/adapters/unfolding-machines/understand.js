/* The understand block (npx play-bots understand): every screen and every moment of a real game,
   each with what is true there — what a player who has never played should do. The beginners never
   see this file; the marker compares their answers with `truth`. Nothing here changes a rule. */
const { boot, click, tab, section, toAsk, toScene, rolled } = require("./u-helpers");

const DAY = 24 * 60 * 60 * 1000;
// The fixture's clock is months old; move it so the last thing happened ten minutes ago, as in a real sitting.
const fresh = (s) => { const g = s.games[0], top = Math.max(...g.journal.map((e) => e.ts)), d = Date.now() - 10 * 60000 - top;
  for (const e of g.journal) e.ts += d; for (const sc of g.scopes) if (sc.openScene) sc.openScene.openedAt = Date.now() - 25 * 60000; };
const start = (u, patch) => boot(u, (s) => { fresh(s); if (patch) patch(s); });
// A result is dealt where the player rolled; bring it into view as a player scrolls to read it.
const show = (u) => u.eval(() => { const r = [...document.querySelectorAll("[data-bot=result]")].pop(); if (r) r.scrollIntoView({ block: "center" }); }).then(() => u.wait(250));
const story = async (u, sec) => { await tab(u, "Table").catch(() => {}); await tab(u, "Story"); if (sec) await section(u, sec); };
const setupTab = async (u, sec) => { await tab(u, "Setup"); await section(u, sec); };
// The mid-session fixture, changed: the scene closed, or the clock moved, or the track nearly full.
const noScene = (s) => { s.games[0].scopes[0].openScene = null; };
const awayTwoDays = (s) => { for (const e of s.games[0].journal) e.ts -= 2 * DAY; for (const sc of s.games[0].scopes) if (sc.openScene) sc.openScene.openedAt -= 2 * DAY; };
const nearlyFull = (s) => { const sc = s.games[0].scopes[0]; sc.track.crossed = 10; sc.track.marks = {}; sc.openScene = null; };
const beforeMark = (s) => { const sc = s.games[0].scopes[0]; sc.track.crossed = 5; sc.track.marks = { 5: "The passes close for the winter" }; };
const finished = (s) => { const sc = s.games[0].scopes[0]; sc.track.crossed = 11; sc.track.marks = {}; sc.openScene = null; sc.closedAt = Date.now() - 60000;
  s.games[0].journal.unshift({ id: "end1", ts: Date.now() - 60000, kind: "ending", title: "How it ended", detail: "The caravan's ledger was burned, but Mara kept the page that named the buyer. The road north is open again.", scopeId: sc.id, dice: [] }); };

async function beatCard(u, call, dice) {
  await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); await u.dice(dice);
  await rolled(u, () => click(u, ".modal button, #screen button", call)); await show(u);
}
// Type into the box whose label (or grey words) carries this text, the way a player would.
async function fill(u, label, value) {
  const ok = await u.eval(([l, v]) => {
    const w = l.toLowerCase(), fs = [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea")].filter((f) => f.getClientRects().length);
    const name = (f) => [(f.labels && f.labels[0] && f.labels[0].textContent) || "", f.getAttribute("aria-label") || "", f.placeholder || "", (f.closest("label") || {}).textContent || ""].join(" ").toLowerCase();
    const f = fs.find((x) => name(x).includes(w)); if (!f) return false;
    const P = f.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, "value").set.call(f, v);
    f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); return true;
  }, [label, value]);
  if (!ok) throw new Error(`No box "${label}" on screen`);
  await u.wait(150);
}
const next = (u) => click(u, "button", "Next");
async function prep(u, upTo) {
  await click(u, "#action-bar button", "Prepare a game");
  if (upTo < 2) return;
  await fill(u, "Name this game", "The bell of Harrow"); await next(u);
  if (upTo < 3) return;
  await fill(u, "Mission", "A temple bell vanished overnight. Find it before the festival.");
  await fill(u, "Plot scope name", "Find the lost bell"); await next(u);
  if (upTo < 4) return;
  await fill(u, "Name", "Ash"); await next(u);
  if (upTo < 5) return;
  await next(u);
}

module.exports = {
  hint: "It's an app for telling a story by yourself, like a role-playing game with no game master: you imagine what happens, and dice help when you can't decide.",
  sel: { idea: ".inspire, .wz-suggest", reason: "small, .muted, .btn-sub, [aria-describedby]", card: ".card, .modal, section, article, form", tabs: ["Table", "Story", "Setup"] },
  ideasText: "idea|suggest|roll some|surprise me|roll one|show me|tap (one|the)",
  talk: [/\bp\.\s?\d+\b/],
  // Dice for `play`: every value fits every die the app rolls (1..10), so each kind of answer turns up.
  dice: [[10, 9], [10, 2], [10, 6], [10, 1], [10, 10], [10, 4], [10, 7], [10, 3]],
  setup: (u) => start(u),
  screens: [
    // ---- the first launch and game prep
    { name: "First open", storage: false, async open() {},
      truth: "Nothing is set up yet. Press Prepare a game (the button at the bottom) to make your first game; the three pictures say you tell the story, the machine answers questions, and your own rules decide fights." },
    { name: "Prep 1 · name the game", storage: false, async open(u) { await prep(u, 1); },
      truth: "First step of setting up. Type any name for your game in the box, then press Next. The other details are optional and folded away." },
    { name: "Prep 2 · the storyline", storage: false, async open(u) { await prep(u, 2); },
      truth: "Say what this storyline is about: a short name and a mission (what the heroes want). If you have no idea, press Suggest a starting situation and the app fills the mission and starting point; you still type a short name yourself. Next waits until there is a name." },
    { name: "Prep 2 · after a suggestion", storage: false, async open(u) { await prep(u, 2); await click(u, "button", "Suggest a starting situation"); },
      truth: "The app wrote a mission and starting point for you. The one empty box left is the short storyline name: type a few words from the mission there, then press Next. Undo the suggestion takes it back." },
    { name: "Prep 3 · protagonists", storage: false, async open(u) { await prep(u, 3); },
      truth: "Name your hero (the character you will play). Type a name and press Next; you can add more than one." },
    { name: "Prep 4 · plot sheet", storage: false, async open(u) { await prep(u, 4); },
      truth: "Choose how long and how shaped the story is. Standard is already picked and is the one to use first time; press Next." },
    { name: "Prep 5 · plot nodes", storage: false, async open(u) { await prep(u, 5); },
      truth: "Optionally write a few things the story can reach for later (problems, findings, questions). You can leave them empty and press Start playing." },
    // ---- the Table: fresh game, mid-game
    { name: "Table · a new game", storage: false, async open(u) { await prep(u, 5); await click(u, "button", "Start playing"); },
      truth: "The game is made but one thing is left before play: say where the story opens. Press Write the starting point (the button at the bottom) and write a line or two; then the card will say to open the first scene." },
    { name: "Table · mid-game", async open(u) { await tab(u, "Table"); },
      truth: "A game in progress: 2 of 11 boxes on the road are crossed, and a scene is open that has already had its beat. Keep playing it out in your head (Ask when you don't know a fact); when the moment is over, go back to the scene and close it. The orange dot means something is waiting there." },
    { name: "Whole track", async open(u) { await tab(u, "Table"); await click(u, "#plot-header"); },
      truth: "This shows how far the story has come: each box is one big turn in the story; crossed boxes are done. When all are crossed the storyline ends. Close it to go back." },
    { name: "Help", async open(u) { await tab(u, "Table"); await click(u, "#btn-help"); },
      truth: "Help for the screen you were on. Read it if you want; close it (tap above it or drag it down) to go back." },
    // ---- after each kind of result
    { name: "Beat · choosing", async open(u) { await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); },
      truth: "Calling a plot beat (a turn in the story). Pick I know roughly what happens next (Modified proposal) if you have an idea, or I don't know (Random prompt) if not. Not now closes it." },
    { name: "Beat · the card", async open(u) { await beatCard(u, "Random prompt", [[10, 7], [20, 3]]); },
      truth: "The beat says something that happens in the story. Read it, play it out in your head or on paper, then answer: did it change where the story is going? It mattered crosses a box on the road; It didn't matter leaves the road as it is." },
    { name: "Beat · an empty slot", async open(u) { await beatCard(u, "Random prompt", [[10, 5], [10, 9]]); },
      ask: "The beat names a kind of thing. What do you do about that part?",
      truth: "The beat wants a notable character, but this plot sheet keeps no list of them. Make up a new one or pick one from your cast (or ignore that part), then read it, play it out, and judge it: It mattered crosses a box, It didn't matter does not." },
    { name: "Ask · the question", async open(u) { await toAsk(u, "Yes or No"); },
      truth: "Type a yes-or-no question about the story (e.g. Is the gate guarded?) and press Ask. The answer is the dice's; you decide what it means." },
    { name: "Ask · a yes or no answer", async open(u) { await toAsk(u, "Yes or No"); await u.dice([[10, 8]]); await rolled(u, () => click(u, "[data-bot=next-move]")); await show(u); },
      ask: "What do you do with this answer?",
      truth: "The answer is shown on the card. Decide what it means for the story and carry on playing; the question/beat chips are optional. You can re-roll, note it, or keep the card." },
    { name: "Ask · two answers to pick", async open(u) { await tab(u, "Setup"); await section(u, "Settings"); await click(u, "#screen button", "Show everything").catch(() => {}); await toAsk(u, "Yes or No"); await u.eval(() => { const c = [...document.querySelectorAll("#screen input[type=checkbox]")].find((x) => /bias|expect|lean|tilt/i.test((x.closest("label") || {}).textContent || "")); if (c && !c.checked) c.click(); }); await u.dice([[10, 2], [10, 9]]); await rolled(u, () => click(u, "[data-bot=next-move]")); await show(u); },
      truth: "The dice rolled twice; pick the one of the two answers that fits the story better. Nothing is kept until you pick." },
    { name: "Ask · a describing answer", async open(u) { await toAsk(u, "Descriptive"); await u.dice([[10, 4], [100, 37]]); await rolled(u, () => click(u, "#screen button", "Someone")); await show(u); },
      truth: "The answer is a few words to imagine from, not a fact to obey. Read it, turn it into something in your story, and carry on." },
    // ---- the scene: opening, mid, closing
    { name: "Scene · none open", storage: true, async open(u) { await start(u, noScene); await toScene(u, "This scene"); },
      truth: "No scene is open. Start one: press Roll a scene opener to let the dice say how it begins, or Open it myself if you already know." },
    { name: "Scene · after the opener", async open(u) { await start(u, noScene); await toScene(u, "This scene"); await u.dice([[20, 7]]); await rolled(u, () => click(u, "[data-bot=next-move]")); },
      truth: "The scene is open and the line says how it begins. Imagine it, play it, and when you don't know what happens next press Call this scene's beat. Close the scene when it has run its course." },
    { name: "Scene · in the middle", async open(u) { await toScene(u, "This scene"); },
      truth: "A scene is going on. Keep playing; if things drag, press Intervention for a surprise; when the scene is done, press Close the scene." },
    { name: "Scene · an intervention", async open(u) { await toScene(u, "This scene"); await u.dice([[100, 12]]); await rolled(u, () => click(u, "#screen button, #action-bar button", "Intervention")); await show(u); },
      truth: "The intervention roll says whether something interrupts the scene and what. Fit it into the story and keep playing." },
    { name: "Scene · it ends", async open(u) { await toScene(u, "This scene"); await u.dice([[20, 14]]); await click(u, "#action-bar button, #screen button", "Close the scene"); await u.wait(500); },
      ask: "Is the scene over? What now?",
      truth: "The scene is over; the closing line says how it ends. Everything is already saved in the journal. Next: Open the next scene, or Write it down to add your own words." },
    { name: "Scene · roll a table", async open(u) { await toScene(u, "Roll a table"); await click(u, "#screen button", "Trouble"); await u.dice([[20, 6], [20, 15]]); await rolled(u, () => click(u, "[data-bot=next-move]")); await show(u); },
      truth: "Pick what is going on (exploring, fighting, discovering, meeting someone), then roll one of its tables for a detail to fit into the scene. Optional: only when you want an idea." },
    { name: "Scene · the last one ends", storage: true, async open(u) { await start(u, (s) => { finished(s); s.games[0].scopes[0].openScene = { id: "sc-last", openedAt: Date.now() - 20 * 60000, opener: "A quiet morning at the gate", interventions: [] }; }); await toScene(u, "This scene"); await u.dice([[20, 14]]); await click(u, "#action-bar button, #screen button", "Close the scene"); await u.wait(500); },
      ask: "The storyline was already finished. What now?",
      truth: "This scene is closed and the storyline it belonged to is already finished, so no more scenes are due in it. Read the story back, or start the next storyline." },
    { name: "Ending a storyline by hand", async open(u) { await tab(u, "Table"); await click(u, "#screen summary", "Track options"); await click(u, "#screen button", "End this storyline"); await click(u, ".modal button", "End the storyline"); await u.wait(400); },
      ask: "What do you do now?",
      truth: "You declared the storyline finished. Write how it ended in your own words first; then start a new plot sheet for what comes next, or stay." },
    // ---- the timed beat, the full track, the ending
    { name: "A timed beat fires", async open(u) { await start(u, beforeMark); await beatCard(u, "Random prompt", [[10, 3], [20, 3]]); await click(u, "#screen button, .modal button", "It mattered"); await u.wait(400); },
      truth: "You had marked this step on the road for an event; you reached it, so that event happens now. Press Play it and work it into the story." },
    { name: "The track fills", async open(u) { await start(u, nearlyFull); await beatCard(u, "Random prompt", [[10, 3], [20, 3]]); await click(u, "#screen button, .modal button", "It mattered"); await u.wait(400); },
      ask: "Is the story over?",
      truth: "The last box is crossed: this storyline is at its end. Press Write how it ended to finish it in your own words; then you can start another." },
    { name: "Writing the ending", async open(u) { await start(u, nearlyFull); await beatCard(u, "Random prompt", [[10, 3], [20, 3]]); await click(u, "#screen button, .modal button", "It mattered"); await u.wait(400); await click(u, ".modal button", "Write how it ended"); },
      truth: "Answer the questions in your own words (how it ended, what it cost, what is left open) and save. This marks the storyline finished." },
    { name: "Table · finished", async open(u) { await start(u, finished); await tab(u, "Table"); },
      ask: "Is there anything left to do in this storyline?",
      truth: "This storyline is finished and written down. Nothing is waiting; you can read it back in the Story tab or start the next storyline." },
    // ---- coming back another day; something going wrong
    { name: "Coming back two days later", async open(u) { await start(u, awayTwoDays); await tab(u, "Table"); },
      ask: "What was happening when you last played?",
      truth: "You are back in the same game. Last time lists the latest things that happened; the scene is still open and has had its beat, so play it out and close it (Back to the scene), or Read it all to remember more." },
    { name: "Asking with no game", storage: false, async open(u) { await click(u, "#screen button, #action-bar button", "Ask").catch(async () => { await tab(u, "Table"); await click(u, "[data-bot=machine-ask]"); }); },
      truth: "There is no game yet, so nothing you roll here is kept. Prepare a game first (or roll just to try)." },
    // ---- the Story and Setup tabs
    { name: "Journal", async open(u) { await story(u, "Journal"); },
      truth: "The record of everything that happened, newest scene first. Read it; Write it down adds your own words. Nothing to do here unless you want to." },
    { name: "Plot nodes", async open(u) { await story(u, "Plot nodes"); },
      truth: "Your lists of things the story can reach for. Tap one to use or edit it, or Edit all nodes to write several at once. Optional." },
    { name: "Edit all nodes", async open(u) { await story(u, "Plot nodes"); await click(u, "#screen button", "Edit all nodes"); },
      truth: "Every slot is a box: write or change any, then press Save (one Save keeps them all). Cancel throws the changes away." },
    { name: "Cast", async open(u) { await story(u, "Cast"); },
      truth: "The people and places in your story. Add one or tap one to edit it. Optional." },
    { name: "Files", async open(u) { await story(u, "Files"); },
      truth: "A place to keep maps, character sheets, pictures and voice notes for this game. Optional." },
    { name: "Dice", async open(u) { await story(u, "Dice"); },
      truth: "Charts of the dice rolled so far. Nothing to do; just for reading." },
    { name: "Home", async open(u) { await setupTab(u, "Home"); },
      truth: "Your games. The current one is shown; go back to playing with the button at the bottom, or start a new game or storyline." },
    { name: "Forge", async open(u) { await setupTab(u, "Forge"); await u.dice([[20, 9], [20, 4], [20, 14], [20, 11], [20, 2], [20, 17]]); await rolled(u, () => click(u, "#action-bar button", "Roll a whole plot seed")); },
      truth: "Idea generators for preparing a story. This rolled a starting situation; Keep it sends a line to where you want it. Optional." },
    { name: "My tables", async open(u) { await setupTab(u, "My tables"); },
      truth: "Make your own random lists by pasting a numbered list, then roll them. Optional." },
    { name: "Rules", async open(u) { await setupTab(u, "Rules"); },
      truth: "Look up a rule or a word. Search or open a section. Nothing to do here unless you want to know something." },
    { name: "Tutorial", async open(u) { await setupTab(u, "Tutorial"); },
      truth: "The guide: a quick start and a full walkthrough. Read the quick start first." },
    { name: "Settings", async open(u) { await setupTab(u, "Settings"); },
      truth: "Look, sound, saving and backups. Export JSON saves a copy of your games. Leave the danger zone alone." },
  ],
};
