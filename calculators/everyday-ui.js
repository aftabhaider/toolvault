// Interactive widgets for the everyday calculators. Markup comes from
// scripts/tools.mjs; all maths is in the *-engine.js modules.
import * as P from "./percentage-engine.js";
import { parseDate, toISO, daysBetween, addToDate, weekdaysBetween, age, spanYMD, WEEKDAYS } from "./date-engine.js";
import { shiftMinutes, formatHM, weekTotals } from "./time-card-engine.js";
import { hoursBetween, addToClock } from "./hours-engine.js";
import { toRoman, fromRoman } from "../converters/roman-engine.js";
import { GRADE_POINTS, gpa, cumulativeGpa, finalNeeded, letterFor } from "./grade-engine.js";

const root = document.querySelector("[data-tool]");
const TOOL = root?.dataset.tool;
const $ = s => root.querySelector(s);
const $$ = s => [...root.querySelectorAll(s)];
const n = (v, d = 2) => Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—";
const val = name => root.querySelector(`[name="${name}"]`)?.value ?? "";
const plural = (k, word) => `${k.toLocaleString("en-US")} ${word}${k === 1 ? "" : "s"}`;
const longDate = d => d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const listen = fn => { root.addEventListener("input", fn); root.addEventListener("change", fn); fn(); };
function show(key, text) { const el = root.querySelector(`[data-out="${key}"]`); if (el) el.textContent = text; }

const TOOLS = {
  percentage() {
    listen(() => {
      const r1 = P.percentOf(val("p1"), val("x1"));
      show("r1", Number.isFinite(r1) ? n(r1, 6) : "—");
      const r2 = P.whatPercent(val("a2"), val("b2"));
      show("r2", Number.isFinite(r2) ? `${n(r2, 4)}%` : "—");
      const r3 = P.percentChange(val("f3"), val("t3"));
      show("r3", Number.isFinite(r3) ? `${r3 > 0 ? "+" : ""}${n(r3, 4)}% (${r3 > 0 ? "increase" : r3 < 0 ? "decrease" : "no change"})` : "—");
      const sign = val("dir4") === "down" ? -1 : 1;
      const r4 = P.applyPercent(val("x4"), sign * Number(val("p4")));
      show("r4", val("p4").trim() && Number.isFinite(r4) ? n(r4, 6) : "—");
      const r5 = P.percentDifference(val("a5"), val("b5"));
      show("r5", Number.isFinite(r5) ? `${n(r5, 4)}%` : "—");
    });
  },

  age() {
    const on = $("[name=on]"); if (!on.value) on.value = today();
    listen(() => {
      const b = parseDate(val("dob")), o = parseDate(val("on"));
      if (!b || !o) return show("main", "Enter a date of birth.");
      if (o < b) return show("main", "The date of birth is after the 'age on' date.");
      const a = age(b, o);
      show("main", `${plural(a.years, "year")}, ${plural(a.months, "month")}, ${plural(a.days, "day")}`);
      show("months", plural(a.totalMonths, "month") + (a.days ? ` ${plural(a.days, "day")}` : ""));
      show("weeks", plural(a.totalWeeks, "week") + (a.weekRemainder ? ` ${plural(a.weekRemainder, "day")}` : ""));
      show("days", plural(a.totalDays, "day"));
      show("next", a.daysToNextBirthday === 365 && a.years === 0 && a.totalDays === 0 ? "Born today" : `${longDate(a.nextBirthday)} — turns ${a.nextAge} in ${plural(a.daysToNextBirthday, "day")}`);
      show("weekday", WEEKDAYS[a.weekday]);
    });
  },

  date() {
    for (const name of ["start", "end", "base"]) { const el = $(`[name=${name}]`); if (el && !el.value) el.value = today(); }
    listen(() => {
      const a = parseDate(val("start")), b = parseDate(val("end"));
      if (a && b) {
        const inc = $("[name=inclusive]").checked ? 1 : 0;
        const d = Math.abs(daysBetween(a, b)) + inc;
        const s = spanYMD(a, b);
        show("days", plural(d, "day"));
        show("weeks", `${plural(Math.floor(d / 7), "week")}${d % 7 ? `, ${plural(d % 7, "day")}` : ""}`);
        show("ymd", `${plural(s.years, "year")}, ${plural(s.months, "month")}, ${plural(s.days + inc, "day")}`);
        show("weekdays", plural(Math.abs(weekdaysBetween(a, b, !!inc)), "weekday"));
      } else show("days", "Enter two dates.");
      const base = parseDate(val("base"));
      if (base) {
        const s = val("op") === "sub" ? -1 : 1;
        const r = addToDate(base, { years: s * (Number(val("y")) || 0), months: s * (Number(val("m")) || 0), days: s * (Number(val("d")) || 0) });
        show("result", longDate(r));
      } else show("result", "Enter a start date.");
    });
  },

  timecard() {
    listen(() => {
      const rows = $$("[data-day]").map(tr => ({ start: tr.querySelector("[data-start]").value, end: tr.querySelector("[data-end]").value, breakMinutes: tr.querySelector("[data-break]").value }));
      let w;
      try { w = weekTotals(rows, { hourlyRate: val("rate"), overtimeAfter: val("ot"), overtimeRate: val("otx") }); show("error", ""); }
      catch (e) { show("error", e.message); return; }
      $$("[data-day]").forEach((tr, i) => { const m = w.perDay[i]; tr.querySelector("[data-total]").textContent = m === null || m === undefined ? "—" : `${formatHM(m)} (${n(m / 60)} h)`; });
      show("total", `${formatHM(w.minutes)} (${n(w.hours)} hours)`);
      show("regular", `${n(w.regularHours)} h`);
      show("overtime", `${n(w.overtimeHours)} h`);
      const rate = Number(val("rate")) > 0;
      show("pay", rate ? `$${n(w.totalPay)}` : "Add an hourly rate");
      show("paysplit", rate ? `$${n(w.regularPay)} regular + $${n(w.overtimePay)} overtime` : "");
    });
  },

  gpa() {
    const body = $("[data-courses]"), tpl = $("template");
    const add = () => { body.appendChild(tpl.content.cloneNode(true)); calc(); };
    root.querySelector("[data-add]").addEventListener("click", add);
    body.addEventListener("click", e => { if (e.target.closest("[data-del]")) { e.target.closest("tr").remove(); calc(); } });
    function calc() {
      const courses = $$("[data-courses] tr").map(tr => ({ grade: tr.querySelector("[data-grade]").value, credits: tr.querySelector("[data-credits]").value, level: tr.querySelector("[data-level]").value }));
      const weighted = $("[name=weighted]").checked;
      root.classList.toggle("tv-weighted", weighted);
      const r = gpa(courses, { weighted });
      show("gpa", Number.isFinite(r.gpa) ? r.gpa.toFixed(2) : "—");
      show("credits", `${n(r.credits)} credits · ${n(r.qualityPoints)} grade points`);
      const pg = val("pgpa"), pc = val("pcredits");
      const cum = pg && pc && Number.isFinite(r.gpa) ? cumulativeGpa(pg, pc, r.gpa, r.credits) : NaN;
      show("cum", Number.isFinite(cum) ? cum.toFixed(2) : "Add previous GPA and credits");
    }
    root.addEventListener("input", calc); root.addEventListener("change", calc);
    for (let i = 0; i < 4; i++) body.appendChild(tpl.content.cloneNode(true));
    const presets = [["A", 3], ["B+", 4], ["A-", 3], ["B", 3]];
    $$("[data-courses] tr").forEach((tr, i) => { tr.querySelector("[data-grade]").value = presets[i][0]; tr.querySelector("[data-credits]").value = presets[i][1]; });
    calc();
  },

  final() {
    listen(() => {
      const c = val("current"), w = val("weight");
      let need;
      try { need = finalNeeded(c, val("target"), w); show("error", ""); } catch (e) { show("error", e.message); return; }
      show("need", Number.isFinite(need) ? `${n(need)}%` : "—");
      show("verdict", !Number.isFinite(need) ? "" : need > 100 ? "Above 100%: not reachable unless the final allows extra credit." : need <= 0 ? "You have already secured this grade, even with 0% on the final." : `Score at least ${n(need)}% on the final (a ${letterFor(need)}).`);
      for (const t of [90, 80, 70, 60]) {
        let v; try { v = finalNeeded(c, t, w); } catch { v = NaN; }
        show(`t${t}`, !Number.isFinite(v) ? "—" : v > 100 ? `${n(v)}% (not reachable)` : v <= 0 ? "Already secured" : `${n(v)}%`);
      }
    });
  },
  roman() {
    const num = $('[name="num"]'), rom = $('[name="rom"]');
    const run = from => {
      show("error", "");
      try {
        if (from === "num") {
          if (!num.value.trim()) { show("rsum", "—"); return; }
          const r = toRoman(Number(num.value)); rom.value = r; show("rsum", `${Number(num.value).toLocaleString("en-US")} = ${r}`);
        } else {
          if (!rom.value.trim()) { show("rsum", "—"); return; }
          const v = fromRoman(rom.value); num.value = String(v); show("rsum", `${rom.value.trim().toUpperCase()} = ${v.toLocaleString("en-US")}`);
        }
      } catch (e) { show("error", e.message); show("rsum", "—"); }
    };
    num.addEventListener("input", () => run("num"));
    rom.addEventListener("input", () => run("rom"));
    run("num");
  },
  hours() {
    listen(() => {
      show("error", "");
      try {
        const d = hoursBetween(val("s"), val("e"), val("brk"));
        show("dur", d ? `${Math.floor(d.minutes / 60)} h ${d.minutes % 60} min (${d.hm})` : "Enter both times");
        show("dec", d ? `${n(d.hours, 2)} hours` : "—");
      } catch (e) { show("error", e.message); show("dur", "—"); show("dec", "—"); }
      const c = addToClock(val("t"), val("h"), val("m"), Number(val("sign")));
      const day = !c ? "" : c.dayOffset === 0 ? "same day" : c.dayOffset === 1 ? "next day" : c.dayOffset === -1 ? "previous day" : c.dayOffset > 0 ? `${c.dayOffset} days later` : `${-c.dayOffset} days earlier`;
      show("clock", c ? `${c.time12} (${c.time24}), ${day}` : "Enter a time");
    });
  },
};

if (TOOLS[TOOL]) TOOLS[TOOL]();
