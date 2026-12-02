// Interactive widgets for the building-material calculators (scripts/tools.mjs
// generates the markup). Inputs are converted to metres before calling the engine.
import { FT, IN, M2_PER_FT2, BULK_DENSITY, bulkVolume, bagsFor, tiles, flooring, drywall, masonry, asphalt, fence, deck, joistSize } from "./materials-engine.js";

const root = document.querySelector("[data-mat]");
const TOOL = root?.dataset.mat;
const q = s => root.querySelector(s);
const v = name => Number(q(`[name="${name}"]`)?.value);
const raw = name => q(`[name="${name}"]`)?.value ?? "";
const f = (x, d = 2) => (Number.isFinite(x) ? Number(x.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—");
const show = (k, t) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = t; };
const err = t => show("error", t || "");

// Unit system: "imp" (ft, in, ft²) or "met" (m, cm, m²). Labels marked
// data-u="long|short|area" follow the system; values convert on switch.
const UNITS = { imp: { long: "ft", short: "in", area: "ft²" }, met: { long: "m", short: "cm", area: "m²" } };
const TO_M = { imp: { long: FT, short: IN, area: M2_PER_FT2 }, met: { long: 1, short: 0.01, area: 1 } };
let sys = q("[name=units]:checked")?.value || "imp";
const m = (name, kind) => v(name) * TO_M[sys][kind];
function relabel() { root.querySelectorAll("[data-u]").forEach(el => { el.textContent = UNITS[sys][el.dataset.u]; }); }
root.querySelectorAll("[name=units]").forEach(r => r.addEventListener("change", () => {
  const next = r.value; if (next === sys) return;
  root.querySelectorAll("[data-kind]").forEach(inp => {
    const x = Number(inp.value); if (!inp.value.trim() || !Number.isFinite(x)) return;
    const k = inp.dataset.kind;
    inp.value = String(Number((x * TO_M[sys][k] / TO_M[next][k]).toFixed(4)));
  });
  sys = next; relabel(); calc();
}));

const TOOLS = {
  bulk() {
    const vol = bulkVolume({ areaM2: m("l", "long") * m("w", "long"), depthM: m("d", "short"), wastePercent: v("waste"), densityTPerM3: v("density") });
    show("yd3", `${f(vol.yd3)} yd³`); show("ft3", `${f(vol.ft3, 1)} ft³`); show("m3", `${f(vol.m3)} m³`);
    show("weight", v("density") > 0 ? `${f(vol.shortTons)} US tons · ${f(vol.tonnes)} tonnes` : "Choose a material for weight");
    const bag = raw("bag"), bagM3 = bag.endsWith("L") ? Number(bag.slice(0, -1)) / 1000 : Number(bag) * FT ** 3;
    show("bags", `${bagsFor(vol.m3, bagM3).toLocaleString("en-US")} bags`);
  },
  tile() {
    const short = sys === "imp" ? IN : 0.01, grout = sys === "imp" ? IN : 0.001;
    const t = tiles({ areaM2: m("l", "long") * m("w", "long"), tileLengthM: v("tl") * short, tileWidthM: v("tw") * short, groutM: v("grout") * grout, wastePercent: v("waste"), perBox: v("perbox") });
    show("tiles", `${t.count.toLocaleString("en-US")} tiles`);
    show("boxes", t.boxes ? `${t.boxes} boxes (${t.leftover} spare tiles)` : "Enter tiles per box");
    show("per", sys === "imp" ? `${f(t.perM2 * M2_PER_FT2, 3)} tiles per ft²` : `${f(t.perM2, 2)} tiles per m²`);
    show("area", sys === "imp" ? `${f(m("l", "long") * m("w", "long") / M2_PER_FT2, 1)} ft²` : `${f(m("l", "long") * m("w", "long"), 2)} m²`);
  },
  floor() {
    const area = m("l", "long") * m("w", "long");
    const r = flooring({ areaM2: area, wastePercent: v("waste"), boxCoverageM2: m("cov", "area") });
    const a = x => (sys === "imp" ? `${f(x / M2_PER_FT2, 1)} ft²` : `${f(x, 2)} m²`);
    show("area", a(area)); show("need", a(r.needM2));
    show("boxes", r.boxes ? `${r.boxes} boxes (${a(r.boughtM2)})` : "Enter coverage per box");
  },
  drywall() {
    const [sw, sh] = raw("sheet").split("x").map(Number);
    const metric = raw("sheet").includes("m");
    const d = drywall({ lengthM: m("l", "long"), widthM: m("w", "long"), heightM: m("h", "long"), openingsM2: m("open", "area"), ceiling: q("[name=ceiling]").checked, sheetWM: metric ? sw : sw * FT, sheetHM: metric ? parseFloat(raw("sheet").split("x")[1]) : sh * FT, wastePercent: v("waste") });
    const a = x => (sys === "imp" ? `${f(x / M2_PER_FT2, 1)} ft²` : `${f(x, 2)} m²`);
    show("sheets", `${d.sheets} sheets`); show("net", a(d.netM2)); show("walls", a(d.wallsM2)); show("ceil", d.ceilingM2 ? a(d.ceilingM2) : "Not included");
    show("screws", `≈ ${Math.ceil(d.netM2 / M2_PER_FT2).toLocaleString("en-US")} screws (about 1 per ft²)`);
  },
  brick() {
    const r = masonry({ areaM2: m("l", "long") * m("h", "long"), openingsM2: m("open", "area"), unit: raw("unit"), wastePercent: v("waste") });
    show("count", `${r.count.toLocaleString("en-US")} units`);
    show("per", `${f(r.perFt2, 3)} per ft² · ${f(r.perM2, 2)} per m²`);
    show("net", sys === "imp" ? `${f(r.netM2 / M2_PER_FT2, 1)} ft²` : `${f(r.netM2, 2)} m²`);
  },
  asphalt() {
    const density = sys === "imp" ? v("density") * 0.45359237 / FT ** 3 / 1000 : v("density");
    const r = asphalt({ areaM2: m("l", "long") * m("w", "long"), thicknessM: m("t", "short"), densityTPerM3: density, wastePercent: v("waste") });
    show("tons", `${f(r.shortTons)} US tons · ${f(r.tonnes)} tonnes`);
    show("vol", `${f(r.yd3)} yd³ · ${f(r.m3)} m³`);
  },
  fence() {
    const r = fence({ lengthM: m("l", "long"), heightM: m("h", "long"), postSpacingM: m("spacing", "long"), railsPerSection: v("rails"), picketWidthM: m("pw", "short"), picketGapM: m("gap", "short"), gates: v("gates"), gateWidthM: m("gw", "long"), corners: v("corners"), holeDiameterM: m("hd", "short"), holeDepthM: m("hdepth", "short"), postWidthM: m("post", "short") });
    const len = x => (sys === "imp" ? `${f(x / FT, 1)} ft` : `${f(x, 2)} m`);
    show("posts", `${r.posts} posts`); show("postlen", `${len(r.postLengthM)} each (above ground + in ground)`);
    show("rails", `${r.rails} rails, ${len(m("spacing", "long"))} long`);
    show("pickets", r.pickets ? `${r.pickets.toLocaleString("en-US")} pickets` : "Enter a picket width");
    const bag = raw("bag"), bagM3 = bag.endsWith("kg") ? { "20kg": 0.010, "25kg": 0.012 }[bag] : Number(bag) * FT ** 3;
    show("concrete", sys === "imp" ? `${f(r.concreteM3 / FT ** 3, 1)} ft³ (${f(r.perHoleM3 / FT ** 3, 2)} ft³ per hole)` : `${f(r.concreteM3, 3)} m³ (${f(r.perHoleM3 * 1000, 1)} L per hole)`);
    show("bags", r.perHoleM3 ? `${bagsFor(r.concreteM3, bagM3)} bags (${bagsFor(r.perHoleM3, bagM3)} per hole)` : "Enter the hole size");
  },
  deck() {
    const sp = raw("spacing"), spacingM = sp.endsWith("mm") ? Number(sp.slice(0, -2)) / 1000 : Number(sp.slice(0, -2)) * IN;
    const r = deck({ widthM: m("l", "long"), projectionM: m("p", "long"), joistSpacingM: spacingM, boardWidthM: m("bw", "short"), boardGapM: m("gap", "short"), boardLengthM: m("blen", "long"), wastePercent: v("waste") });
    const len = x => (sys === "imp" ? `${f(x / FT, 1)} ft` : `${f(x, 2)} m`);
    show("boards", `${r.boards} boards`); show("linear", `${len(r.boardM)} of decking in ${r.rows} rows`);
    show("area", sys === "imp" ? `${f(r.areaM2 / M2_PER_FT2, 1)} ft²` : `${f(r.areaM2, 2)} m²`);
    show("joists", `${r.joists} joists × ${len(r.joistLengthM)}, plus ${len(r.rimM)} rim board`);
    show("fixings", `≈ ${r.screws.toLocaleString("en-US")} deck screws · ${r.hangers} joist hangers`);
    const col = [12, 16, 24].find(c => spacingM <= c * IN + 1e-6);
    const js = col ? joistSize(r.joistLengthM, col, raw("species")) : null;
    show("size", !col ? "Spacing over 24 in: not covered by the span table"
      : js ? `${js.size} joists (max span ${js.label} at ${col} in o.c.)`
      : `Span too long for 2x12 at ${col} in o.c.: add a beam to shorten the joist span`);
  },
};

// Material presets for the bulk calculator.
const mat = q("[name=material]");
if (mat) mat.addEventListener("change", () => { const d = BULK_DENSITY[mat.value]; if (d) q("[name=density]").value = String(d); calc(); });
const densUnit = q("[data-density-unit]");
if (TOOL === "asphalt") root.querySelectorAll("[name=units]").forEach(r => r.addEventListener("change", () => {
  const d = q("[name=density]"); d.value = sys === "imp" ? "145" : "2.32"; densUnit.textContent = sys === "imp" ? "lb/ft³" : "t/m³"; calc();
}));

function calc() {
  try { err(""); TOOLS[TOOL](); } catch (e) { err(e.message); }
}
root.addEventListener("input", calc); root.addEventListener("change", calc);
relabel(); calc();
