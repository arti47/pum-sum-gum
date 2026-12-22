/* How a player does things in Unfolding Machines — by the words on screen, the way a person
   would, plus the invisible data-bot readings the referee needs. Every helper goes through
   ctx.page (the acting device) and reports a missing control as a stall. */
const fs = require("fs");
const path = require("path");
const ref = require("./referee");

const wait = (ctx, ms) => ctx.page.waitForTimeout(ms);

// Press the visible control whose words match. "Scope > Label" narrows to the smallest block
// whose text contains Scope (ten sheet cards whose buttons all read the same). With a dialog
// open, only the top dialog is searched unless { page: true }.
async function press(ctx, bot, label, opts = {}) {
  const hit = await ctx.page.evaluate(([want0, o]) => {
    const vis = (n) => n && n.getClientRects().length && !n.closest("[hidden]") && getComputedStyle(n).visibility !== "hidden";
    const txt = (n) => (n.getAttribute("aria-label") && o.aria ? n.getAttribute("aria-label") : (n.textContent || "")).replace(/\s+/g, " ").trim();
    let scope = null, want = want0;
    if (want0.includes(" > ")) { const i = want0.indexOf(" > "); scope = want0.slice(0, i).trim(); want = want0.slice(i + 3).trim(); }
    const modals = [...document.querySelectorAll(".modal")].filter(vis);
    const root = (!o.page && modals.length) ? modals[modals.length - 1] : document;
    let nodes = [...root.querySelectorAll(o.sel || "button, summary, a.btn, [role=button]")]
      .filter((n) => vis(n) && !n.disabled && !n.classList.contains("term"));
    if (scope) {
      const near = (n) => { let a = n.parentElement, d = 0; while (a && d < 9) { const t = (a.textContent || "").replace(/\s+/g, " "); if (t.toLowerCase().includes(scope.toLowerCase())) return t.length; a = a.parentElement; d++; } return -1; };
      const sc = nodes.map((n) => [n, near(n)]).filter(([, d]) => d >= 0).sort((a, b) => a[1] - b[1]);
      nodes = sc.filter(([, d]) => d === (sc[0] || [])[1]).map(([n]) => n);
    }
    const lw = want.toLowerCase();
    const n = nodes.find((x) => txt(x).toLowerCase() === lw)
      || (o.exact ? null : nodes.find((x) => txt(x).toLowerCase().startsWith(lw)))
      || (o.exact ? null : nodes.find((x) => txt(x).toLowerCase().includes(lw)));
    if (!n) return { ok: false, offered: nodes.map(txt).filter(Boolean).slice(0, 40) };
    n.scrollIntoView({ block: "center" });
    n.click();
    return { ok: true, pressed: txt(n) };
  }, [label, opts]);
  await wait(ctx, opts.settle ?? 160);
  if (!hit.ok && ctx.mem.walk) (ctx.mem.walk.missed = ctx.mem.walk.missed || []).push(label);
  if (!hit.ok && !opts.soft) {
    await ctx.find("stall", `No control "${label}" on screen`, `Offered: ${hit.offered.join(" · ")}`, bot);
  }
  return hit.ok;
}

// Type into the first empty field (or the field nearest the words before " > ").
async function fill(ctx, label, text, opts = {}) {
  return ctx.page.evaluate(([l0, v, replace]) => {
    const vis = (n) => n && n.getClientRects().length && !n.closest("[hidden]");
    let scope = null, l = l0;
    if (l0 && l0.includes(" > ")) { scope = l0; }
    const modals = [...document.querySelectorAll(".modal")].filter(vis);
    const box = modals.length ? modals[modals.length - 1] : document.querySelector("#screen");
    let fields = [...box.querySelectorAll("input[type=text], input[type=number], input:not([type]), textarea")].filter(vis);
    if (l) {
      const want = l.toLowerCase();
      const near = (n) => {
        const lab = n.closest("label") || (n.id && box.querySelector(`label[for="${n.id}"]`));
        if (lab && (lab.textContent || "").toLowerCase().includes(want)) return 0;
        if ((n.placeholder || "").toLowerCase().includes(want)) return 1;
        if ((n.getAttribute("aria-label") || "").toLowerCase().includes(want)) return 1;
        let a = n.parentElement, d = 0; while (a && d < 5) { if ((a.textContent || "").toLowerCase().includes(want)) return 2 + d; a = a.parentElement; d++; } return 99;
      };
      const sc = fields.map((f) => [f, near(f)]).filter(([, d]) => d < 99).sort((a, b) => a[1] - b[1]);
      if (sc.length) fields = sc.filter(([, d]) => d === sc[0][1]).map(([f]) => f);
    }
    const f = replace ? fields[0] : (fields.find((x) => !x.value) || fields[0]);
    if (!f) return false;
    f.focus(); f.value = v;
    f.dispatchEvent(new Event("input", { bubbles: true }));
    f.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, [label || "", String(text), !!opts.replace]);
}

// Pick an option in the <select> nearest the words (top dialog first).
async function choose(ctx, label, value) {
  return ctx.page.evaluate(([l, v]) => {
    const modals = [...document.querySelectorAll(".modal")].filter((m) => m.getClientRects().length);
    const box = modals.length ? modals[modals.length - 1] : document.querySelector("#screen");
    const sel = [...box.querySelectorAll("select")].find((s) => ((s.closest("label") || {}).textContent || "").toLowerCase().includes(l.toLowerCase())) || box.querySelector("select");
    if (!sel || ![...sel.options].some((o) => o.value === v)) return false;
    sel.value = v; sel.dispatchEvent(new Event("change", { bubbles: true })); return true;
  }, [label, value]);
}

const hasText = (ctx, re) => ctx.page.evaluate((src) => new RegExp(src, "i").test(document.body.innerText), re.source || String(re));
const modalOpen = (ctx) => ctx.page.evaluate(() => [...document.querySelectorAll(".modal")].some((m) => m.getClientRects().length));
const modalTitle = (ctx) => ctx.page.evaluate(() => { const m = [...document.querySelectorAll(".modal")].pop(); return m ? (m.querySelector("h2") || {}).textContent || "" : ""; });
async function closeModals(ctx) {
  for (let i = 0; i < 5 && (await modalOpen(ctx)); i++) {
    await ctx.page.keyboard.press("Escape");
    await wait(ctx, 120);
  }
}

// The app routes in module state; tab and section are what a player taps.
async function goTab(ctx, bot, label) { await closeModals(ctx); return press(ctx, bot, label, { page: true, sel: ".tab-bar button" }); }
async function goSection(ctx, bot, label) { await closeModals(ctx); return press(ctx, bot, label, { page: true, sel: "#screen .section-nav button", exact: true }); }

// The record, as stored on the device (the referee's view of the state).
const state = (ctx) => ctx.page.evaluate(() => { try { return JSON.parse(localStorage.getItem("umState") || "null"); } catch (_) { return null; } });
async function scopeNow(ctx) {
  const s = await state(ctx);
  if (!s) return null;
  const g = (s.games || []).find((x) => x.id === s.activeGameId);
  const sc = g && (g.scopes || []).find((x) => x.id === g.activeScopeId);
  return sc ? { ...sc, volatile: !!(s.settings && s.settings.disruptionVolatile), game: g } : null;
}

// The newest result card's reading.
async function lastResult(ctx) {
  const all = await ctx.screen.all("result");
  const r = all[all.length - 1];
  try { return r ? JSON.parse(r.json) : null; } catch (_) { return null; }
}

// Check the newest result against the books and report every rule it exercised.
async function referee(ctx, bot, before) {
  const r = await lastResult(ctx);
  if (!r) return null;
  const sc = before || (await scopeNow(ctx));
  const { ran, out } = await ref.check(r, sc);
  for (const rule of ran) await ctx.verify(bot, rule, out.filter((f) => f.rule === rule).map((f) => ({ type: "rules", message: f.message })));
  return r;
}

// --- the walkthrough's record: a picture and a paragraph per step --------------------------
function walkDir() { return path.resolve(__dirname, "..", "..", "reports", "walkthrough"); }
async function step(ctx, info) {
  if (!ctx.mem.walk) return;
  const w = ctx.mem.walk;
  w.n = (w.n || 0) + 1;
  const file = `s${String(w.n).padStart(3, "0")}.jpg`;
  fs.mkdirSync(path.join(walkDir(), "shots"), { recursive: true });
  // A person reads a toast before the next tap; a bot taps faster than they fade. Keep only the newest.
  await ctx.page.evaluate(() => { const t = [...document.querySelectorAll(".toast")]; t.slice(0, -1).forEach((x) => x.remove()); }).catch(() => {});
  try { await ctx.page.screenshot({ path: path.join(walkDir(), "shots", file), type: "jpeg", quality: 70 }); } catch (_) {}
  const r = info.result === false ? null : await lastResult(ctx);
  w.steps.push({ n: w.n, chapter: w.chapter, shot: file, ...info, missed: w.missed || [], reading: info.reading || (info.withResult ? r : null) });
  w.missed = [];
}
function chapter(ctx, title, intro) { if (ctx.mem.walk) { ctx.mem.walk.chapter = title; ctx.mem.walk.chapters.push({ title, intro }); } }

module.exports = { wait, press, fill, choose, hasText, modalOpen, modalTitle, closeModals, goTab, goSection, state, scopeNow, lastResult, referee, step, chapter, walkDir };
