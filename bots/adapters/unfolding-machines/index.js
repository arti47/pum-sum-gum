/* Unfolding Machines adapter for play-bots — PUM v9 · SUM v8 Rev2 · GUM v2.2, solo.
   Modes:
     solo — a short session through the real screens: open a scene, ask, call beats, judge them,
            roll SUM tables, close the scene. The referee checks every roll against the books.
     tour — the full playthrough: an empty app to four finished storylines (Standard, Journey,
            Customized, Sandbox), every function and every checked rule used at least once,
            each step recorded with a picture for the published walkthrough.
   The dice stay the app's own (crypto); `setDice` queues the next faces through the same
   source, so a set roll still goes through every line of code that ships. */
const fs = require("fs");
const path = require("path");
const F = require("./flows");
const tour = require("./tour");
const RULES = require("./rules");

const MODES = ["solo", "tour"];      // append new modes at the end (seeds derive from the index)

// Installed before the app boots on every page: the dice hook, then (once) the first-launch
// state the play bots want — the notes open, no saved game.
const DICE_HOOK = `(() => {
  if (window.__pbHook) return; window.__pbHook = true; window.__pbQueue = [];
  const real = crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = (buf) => {
    if (buf instanceof Uint32Array && buf.length === 1 && window.__pbQueue.length) { buf[0] = window.__pbQueue.shift() - 1; return buf; }
    return real(buf);
  };
})();`;

module.exports = {
  name: "Unfolding Machines",
  appRoot: ".",
  entry: "/index.html",
  viewport: { width: 390, height: 844 },
  blockRoutes: [],
  modes: MODES,
  quickModes: ["solo"],
  quick: { sessions: 1, scenes: 1, beats: 3 },
  full: { sessions: 2, scenes: 2, beats: 4 },
  modeLabel: (m) => ({ solo: "Solo · one session", tour: "Solo · the full playthrough (four storylines)" }[m] || m),
  seats: () => [{ role: "player", seat: 1 }],
  network: () => null,

  // Service workers would cache across runs; the bots want the files as served.
  initScript: () => DICE_HOOK + `(() => { try { if (localStorage.getItem("bots.init")) return; localStorage.setItem("bots.init", "1"); } catch (_) {} })();`,

  rules: RULES,
  mutants: [
    { id: "yesno-off-by-one", rule: "yesno-d10", file: "src/rules.js", find: "rows[roll - 1]", replace: "rows[roll % 10]" },
    { id: "keep-low-is-high", rule: "sum-bias", file: "src/roller.js", find: 'if (bias === "low") kept = Math.min(...rolls);', replace: 'if (bias === "low") kept = Math.max(...rolls);' },
    { id: "word-pairing", rule: "enrich-d100", file: "src/rules.js", find: "Math.ceil(roll / 2) - 1", replace: "Math.floor(roll / 2)" },
  ],

  screenMap: { "dialog-close": { css: ".modal .modal-actions button:last-child" }, toast: { css: ".toast" } },
  styleHints: { fighter: {}, caster: {}, cautious: {}, chaos: {} },

  async setup(ctx) {
    const p = ctx.bots[0];
    if (ctx.mode === "tour") {
      ctx.mem.walk = { steps: [], chapters: [], n: 0, chapter: "" };
      await tour.startCoverage(ctx);
      return;
    }
    await ctx.act(p, "prepares a game", () => tour.quickPrep(ctx, p));
  },

  async playSession(ctx, si) {
    const p = ctx.bots[0];
    if (ctx.mode === "tour") { if (si === 0) await tour.play(ctx, p); return; }
    await tour.quickSession(ctx, p);
  },

  async finish(ctx) {
    if (ctx.mode !== "tour") return;
    await tour.stopCoverage(ctx);
    const w = ctx.mem.walk;
    fs.mkdirSync(F.walkDir(), { recursive: true });
    const st = await F.state(ctx);
    fs.writeFileSync(path.join(F.walkDir(), "walkthrough.json"), JSON.stringify({
      at: new Date().toISOString(), seed: ctx.seed, chapters: w.chapters, steps: w.steps,
      coverage: ctx.mem.coverage || null, rules: RULES,
      verified: ctx.mem.verified || {}, journal: st ? ((st.games || [])[0] || {}).journal || [] : [],
    }, null, 1));
  },

  async story(ctx) {
    const st = await F.state(ctx);
    const g = st && (st.games || []).find((x) => x.id === st.activeGameId);
    return g ? [...g.journal].reverse().slice(-60).map((e) => ({ kind: e.kind, text: [e.title, e.detail].filter(Boolean).join(" — ") })) : [];
  },

  async invariants(ctx) {
    const out = [];
    const wide = await ctx.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0);
    if (wide > 2) {
      const who = await ctx.page.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > W + 2).slice(-4).map((e) => e.tagName.toLowerCase() + "." + [...e.classList].join(".") + " → " + Math.round(e.getBoundingClientRect().right)).join("; "); }).catch(() => "");
      out.push({ type: "invariant", message: `The page scrolls sideways (${wide}px) — ${who}` });
    }
    const t = await ctx.screen.read("track");
    if (t) {
      const c = +t.crossed, n = +t.total;
      if (c < 0 || c > n) out.push({ type: "invariant", message: `The track shows ${c} of ${n} boxes crossed` });
      if (n > 0 && (c === n) !== (t.resolved === "1")) out.push({ type: "rules", message: `Track ${c}/${n} but resolved=${t.resolved} (PUM p. 7: a full track resolves the scope)` });
    }
    return out;
  },

  // Rules checks (npx play-bots rules) — see rulebook.js.
  rulebook: require("./rulebook"),
  ui: require("./ui"),
  ux: require("./ux"),
  understand: require("./understand"),
  health: { budgets: { loadMs: 6000, bytes: 6_000_000, requests: 150 }, update: { sw: "service-worker.js" } },
  explore: { avoid: [/erase everything/i, /delete the current game/i, /clear the journal/i, /^import/i, /^delete$/i], text: ["", "  ", "x".repeat(400), "<b>bold</b>", "Ünïcödé ✦"] },

  drive: {
    route: "() => (document.body.dataset.tab || '?') + '/' + (document.body.dataset.section || '')",
    stateLines: "() => { const t = document.querySelector('[data-bot=track]'); return t ? ['Track: ' + t.dataset.botCrossed + '/' + t.dataset.botTotal] : []; }",
  },
};
