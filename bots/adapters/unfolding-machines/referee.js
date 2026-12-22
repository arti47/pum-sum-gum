/* The referee — works every result out again from the books' own tables and compares it with
   what the app showed. The tables are the books' (the project's data-*.js files are page-by-page
   transcriptions of the three PDFs, checked row by row against them); the procedures — which
   die, which row, keep-low / keep-high, which word a d100 lands on — are written here from the
   rulebook (docs/rules/*.md), never imported from the app's src/. */
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.resolve(__dirname, "..", "..", "..");
let BOOK = null;
async function book() {
  if (BOOK) return BOOK;
  const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
  const [o, p, s, g] = await Promise.all(["data-pum-oracles.js", "data-pum-plot.js", "data-sum.js", "data-gum.js"].map(load));
  BOOK = { o, p, s, g };
  return BOOK;
}

// The book's procedures, restated.
const byRange = (rows, n) => { for (const r of rows) if (n >= r[0] && n <= r[1]) return r[2]; return null; };
const pairWord = (rows, d100) => rows[Math.ceil(d100 / 2) - 1];            // a word per two faces (pp. 12–13)
const slotOf = (roll) => Math.ceil(roll / 2) - 1;                          // slot 1-2, 3-4… (p. 6)
const inDie = (v, n) => Number.isInteger(v) && v >= 1 && v <= n;
const bad = (rule, message) => ({ rule, type: "rules", message });

// One result card's reading → [{ rule, message }]. Each finding names the rule it breaks; the
// caller reports every rule the reading exercised through ctx.verify, clean or not.
async function check(r, scope) {
  const B = await book();
  const out = [], ran = new Set();
  const use = (rule) => ran.add(rule);
  if (!r || !r.kind) return { ran, out };

  if (r.kind === "yesno") {
    use("yesno-d10");
    const rows = B.o.YES_NO[r.register] && B.o.YES_NO[r.register].rows;
    if (!rows) out.push(bad("yesno-d10", `Unknown Yes/No register "${r.register}"`));
    for (const o of r.options || []) {
      if (!inDie(o.roll, 10)) out.push(bad("yesno-d10", `A Yes/No d10 showed ${o.roll}`));
      else if (rows && rows[o.roll - 1] !== o.answer) out.push(bad("yesno-d10", `${r.register} ${o.roll}: the book says "${rows[o.roll - 1]}", the app says "${o.answer}"`));
    }
    if (r.bias) { use("yesno-bias-pick"); if ((r.options || []).length !== 2) out.push(bad("yesno-bias-pick", `A biased Yes/No rolled ${(r.options || []).length} dice, the book says two`)); if (r.chosen === undefined && !r.needsChoice) out.push(bad("yesno-bias-pick", "A biased Yes/No was settled without the player's pick")); }
    else if ((r.options || []).length !== 1) out.push(bad("yesno-d10", "An unbiased Yes/No rolled more than once"));
  }
  if (r.kind === "granular") {
    use("granular-d100");
    const col = B.o.GRANULAR_BANDS.findIndex((b) => b.id === r.band || b === r.band);
    const reg = B.o.GRANULAR[r.register];
    if (!inDie(r.roll, 100)) out.push(bad("granular-d100", `A granular d100 showed ${r.roll}`));
    else if (reg && col >= 0) {
      const want = (reg.rows.find(([, bands]) => r.roll >= bands[col][0] && r.roll <= bands[col][1]) || [])[0];
      if (want !== r.answer) out.push(bad("granular-d100", `${r.register}/${r.band} ${r.roll}: the book says "${want}", the app says "${r.answer}"`));
    }
  }
  if (r.kind === "oracle") {
    const fam = r.family;
    const list = fam === "quantifier" ? B.o.QUANTIFIERS : fam === "story" ? B.o.STORY : B.o.DESCRIPTIVE;
    const rule = fam === "quantifier" ? "quantifier-d10" : fam === "story" ? "story-d10" : "descriptive-d10";
    use(rule);
    const t = list.find((x) => x.id === r.oracleId);
    if (!inDie(r.roll, 10)) out.push(bad(rule, `An oracle d10 showed ${r.roll}`));
    else if (!t) out.push(bad(rule, `Unknown oracle ${r.oracleId}`));
    else if (t.rows[r.roll - 1] !== r.answer) out.push(bad(rule, `${t.name} ${r.roll}: the book says "${t.rows[r.roll - 1]}", the app says "${r.answer}"`));
    if (fam === "quantifier" && r.enrichment) out.push(bad("quantifier-d10", "A quantifier was enriched; the book never enriches one"));
    if (r.enrichment) {
      use("enrich-d100");
      const et = fam === "story" ? B.o.FOCUS : B.o.DESCRIPTION;
      if (!inDie(r.enrichment.roll, 100)) out.push(bad("enrich-d100", `An enrichment d100 showed ${r.enrichment.roll}`));
      else if (pairWord(et.rows, r.enrichment.roll) !== r.enrichment.word) out.push(bad("enrich-d100", `${et.name} ${r.enrichment.roll}: the book says "${pairWord(et.rows, r.enrichment.roll)}", the app says "${r.enrichment.word}"`));
    }
  }
  if (r.disruption) {
    use("disruption-die");
    const d = r.disruption, D = B.p.DISRUPTION;
    if (!inDie(d.roll, 10)) out.push(bad("disruption-die", `The disruption d10 showed ${d.roll}`));
    else {
      const max = scope && scope.volatile ? D.proposalFaceMaxVolatile : D.proposalFaceMaxDefault;
      const want = d.roll === D.promptFace ? "prompt" : d.roll >= D.proposalFaceMin && d.roll <= max ? "proposal" : null;
      if ((want || null) !== (d.fires || null)) out.push(bad("disruption-die", `Disruption ${d.roll}${scope && scope.volatile ? " (volatile)" : ""}: the book says ${want || "nothing"}, the app says ${d.fires || "nothing"}`));
    }
  }
  if (r.kind === "sum") {
    use("sum-table"); use("sum-bias");
    const t = B.s.SUM_TABLES.find((x) => x.id === r.tableId);
    const n = (r.rolls || []).length;
    if (!t) out.push(bad("sum-table", `Unknown SUM table ${r.tableId}`));
    else {
      for (const v of r.rolls || []) if (!inDie(v, t.die)) out.push(bad("sum-table", `A ${t.name} d${t.die} showed ${v}`));
      const want = r.bias === "low" ? Math.min(...r.rolls) : r.bias === "high" ? Math.max(...r.rolls) : r.rolls[0];
      if ((r.bias === "none" ? 1 : 2) !== n) out.push(bad("sum-bias", `Bias ${r.bias} rolled ${n} dice; the book says ${r.bias === "none" ? "one" : "two"}`));
      if (want !== r.kept) out.push(bad("sum-bias", `Bias ${r.bias} on ${r.rolls.join(",")}: the book keeps ${want}, the app kept ${r.kept}`));
      if (byRange(t.rows, r.kept) !== r.answer) out.push(bad("sum-table", `${t.name} ${r.kept}: the book says "${byRange(t.rows, r.kept)}", the app says "${r.answer}"`));
      if (t.section === "controller") use("scene-arc");
      else if (["exploration", "battle", "discovery"].includes(t.section)) use("scene-emulation");
      else use("character-emulation");
    }
  }
  if (r.kind === "beat" && r.node && r.node.chosen) { use("node-deliberate"); return { ran, out }; }
  if (r.kind === "beat") {
    const sheet = scope && B.p.PLOT_SHEETS.find((s) => s.id === scope.sheetId);
    if (r.beatType === "proposal") {
      use("proposal-d10");
      if (!inDie(r.roll, 10)) out.push(bad("proposal-d10", `A proposal d10 showed ${r.roll}`));
      else if (B.p.MODIFIED_PROPOSALS[r.roll - 1] !== r.text) out.push(bad("proposal-d10", `Proposal ${r.roll}: the book says "${B.p.MODIFIED_PROPOSALS[r.roll - 1]}", the app says "${r.text}"`));
    } else if (r.beatType === "prompt") {
      use("prompt-d10");
      const col = scope && scope.customPrompts && scope.customPrompts.length === 10 ? scope.customPrompts : sheet && sheet.prompts;
      if (scope && scope.customPrompts) use("custom-prompts");
      if (!inDie(r.roll, 10)) out.push(bad("prompt-d10", `A prompt d10 showed ${r.roll}`));
      else if (col && col[r.roll - 1] && col[r.roll - 1].label !== r.text) out.push(bad("prompt-d10", `${sheet ? sheet.name : "?"} prompt ${r.roll}: the sheet says "${col[r.roll - 1].label}", the app says "${r.text}"`));
      if (r.event) {
        use("abcd-d10");
        const t = B.p.ABCD[r.event.letter];
        if (!inDie(r.event.roll, 10) || !t || t.rows[r.event.roll - 1] !== r.event.text) out.push(bad("abcd-d10", `${r.event.letter} ${r.event.roll}: the book says "${t && t.rows[r.event.roll - 1]}", the app says "${r.event.text}"`));
      }
    }
    if (r.node && !r.node.chosen && !r.node.unavailable && r.node.die) {
      use("node-roll"); use("node-die");
      const last = (r.node.rolls || [])[(r.node.rolls || []).length - 1];
      if (last && r.node.slot !== slotOf(last)) out.push(bad("node-roll", `Node roll ${last}: the book's slot is ${slotOf(last) * 2 + 1}-${slotOf(last) * 2 + 2}, the app used slot index ${r.node.slot}`));
      // The fill is read from the record as it was before the roll (scope.nodesBefore).
      const list = scope && scope.nodesBefore && scope.nodesBefore[r.node.categoryId];
      if (r.node.slots && list) {
        const fill = list.slice(0, r.node.slots).filter((x) => x && String(x).trim()).length;
        const want = nodeDieFor(r.node.slots, fill);
        if (want !== r.node.die) out.push(bad("node-die", `A ${r.node.slots}-slot list with ${fill} written rolled 1d${r.node.die}; the book says 1d${want}`));
      }
      if (r.node.rolls && r.node.rolls.length > 1) use("node-destiny");
    }
    if (r.node && r.node.chosen) use("node-deliberate");
  }
  if (r.kind === "gum") {
    use("gum-roll");
    const t = B.g.GUM_TABLES.find((x) => x.id === r.tableId);
    if (!t) out.push(bad("gum-roll", `Unknown GUM table ${r.tableId}`));
    else if (!inDie(r.roll, t.rows.length) || t.rows[r.roll - 1] !== r.answer) out.push(bad("gum-roll", `${t.name} ${r.roll}: the book says "${t.rows[r.roll - 1]}", the app says "${r.answer}"`));
  }
  if (r.kind === "gum-set") {
    use("gum-combine");
    for (const p of r.parts || []) { const sub = await check(p, scope); sub.ran.forEach(use); out.push(...sub.out); }
  }
  if (r.kind === "table") {
    if (!inDie(r.roll, r.die)) out.push(bad("journal-dice", `A My-tables d${r.die} showed ${r.roll}`));
  }
  return { ran, out };
}

// The node die for a list, from the book (p. 25), given what the screen shows.
const nodeDieFor = (slots, fill) => (slots <= 5 ? 10 : fill * 2 < slots ? 10 : 20);

module.exports = { book, check, nodeDieFor, byRange, pairWord, slotOf };
