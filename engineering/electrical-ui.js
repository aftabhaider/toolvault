// Interactive widgets for the electrical calculators (markup from scripts/tools.mjs).
import { ohmsLaw, wattsFromAmps, ampsFromWatts, apparentPowerVA, energyCost, cableSizeForDrop } from "./electrical-engine.js";
import { calculateVoltageDrop } from "./voltage-drop-engine.js";

const root = document.querySelector("[data-elec]");
const TOOL = root?.dataset.elec;
const q = s => root.querySelector(s);
const val = n => q(`[name="${n}"]`)?.value ?? "";
const num = n => Number(val(n));
const f = (x, d = 2) => (Number.isFinite(x) ? Number(x.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—");
const show = (k, t) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = t; };
const err = t => show("error", t || "");
const sync = () => root.classList.toggle("tv-dc", val("system") === "dc");

const TOOLS = {
  power() {
    // Two-way: the field typed in last drives the other.
    let last = "amps";
    q("[name=amps]").addEventListener("input", () => { last = "amps"; });
    q("[name=watts]").addEventListener("input", () => { last = "watts"; });
    return () => {
      sync();
      const p = { volts: num("volts"), system: val("system"), pf: num("pf") || 1 };
      if (last === "amps") q("[name=watts]").value = String(Number(wattsFromAmps({ ...p, amps: num("amps") }).toFixed(3)));
      else q("[name=amps]").value = String(Number(ampsFromWatts({ ...p, watts: num("watts") }).toFixed(4)));
      const amps = num("amps");
      show("kw", `${f(num("watts") / 1000, 3)} kW`);
      show("va", p.system === "dc" ? "Not applicable to DC" : `${f(apparentPowerVA({ amps, volts: p.volts, system: p.system }) / 1000, 3)} kVA`);
    };
  },
  ohms() {
    // Keep the two values the user entered most recently; compute the rest.
    const order = ["V", "I"];
    root.querySelectorAll("[data-q]").forEach(inp => inp.addEventListener("input", () => {
      const k = inp.dataset.q;
      if (!inp.value.trim()) { const i = order.indexOf(k); if (i >= 0) order.splice(i, 1); return; }
      const i = order.indexOf(k); if (i >= 0) order.splice(i, 1);
      order.push(k); while (order.length > 2) order.shift();
    }));
    return () => {
      const given = Object.fromEntries(order.map(k => [k, q(`[data-q="${k}"]`).value]));
      if (order.length < 2) { err("Enter any two values."); return; }
      const r = ohmsLaw(given);
      root.querySelectorAll("[data-q]").forEach(inp => {
        const k = inp.dataset.q;
        inp.classList.toggle("tv-computed", !order.includes(k));
        if (!order.includes(k)) inp.value = String(Number(r[k].toPrecision(6)));
      });
      show("summary", `${f(r.V, 4)} V · ${f(r.I, 4)} A · ${f(r.R, 4)} Ω · ${f(r.P, 4)} W`);
    };
  },
  cost() {
    return () => {
      const cur = (val("cur") || "$").trim();
      const e = energyCost({ watts: num("watts"), hoursPerDay: num("hours"), quantity: num("qty") || 1, pricePerKWh: num("price"), daysPerMonth: 30 });
      const money = x => (num("price") > 0 ? `${cur}${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "Add a price per kWh");
      show("day", `${f(e.kWhDay, 3)} kWh · ${money(e.costDay)}`);
      show("month", `${f(e.kWhMonth, 1)} kWh · ${money(e.costMonth)}`);
      show("year", `${f(e.kWhYear, 0)} kWh · ${money(e.costYear)}`);
    };
  },
  wire() {
    return () => {
      const lengthM = num("len") * (val("lenUnit") === "ft" ? 0.3048 : 1);
      const base = { sourceV: num("volts"), targetPercent: num("drop"), currentA: num("amps"), lengthM, material: val("material"), system: val("system") };
      const r = cableSizeForDrop(base);
      show("min", `${f(r.minMm2, 3)} mm²`);
      const check = area => calculateVoltageDrop({ ...base, areaMm2: area });
      if (r.metricMm2) { const d = check(r.metricMm2); show("metric", `${r.metricMm2} mm² → ${f(d.volts, 2)} V drop (${f(d.percent, 2)}%)`); }
      else show("metric", "Larger than 630 mm²: use parallel conductors");
      if (r.awg) { const d = check(r.awg.areaMm2); show("awg", `AWG ${r.awg.label} (${f(r.awg.areaMm2, 2)} mm²) → ${f(d.volts, 2)} V drop (${f(d.percent, 2)}%)`); }
      else show("awg", "Larger than 4/0 AWG: use kcmil sizes or parallel conductors");
    };
  },
};

const run = TOOLS[TOOL]?.();
function calc() { try { err(""); run(); } catch (e) { err(e.message); } }
if (run) { root.addEventListener("input", calc); root.addEventListener("change", calc); calc(); }
