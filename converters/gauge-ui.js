// Interactive widgets for the wire gauge and sheet metal gauge pages.
import { AWG_LABELS, awgDiameterIn, awgDiameterMm, awgAreaMm2, awgCircularMils, awgForArea, SWG_IN, swgDiameterMm, swgAreaMm2,
  sheetThicknessIn, sheetGaugeFor, sheetGauges, SHEET_MATERIALS } from "./gauge-engine.js";

const root = document.querySelector("[data-gauge]");
const $ = s => root.querySelector(s);
const f = (v, d) => Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—";
const show = (k, t) => { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = t; };
const label = n => AWG_LABELS.find(([g]) => g === n)?.[1] ?? String(n);

function wire() {
  const calc = () => {
    const g = Number($("[name=awg]").value);
    show("awg-d", `${f(awgDiameterMm(g), 3)} mm · ${f(awgDiameterIn(g), 4)} in`);
    show("awg-a", `${f(awgAreaMm2(g), 3)} mm² · ${f(awgCircularMils(g) / 1000, 2)} kcmil`);
    const s = $("[name=swg]").value;
    show("swg-d", `${f(swgDiameterMm(s), 3)} mm · ${f(SWG_IN[s], 4)} in`);
    show("swg-a", `${f(swgAreaMm2(s), 3)} mm²`);
    const r = awgForArea($("[name=mm2]").value);
    show("mm2-awg", r ? `Nearest: AWG ${label(r.nearest)} (${f(r.nearestArea, 3)} mm²)` : "Enter a cross-section in mm².");
    show("mm2-min", r && r.atLeast !== null ? `Same area or larger: AWG ${label(r.atLeast)} (${f(r.atLeastArea, 3)} mm²)` : "");
  };
  root.addEventListener("input", calc); root.addEventListener("change", calc); calc();
}

function sheet() {
  const material = $("[name=material]"), gauge = $("[name=gauge]");
  const fill = () => {
    const keep = gauge.value;
    gauge.innerHTML = sheetGauges(material.value).map(g => `<option value="${g}">${g} gauge</option>`).join("");
    gauge.value = sheetGauges(material.value).includes(Number(keep)) ? keep : "16";
    if (!gauge.value) gauge.selectedIndex = Math.floor(gauge.options.length / 2);
  };
  const calc = () => {
    const t = sheetThicknessIn(material.value, gauge.value);
    show("thick", `${f(t * 25.4, 3)} mm · ${f(t, 4)} in`);
    show("material", SHEET_MATERIALS[material.value]);
    const g = sheetGaugeFor(material.value, $("[name=mm]").value);
    show("from-mm", g ? `${g} gauge (${f(sheetThicknessIn(material.value, g) * 25.4, 3)} mm nominal)` : "Enter a thickness in mm.");
  };
  material.addEventListener("change", () => { fill(); calc(); });
  root.addEventListener("input", calc); root.addEventListener("change", calc);
  fill(); calc();
}

if (root) (root.dataset.gauge === "sheet" ? sheet : wire)();
