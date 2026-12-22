/* The rulebook block (npx play-bots rules): the books' rules checked against the running app.
   dice   — the faces really are fair, and the Rule of Bias really keeps the lowest of two
   cases  — the books' worked examples and the edges of their tables, with the dice set
   random — many ordinary rolls, each worked out again by the referee from the books' tables
   data   — numbers in the transcribed tables changed one at a time; the checks must notice
   Every reading is the JSON the result card carries in `data-bot-json`, never the app's code. */
const REF = require("./referee");


const { boot, click, tab, section, toAsk, toScene, rolled, askYesNo, tick } = require("./u-helpers");
const scopeOf = async (u) => {
  const st = await u.eval(() => JSON.parse(localStorage.getItem("umState") || "null"));
  const g = st && st.games.find((x) => x.id === st.activeGameId);
  const s = g && g.scopes.find((x) => x.id === g.activeScopeId);
  return s ? { ...s, volatile: !!st.settings.disruptionVolatile, nodesBefore: s.nodes } : null;
};
// The referee's verdict on one reading, for one rule (or all of them).
// The runner does not await expect/check, so the verdict is worked out while the reading is made.
async function judge(r, scope, rule) {
  const { out } = await REF.check(r, scope);
  return out.filter((f) => !rule || f.rule === rule).map((f) => f.message);
}
async function judged(r, scope, rule) { Object.defineProperty(r, "probs", { value: await judge(r, scope, rule), enumerable: false }); return r; }
const verdict = (r) => r.probs || [];

// SUM tables by what they are for (SUM pp. 4–11).
const SUM_SITUATIONS = [["Exploring", 0], ["Fighting", 0], ["Discovering", 0], ["Meeting someone", 0]];

module.exports = {
  // The app's dice are crypto.getRandomValues on a Uint32Array(1); the hook in index.js turns a
  // queued face into the value that makes core.die(sides) return it.
  setDice: "(list) => { window.__pbQueue = list.map(([sides, v]) => v); }",
  setup: (u) => boot(u),

  dice: [
    { id: "yes-no-d10-is-fair", rule: "yesno-d10", rolls: 400, prepare: (u) => toAsk(u, "Yes or No"), roll: askYesNo, value: (r) => r.options[0].roll, expect: { faces: 10 } },
    { id: "sum-d20-is-fair", rule: "sum-table", rolls: 400, prepare: async (u) => { await toScene(u, "Roll a table"); await click(u, "#screen button", "Neutral"); },
      roll: (u) => rolled(u, () => click(u, "[data-bot=next-move]")), value: (r) => r.kept, expect: { faces: 20 } },
    // SUM p.3: favourable = roll twice, keep the lowest. Two fair d20s, lowest kept: P(k) = (41 − 2k) / 400.
    { id: "sum-keep-lowest-shape", rule: "sum-bias", rolls: 500, prepare: async (u) => { await toScene(u, "Roll a table"); await click(u, "#screen button", "Favourable"); },
      roll: (u) => rolled(u, () => click(u, "[data-bot=next-move]")), value: (r) => r.kept,
      expect: { dist: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [String(i + 1), (41 - 2 * (i + 1)) / 400])) } },
  ],

  cases: [
    // PUM p.12 — the ends of the Yes/No column.
    { id: "yes-no-1-is-strong-no", kind: "edge", rule: "yesno-d10", cite: "PUM — Oracles, p. 12", dice: [[10, 1]],
      setup: (u) => toAsk(u, "Yes or No"), run: askYesNo, expect: (r) => (r.options[0].answer === "Strong no" ? [] : [`1 should read "Strong no", the app says "${r.options[0].answer}"`]) },
    { id: "yes-no-10-is-strong-yes", kind: "edge", rule: "yesno-d10", cite: "PUM — Oracles, p. 12", dice: [[10, 10]],
      setup: (u) => toAsk(u, "Yes or No"), run: askYesNo, expect: (r) => (r.options[0].answer === "Strong yes" ? [] : [`10 should read "Strong yes", the app says "${r.options[0].answer}"`]) },
    // PUM p.8 — with a bias PUM rolls twice and the player picks; nothing is kept for them.
    { id: "pum-bias-offers-both", kind: "edge", rule: "yesno-bias-pick", cite: "PUM — Oracles, p. 8", dice: [[10, 2], [10, 9]],
      setup: async (u) => { await toAsk(u, "Yes or No"); await tick(u, "bias", true); }, run: askYesNo,
      expect: (r) => [r.options.length === 2 ? null : `two answers should be offered, the app offers ${r.options.length}`, r.needsChoice ? null : "the app chose for the player"].filter(Boolean) },
    // PUM p.12 — the d100 enrichment pairs two faces to one word: 99 and 100 share the last.
    { id: "description-99-and-100-share-a-word", kind: "edge", rule: "enrich-d100", cite: "PUM — Oracles, p. 12", dice: [[10, 4], [100, 99]],
      setup: (u) => toAsk(u, "Descriptive"), run: async (u) => judged(await rolled(u, () => click(u, "#screen button", "Someone")), null, "enrich-d100"),
      expect: verdict },
    { id: "description-1-is-the-first-word", kind: "edge", rule: "enrich-d100", cite: "PUM — Oracles, p. 12", dice: [[10, 1], [100, 1]],
      setup: (u) => toAsk(u, "Descriptive"), run: async (u) => judged(await rolled(u, () => click(u, "#screen button", "Someone")), null, "enrich-d100"),
      expect: verdict },
    // PUM p.24 — the granular bands meet without a gap: 18 and 19 on "no way" fall either side.
    { id: "granular-band-edge", kind: "edge", rule: "granular-d100", cite: "PUM — Granular Yes/No, p. 24", dice: [[100, 19]],
      setup: async (u) => { await toAsk(u, "Granular"); await click(u, "#screen button", "no way"); }, run: askYesNo,
      expect: (r) => (r.answer === "No" ? [] : [`19 on "no way" should read "No", the app says "${r.answer}"`]) },
    // PUM p.11 worked example, read against the plot sheet (ruling A2): Random prompt → 5 → a notable character.
    { id: "p11-random-prompt-5", kind: "example", rule: "prompt-d10", cite: "PUM — Plot beats, p. 11 (erratum A2, p. 14 sheet wins)", dice: [[10, 5]],
      setup: async (u) => { await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); },
      run: (u) => rolled(u, () => click(u, ".modal button, #screen button", "Random prompt")),
      expect: (r) => (/notable character/i.test(r.text) ? [] : [`5 should be "Meet or recall a notable character", the app says "${r.text}"`]) },
    // PUM p.14 — the proposal column's last face.
    { id: "proposal-10", kind: "edge", rule: "proposal-d10", cite: "PUM — Plot beats, p. 14", dice: [[10, 10]],
      setup: async (u) => { await tab(u, "Table"); await click(u, "[data-bot=machine-beat]"); },
      run: async (u) => { const sc = await scopeOf(u); return judged(await rolled(u, () => click(u, ".modal button, #screen button", "Modified proposal")), sc, "proposal-d10"); },
      expect: verdict },
    // PUM p.9 — the disruption die: 1 is a random prompt.
    { id: "disruption-1-is-a-prompt", kind: "edge", rule: "disruption-die", cite: "PUM — Optional rules, p. 9", dice: [[10, 6], [10, 1]],
      setup: async (u) => { await boot(u, (s) => { s.settings.disruptionDie = true; }); await toAsk(u, "Yes or No"); }, run: askYesNo,
      expect: (r) => (r.disruption && r.disruption.fires === "prompt" ? [] : [`a disruption 1 should fire a random prompt, the app says ${JSON.stringify(r.disruption)}`]) },
    { id: "disruption-3-is-quiet", kind: "edge", rule: "disruption-die", cite: "PUM — Optional rules, p. 9", dice: [[10, 6], [10, 3]],
      setup: async (u) => { await boot(u, (s) => { s.settings.disruptionDie = true; }); await toAsk(u, "Yes or No"); }, run: askYesNo,
      expect: (r) => (r.disruption && !r.disruption.fires ? [] : [`a disruption 3 should do nothing outside a volatile situation, the app says ${JSON.stringify(r.disruption)}`]) },
    { id: "volatile-5-is-a-proposal", kind: "edge", rule: "disruption-die", cite: "PUM — Optional rules, p. 9", dice: [[10, 6], [10, 5]],
      setup: async (u) => { await boot(u, (s) => { s.settings.disruptionDie = true; s.settings.disruptionVolatile = true; }); await toAsk(u, "Yes or No"); }, run: askYesNo,
      expect: (r) => (r.disruption && r.disruption.fires === "proposal" ? [] : [`a volatile disruption 5 should fire a proposal, the app says ${JSON.stringify(r.disruption)}`]) },
    // SUM p.3 — Rule of Bias: favourable keeps the lowest, trouble the highest.
    { id: "favourable-keeps-lowest", kind: "edge", rule: "sum-bias", cite: "SUM — Rule of Bias, p. 3", dice: [[20, 13], [20, 7]],
      setup: async (u) => { await toScene(u, "Roll a table"); await click(u, "#screen button", "Favourable"); }, run: (u) => rolled(u, () => click(u, "[data-bot=next-move]")),
      expect: (r) => (r.kept === 7 ? [] : [`13 and 7, favourable, should keep 7; the app kept ${r.kept}`]) },
    { id: "trouble-keeps-highest", kind: "edge", rule: "sum-bias", cite: "SUM — Rule of Bias, p. 3", dice: [[20, 13], [20, 7]],
      setup: async (u) => { await toScene(u, "Roll a table"); await click(u, "#screen button", "Trouble"); }, run: (u) => rolled(u, () => click(u, "[data-bot=next-move]")),
      expect: (r) => (r.kept === 13 ? [] : [`13 and 7, trouble, should keep 13; the app kept ${r.kept}`]) },
    // Every printed table covers its die with no gap and no overlap — read from what the app serves.
    { id: "every-table-tiles-its-die", kind: "edge", rule: "sum-table", cite: "SUM — every table, pp. 4–11 · PUM p. 24",
      run: (u) => u.eval(async () => {
        const s = await import("./data-sum.js"), o = await import("./data-pum-oracles.js");
        const holes = [];
        for (const t of s.SUM_TABLES) { const seen = new Array(t.die + 1).fill(0); for (const [lo, hi] of t.rows) for (let k = lo; k <= hi; k++) seen[k]++; for (let k = 1; k <= t.die; k++) if (seen[k] !== 1) holes.push(`${t.id} face ${k} is covered ${seen[k]}×`); }
        for (const [reg, g] of Object.entries(o.GRANULAR)) for (let b = 0; b < 7; b++) { const seen = new Array(101).fill(0); for (const [, bands] of g.rows) for (let k = bands[b][0]; k <= bands[b][1]; k++) seen[k]++; for (let k = 1; k <= 100; k++) if (seen[k] !== 1) holes.push(`granular ${reg} band ${b + 1} face ${k} is covered ${seen[k]}×`); }
        return holes;
      }),
      expect: (holes) => holes.slice(0, 3) },
  ],

  random: [
    { id: "yes-no-answers", rule: "yesno-d10", count: 60, make: async (u) => { await toAsk(u, "Yes or No"); const regs = ["Deterministic", "Subjective", "Conversation"]; await click(u, "#screen button", regs[Math.floor(Math.random() * 3)]); return judged(await askYesNo(u), null); }, check: verdict },
    { id: "granular-answers", rule: "granular-d100", count: 40, make: async (u) => { await toAsk(u, "Granular"); const b = ["no way", "hardly", "unlikely", "neutral", "likely", "surely", "certain"]; await click(u, "#screen button", b[Math.floor(Math.random() * 7)]); return judged(await askYesNo(u), null); }, check: verdict },
    { id: "descriptive-answers", rule: "descriptive-d10", rules: ["descriptive-d10", "enrich-d100"], count: 30, make: async (u) => { await toAsk(u, "Descriptive"); return rolled(u, () => click(u, "#screen button", ["Someone", "Place", "Object", "Hazard", "Mood", "Notice"][Math.floor(Math.random() * 6)])).then((r) => judged(r, null)); }, check: verdict },
    { id: "story-answers", rule: "story-d10", rules: ["story-d10", "enrich-d100"], count: 30, make: async (u) => { await toAsk(u, "Story"); return rolled(u, () => click(u, "#screen button", ["Discovery", "Problem", "Intent", "Activity", "Reason", "Explain"][Math.floor(Math.random() * 6)])).then((r) => judged(r, null)); }, check: verdict },
    { id: "quantifier-answers", rule: "quantifier-d10", count: 20, make: async (u) => { await toAsk(u, "Quantifiers"); return rolled(u, () => click(u, "#screen button", ["How many", "How good", "How hard"][Math.floor(Math.random() * 3)])).then((r) => judged(r, null)); }, check: verdict },
    { id: "plot-beats", rule: "prompt-d10", rules: ["prompt-d10", "proposal-d10", "abcd-d10", "node-roll", "node-die"], count: 40,
      make: async (u) => { await tab(u, "Table"); await u.eval(() => { const b = [...document.querySelectorAll("#screen button")].find((x) => /didn.t matter/i.test(x.textContent)); if (b) b.click(); }); await u.wait(100); const scope = await scopeOf(u); await click(u, "[data-bot=machine-beat]"); const r = await rolled(u, () => click(u, ".modal button, #screen button", Math.random() < 0.5 ? "Random prompt" : "Modified proposal")); return judged(r, scope); },
      check: verdict },
    { id: "sum-tables", rule: "sum-table", rules: ["sum-table", "sum-bias"], count: 40,
      make: async (u) => { await toScene(u, "Roll a table"); await click(u, "#screen button", SUM_SITUATIONS[Math.floor(Math.random() * 4)][0]); await click(u, "#screen button", ["Neutral", "Favourable", "Trouble"][Math.floor(Math.random() * 3)]); return judged(await rolled(u, () => click(u, "[data-bot=next-move]")), null); },
      check: verdict },
    { id: "gum-tables", rule: "gum-roll", count: 30,
      make: async (u) => { await tab(u, "Setup"); await section(u, "Forge"); await click(u, ".forge-nav button", ["Plot seed", "World", "Characters"][Math.floor(Math.random() * 3)]); const n = await u.eval(() => [...document.querySelectorAll("#screen button")].filter((b) => /^d(20|100|\d+)$/.test(b.textContent.trim())).length); return rolled(u, () => u.eval((k) => { const bs = [...document.querySelectorAll("#screen button")].filter((b) => /^d(20|100|\d+)$/.test(b.textContent.trim())); bs[k % bs.length].click(); }, Math.floor(Math.random() * Math.max(1, n)))).then((r) => judged(r, null)); },
      check: verdict },
  ],

  // Numbers in the transcribed tables, changed one at a time; a case or a random check must notice.
  data: [
    { file: "data-sum.js", pattern: "\\[(\\d+), \\d+, \"", count: 4 },
    { file: "data-sum.js", pattern: "\\[\\d+, (\\d+), \"", count: 3 },
    { file: "data-pum-oracles.js", pattern: "\\[\\[(\\d+), \\d+\\]", count: 3 },
  ],
};
