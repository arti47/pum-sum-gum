/* Shared by the rulebook, ui and ux blocks: driving the app through the screen with play-bots' `u`. */
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..", "..", "..");
const FIXTURE = fs.readFileSync(path.join(ROOT, "tests", "fixtures", "mid-session.json"), "utf8");

// --- driving the app the way a player does -----------------------------------------------------
async function boot(u, patch) {
  const st = JSON.parse(FIXTURE);
  if (patch) patch(st);
  await u.eval((s) => { localStorage.setItem("umState", s); }, JSON.stringify(st));
  await u.page.reload({ waitUntil: "load" });
  await u.wait(400);
}
async function click(u, sel, text) {
  const ok = await u.eval(([s, t]) => {
    const els = [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && !e.disabled);
    const name = (x) => (x.getAttribute("aria-label") || x.textContent).replace(/\s+/g, " ").trim().toLowerCase();
    const w = (t || "").toLowerCase();
    const e = !t ? els[0] : els.find((x) => name(x) === w) || els.find((x) => name(x).startsWith(w)) || els.find((x) => name(x).includes(w));
    if (!e) return false; e.click(); return true;
  }, [sel, text || ""]);
  if (!ok) throw new Error(`No control ${text ? `"${text}"` : sel} on screen`);
  await u.wait(120);
}
const tab = (u, name) => click(u, ".tab-bar button", name);
const section = (u, name) => click(u, "#screen .section-nav button", name);
async function toAsk(u, sec) { await tab(u, "Table"); await click(u, "[data-bot=machine-ask]"); if (sec) await section(u, sec); }
async function toScene(u, sec) { await tab(u, "Table"); await click(u, "[data-bot=machine-scene]"); if (sec) await section(u, sec); }

// Press something that rolls and read the card it deals.
async function rolled(u, press) {
  await u.eval(() => document.querySelectorAll("[data-bot=result]").forEach((e) => e.setAttribute("data-pb-old", "1")));
  await press();
  for (let i = 0; i < 30; i++) {
    const r = await u.eval(() => { const e = document.querySelector("[data-bot=result]:not([data-pb-old])"); return e ? e.getAttribute("data-bot-json") : null; });
    if (r) return JSON.parse(r);
    await u.wait(60);
  }
  throw new Error("Pressed a roll but no result card appeared");
}
const askYesNo = (u) => rolled(u, () => click(u, "[data-bot=next-move]"));
const tick = (u, label, on) => u.eval(([l, v]) => {
  const c = [...document.querySelectorAll("#screen input[type=checkbox]")].find((x) => new RegExp(l, "i").test((x.closest("label") || {}).textContent || ""));
  if (c && c.checked !== v) c.click();
}, [label, on]);

module.exports = { FIXTURE, boot, click, tab, section, toAsk, toScene, rolled, askYesNo, tick };
