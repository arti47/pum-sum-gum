// The UX bots (npx play-bots ux): tasks a stranger does, in the app's own words, with budgets.
// Words in `terms` come from the books (PUM v9, SUM v8 Rev2, GUM v2.2): what the app must call
// things, and what it must not. Nothing here changes a rule; it only presses what is on screen.
const fs = require("fs");
const path = require("path");
const FIXTURE = fs.readFileSync(path.join(__dirname, "../../../tests/fixtures/mid-session.json"), "utf8");

// Start from a game already in play (the mid-session fixture), the way a returning player opens it.
async function withGame(u) {
  await u.eval((s) => { localStorage.setItem("umState", s); }, FIXTURE);
  await u.page.reload({ waitUntil: "load" });
  await u.eval(() => window.__ux && window.__ux.settle(200, 4000));
}

module.exports = {
  tasks: [
    { id: "prepare-a-game", goal: "Set up your first game from an empty app and reach the table", budget: { taps: 9, seconds: 60 },
      async run(u) {
        // A second attempt (the learning curve) starts from an empty app again.
        if (u.attempt > 1) { await u.eval(() => localStorage.clear()); await u.page.reload({ waitUntil: "load" }); await u.eval(() => window.__ux && window.__ux.settle(200, 4000)); }
        await u.tap("Prepare a game");
        await u.type("Name this game", "The bell of Harrow");
        await u.tap("Next");
        await u.type("Mission", "A temple bell vanished overnight. Find it before the festival.");
        await u.type("Plot scope name", "Find the lost bell");
        await u.tap("Next");
        await u.type("Name", "Ash");
        await u.tap("Next");
        await u.tap("Next");
        await u.tap("Start playing");
        await u.expect("[data-bot=track]", "The plot track appears");
      } },
    { id: "ask-yes-no", goal: "Ask the oracle a yes-or-no question and read the answer", budget: { taps: 3, seconds: 20 },
      async run(u) {
        await withGame(u);
        await u.tap("Ask — PUM · a question");
        await u.type("What do you want to know?", "Is the gate guarded?");
        await u.tap("Ask", { result: true });
        await u.expect("[data-bot=result]", "An answer card appears");
      } },
    { id: "call-a-beat", goal: "Call a plot beat because you don't know what happens next, and judge it", budget: { taps: 4, seconds: 25 },
      async run(u) {
        await withGame(u);
        await u.tap("Beat — PUM · the plot");
        await u.tap("Random prompt", { result: true });
        await u.expect("It mattered", "The beat card offers its judgement");
        await u.tap("It mattered — cross a box");
      } },
    { id: "roll-sum-table", goal: "Roll a SUM table for the place you are exploring", budget: { taps: 4, seconds: 25 },
      async run(u) {
        await withGame(u);
        await u.tap("Scene — SUM · this scene");
        await u.tap("Roll a table");
        await u.tap("Roll Location features", { result: true });
        await u.expect("[data-bot=result]", "A SUM result appears");
      } },
    { id: "close-the-scene", goal: "End the scene you are in", budget: { taps: 3, seconds: 20 },
      async run(u) {
        await withGame(u);
        await u.tap("Scene — SUM · this scene");
        await u.tap("Close the scene", { result: true });
        await u.expect("Closure", "The scene closure is shown");
      } },
    { id: "read-the-journal", goal: "Read back what has happened so far", budget: { taps: 2, seconds: 12 },
      async run(u) {
        await withGame(u);
        await u.tap("Story");
        await u.expect("[data-bot=journal-entry]", "Journal entries are shown");
      } },
    { id: "write-a-node", goal: "Add a new problem to the plot node lists", budget: { taps: 5, seconds: 30 },
      async run(u) {
        await withGame(u);
        await u.tap("Story");
        await u.tap("Plot nodes");
        await u.tap("Edit all nodes");
        await u.type("Potential problems, slot 5-6", "A bridge out on the north road");
        await u.tap("Save");
        await u.expect("A bridge out on the north road", "The node is kept");
      } },
    { id: "find-a-rule", goal: "Find out what a 'random prompt' is", budget: { taps: 4, seconds: 30 },
      async run(u) {
        await withGame(u);
        await u.tap("Setup");
        await u.tap("Rules");
        await u.type("Search the rules…", "random prompt");
        await u.expect("Random prompt", "The rule is found");
      } },
  ],

  // Words a newcomer will not know, and what to say instead.
  jargon: [
    { word: "d10", plain: "a ten-sided die" }, { word: "d20", plain: "a twenty-sided die" }, { word: "d100", plain: "a percentile roll, 1 to 100" },
    { word: "plot node", plain: "a thing the story can reach for" }, { word: "plot beat", plain: "a turn in the story" },
    { word: "modified proposal", plain: "twist the idea you already have" }, { word: "random prompt", plain: "something new happens" },
    { word: "rule of bias", plain: "tilt the roll for or against the heroes" }, { word: "scope", plain: "one storyline" },
    { word: "exposition", plain: "the opening act" },
  ],
  // The glossary chips are how the app explains a word where it is used.
  explained: ".term-row button, .term-chip, .glossary dt, [data-term]",
  help: "#btn-help, details.help-drawer > summary",
  result: "[data-bot=result]",
  dialog: ".modal, [role=dialog]",
  nav: ".tab-bar",

  // The books' own words: what the app must call things.
  terms: [
    { use: "plot track", not: ["progress bar", "quest tracker"] },
    { use: "plot node", not: ["story seed", "plot hook list"] },
    { use: "modified proposal", not: ["twist roll"] },
    { use: "random prompt", not: ["random roll"] },
    { use: "intervention", not: ["interrupt check", "random encounter"] },
    { use: "scene closure", not: ["end-scene roll"] },
    { use: "rule of bias", not: ["advantage", "disadvantage"] },
    { use: "protagonist", not: ["player character sheet", "hit points", "HP"] },
  ],
  screens: ["play/track", "oracles/yesno", "scene/arc", "scene/sum", "journal/entries", "journal/nodes", "more/library", "more/home"],
  interruptTasks: 2,

  // Findings that are the design, with the reason (each checked on a picture).
  accept: [
    { kind: "jargon", why: "every screen's book words are defined one tap away — the ? in the header raises that screen's Help with its glossary chips, and Rules holds all 41 terms; the check counts only definitions already painted on screen" },
    { kind: "out-of-thumb", why: "'Skip to content' is a skip link: it is meant to be the first thing at the top, and is hidden until focused" },
    { kind: "label-not-in-name", screen: "Call a plot beat", why: "each beat call is named by its title (Modified proposal · Random prompt), the words a voice user says; the line beneath is a description, not the label" },
    { kind: "no-primary", why: "each screen's one call is the brass button docked on the wooden rim (Phase 28); the in-page buttons are tinted, not filled, on purpose" },
  ],

  quiz: [
    { q: "How many boxes are left on the plot track?", answer: "() => { const t = document.querySelector('[data-bot=track]'); return t ? (t.dataset.total - t.dataset.crossed) + ' boxes' : 'no track'; }" },
  ],
};
