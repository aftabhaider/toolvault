// Interactive text tools (markup from scripts/tools.mjs). Everything runs
// locally; no text, password or QR content leaves the browser.
import { countText, convertCase } from "./text-engine.js";
import { randomIntegers, generatePassword, strength } from "./random-engine.js";
import { wifiPayload, emailPayload, phonePayload, textPayload } from "./qr-payload.js";

const root = document.querySelector("[data-text]");
const TOOL = root?.dataset.text;
const $ = s => root.querySelector(s);
const val = name => root.querySelector(`[name="${name}"]`)?.value ?? "";
const on = name => !!root.querySelector(`[name="${name}"]`)?.checked;
const show = (k, t) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = t; };
const n = (x, d = 0) => Number(x.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d });
const act = (name, fn) => root.querySelector(`[data-act="${name}"]`)?.addEventListener("click", fn);
const minutes = m => (m < 1 ? `${Math.max(0, Math.round(m * 60))} sec` : `${Math.floor(m)} min ${Math.round((m % 1) * 60)} sec`);

async function copy(text, statusKey = "status") {
  if (!text) return;
  try { await navigator.clipboard.writeText(text); show(statusKey, "Copied to clipboard."); }
  catch { show(statusKey, "Select the text and copy it manually (Ctrl/⌘ + C)."); }
  setTimeout(() => show(statusKey, ""), 2500);
}

function download(name, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const TOOLS = {
  word() {
    const ta = $("[name=text]");
    const run = () => {
      const r = countText(ta.value);
      show("words", n(r.words)); show("chars", n(r.chars)); show("nospace", n(r.charsNoSpaces));
      show("sentences", n(r.sentences)); show("paragraphs", n(r.paragraphs));
      show("read", minutes(r.readingMinutes)); show("speak", minutes(r.speakingMinutes));
      show("avg", r.words ? `${n(r.avgWordLength, 1)} characters` : "—");
      const list = root.querySelector('[data-out="top"]');
      list.replaceChildren(...(r.top.length ? r.top.map(t => Object.assign(document.createElement("li"), { textContent: `${t.word} — ${t.count} (${n(t.percent, 1)}%)` })) : [Object.assign(document.createElement("li"), { textContent: "—" })]));
    };
    ta.addEventListener("input", run);
    act("copy", () => copy(ta.value));
    act("clear", () => { ta.value = ""; run(); ta.focus(); });
    run();
  },
  case() {
    const ta = $("[name=text]"), res = $("[name=result]");
    let mode = "sentence";
    const run = () => {
      res.value = convertCase(ta.value, mode);
      root.querySelectorAll("[data-case]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.case === mode)));
    };
    root.querySelectorAll("[data-case]").forEach(b => b.addEventListener("click", () => { mode = b.dataset.case; run(); }));
    ta.addEventListener("input", run);
    act("copy", () => copy(res.value));
    act("clear", () => { ta.value = ""; run(); ta.focus(); });
    run();
  },
  password() {
    let current = "";
    const human = s => {
      const y = s / 31557600;
      if (y > 1e12) return "Longer than the age of the universe";
      if (y >= 1) return `${n(y)} years`;
      if (s >= 86400) return `${n(s / 86400)} days`;
      if (s >= 3600) return `${n(s / 3600)} hours`;
      return s >= 1 ? `${n(s)} seconds` : "Instantly";
    };
    const gen = () => {
      show("error", "");
      try {
        const r = generatePassword({ length: Number(val("len")), lower: on("lower"), upper: on("upper"), digits: on("digits"), symbols: on("symbols"), excludeAmbiguous: on("ambig") });
        current = r.password; show("pw", r.password);
        show("strength", strength(r.entropyBits)); show("bits", `${n(r.entropyBits)} bits (${r.poolSize} possible characters)`);
        show("crack", human(2 ** (r.entropyBits - 1) / 1e12));
      } catch (e) { current = ""; show("pw", "—"); show("error", e.message); show("strength", "—"); show("bits", "—"); show("crack", "—"); }
    };
    root.addEventListener("change", gen);
    $("[name=len]").addEventListener("input", gen);
    act("gen", gen);
    act("copy", () => copy(current));
    gen();
  },
  random() {
    let last = [];
    const gen = () => {
      show("error", "");
      try {
        last = randomIntegers({ min: Number(val("min")), max: Number(val("max")), count: Number(val("count")), unique: on("unique"), sort: on("sort") });
        show("nums", last.map(x => x.toLocaleString("en-US")).join(", "));
      } catch (e) { last = []; show("nums", "—"); show("error", e.message); }
    };
    root.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
      const [mi, ma, c, u] = b.dataset.preset.split(",");
      $("[name=min]").value = mi; $("[name=max]").value = ma; $("[name=count]").value = c; $("[name=unique]").checked = u === "1";
      gen();
    }));
    act("gen", gen);
    act("copy", () => copy(last.join(", ")));
    gen();
  },
  qr() {
    const canvas = $("canvas");
    let qr = null;
    const payload = () => {
      switch (val("kind")) {
        case "wifi": return wifiPayload({ ssid: val("ssid"), password: val("wpass"), security: val("sec"), hidden: on("hidden") });
        case "email": return emailPayload({ to: val("to"), subject: val("subject"), body: val("ebody") });
        case "phone": return phonePayload(val("phone"));
        default: return textPayload(val("text"));
      }
    };
    const draw = (ctx, px) => {
      const count = qr.getModuleCount(), margin = 4, cell = px / (count + margin * 2);
      ctx.fillStyle = val("bg"); ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = val("fg");
      for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(Math.floor((c + margin) * cell), Math.floor((r + margin) * cell), Math.ceil(cell), Math.ceil(cell));
      }
    };
    const svg = () => {
      const count = qr.getModuleCount(), m = 4, size = count + m * 2;
      let d = "";
      for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="${val("bg")}"/><path d="${d}" fill="${val("fg")}"/></svg>`;
    };
    const run = () => {
      root.querySelectorAll("[data-group]").forEach(g => { g.hidden = g.dataset.group !== val("kind"); });
      show("error", "");
      const ctx = canvas.getContext("2d");
      try {
        if (typeof window.qrcode !== "function") throw new Error("The QR library is still loading. Check your connection if this persists.");
        const data = payload();
        window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
        qr = window.qrcode(0, val("ecc"));
        qr.addData(data, "Byte");
        try { qr.make(); } catch { throw new Error("Too much content for a QR code. Shorten it or choose a lower error correction."); }
        draw(ctx, canvas.width);
        show("info", `Version ${(qr.getModuleCount() - 17) / 4} · ${qr.getModuleCount()} × ${qr.getModuleCount()} modules · ${new TextEncoder().encode(data).length} bytes`);
      } catch (e) {
        qr = null; ctx.clearRect(0, 0, canvas.width, canvas.height);
        show("info", ""); show("error", e.message);
      }
      root.querySelectorAll('[data-act="png"],[data-act="svg"]').forEach(b => { b.disabled = !qr; });
    };
    act("png", () => {
      if (!qr) return;
      const px = Number(val("size")), c = document.createElement("canvas");
      c.width = c.height = px; draw(c.getContext("2d"), px);
      c.toBlob(b => download("qr-code.png", b), "image/png");
    });
    act("svg", () => { if (qr) download("qr-code.svg", new Blob([svg()], { type: "image/svg+xml" })); });
    root.addEventListener("input", run); root.addEventListener("change", run);
    if (!$("[name=text]").value) $("[name=text]").value = "https://toolvault.aftabjordan1.workers.dev/";
    if (typeof window.qrcode === "function") run(); else window.addEventListener("load", run, { once: true });
  },
};

if (TOOLS[TOOL]) TOOLS[TOOL]();
