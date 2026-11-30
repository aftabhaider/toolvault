// Generates the Tier 2 tool pages (everyday calculators and gauge converters)
// from the definitions below. Maths lives in the *-engine.js modules; chart
// values on the gauge pages are computed with the same engine the page runs.
//
//   node scripts/tools.mjs          (part of npm run seo)
//   node scripts/tools.mjs --check
//
// Only the <!-- tv:tool-head --> and <!-- tv:tool --> regions are written.

import { readFile, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { GRADE_POINTS } from "../calculators/grade-engine.js";
import { percentOf, whatPercent, percentChange, applyPercent, percentDifference } from "../calculators/percentage-engine.js";
import { finalNeeded } from "../calculators/grade-engine.js";
import { AWG_LABELS, awgDiameterMm, awgDiameterIn, awgAreaMm2, awgCircularMils, SWG_IN, swgDiameterMm, swgAreaMm2, sheetThicknessIn, SHEET_MATERIALS } from "../converters/gauge-engine.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://toolvault.aftabjordan1.workers.dev";
const ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fx = (v, d) => Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—";
const HUBS = { calculators: "Calculators", converters: "Converters" };

const inp = (name, value = "", attrs = "") => `<input class="tv-in" name="${name}" type="number" inputmode="decimal" step="any" value="${value}"${attrs}>`;
const out = key => `<output class="tv-out" data-out="${key}">—</output>`;
const stat = (label, key, big = false) => `<div class="tv-stat${big ? " tv-stat-big" : ""}"><span>${esc(label)}</span>${out(key)}</div>`;
const table = (head, rows) => `<div class="tv-table-wrap"><table class="tv-table"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const GRADE_OPTIONS = Object.keys(GRADE_POINTS).map(g => `<option>${g}</option>`).join("");
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const TOOLS = [
  {
    slug: "percentage-calculator", dir: "calculators", tool: "percentage", icon: "calc",
    title: "Percentage Calculator – Percent of, % Change, Increase & Decrease",
    h1: "Percentage Calculator",
    description: "Free percentage calculator: find X% of a number, what percent one number is of another, percentage change, increase or decrease by a percent, and percentage difference.",
    intro: "Five everyday percentage questions in one place. Type into any line and the answer updates instantly; the formulas and worked examples are below.",
    widget: () => `<div class="tv-calc" data-tool="percentage">
<div class="tv-row"><span>What is</span>${inp("p1", 15)}<span>% of</span>${inp("x1", 80)}<span>?</span><b class="tv-eq">=</b>${out("r1")}</div>
<div class="tv-row">${inp("a2", 30)}<span>is what % of</span>${inp("b2", 120)}<span>?</span><b class="tv-eq">=</b>${out("r2")}</div>
<div class="tv-row"><span>% change from</span>${inp("f3", 80)}<span>to</span>${inp("t3", 100)}<b class="tv-eq">=</b>${out("r3")}</div>
<div class="tv-row">${inp("x4", 200)}<select class="tv-in" name="dir4"><option value="up">increased</option><option value="down" selected>decreased</option></select><span>by</span>${inp("p4", 15)}<span>%</span><b class="tv-eq">=</b>${out("r4")}</div>
<div class="tv-row"><span>% difference between</span>${inp("a5", 40)}<span>and</span>${inp("b5", 60)}<b class="tv-eq">=</b>${out("r5")}</div></div>`,
    formula: ["X% of Y = X ÷ 100 × Y", "A is what % of B = A ÷ B × 100", "% change = (new − old) ÷ |old| × 100", "Y increased by X% = Y × (1 + X ÷ 100); decreased = Y × (1 − X ÷ 100)", "% difference = |A − B| ÷ ((|A| + |B|) ÷ 2) × 100"],
    example: () => `15% of 80 is 0.15 × 80 = ${fx(percentOf(15, 80), 2)}. 30 is ${fx(whatPercent(30, 120), 2)}% of 120. A price going from 80 to 100 is a ${fx(percentChange(80, 100), 2)}% increase, but going back from 100 to 80 is a ${fx(Math.abs(percentChange(100, 80)), 2)}% decrease, because each change is measured from its own starting value. 200 decreased by 15% is ${fx(applyPercent(200, -15), 2)}.`,
    about: [["Percentage change vs percentage difference", `Percentage change has a direction: it compares a new value with an old one. Percentage difference compares two values with neither as the reference, using their average, so 40 and 60 differ by ${fx(percentDifference(40, 60), 2)}% whichever way round you enter them.`],
            ["Percentage points", "When a rate moves from 4% to 5%, it rises by 1 percentage point but by 25% in relative terms. Use percentage points for differences between two percentages."]],
    faq: [["How do I calculate a percentage of a number?", "Divide the percentage by 100 and multiply by the number. 15% of 80 = 0.15 × 80 = 12."],
          ["How do I work out percentage increase?", "Subtract the old value from the new one, divide by the old value and multiply by 100. From 80 to 100: (100 − 80) ÷ 80 × 100 = 25%."],
          ["How do I find the original price before a discount?", "Divide the sale price by (1 − discount ÷ 100). A $68 price after 15% off was 68 ÷ 0.85 = $80."],
          ["Why is a 50% increase not undone by a 50% decrease?", "The second change works from the larger number. 100 + 50% = 150, and 150 − 50% = 75, not 100."]],
    related: ["/calculators/age-calculator", "/calculators/date-calculator", "/calculators/gpa-calculator", "/converters/cm-to-inches"],
  },
  {
    slug: "age-calculator", dir: "calculators", tool: "age", icon: "calc",
    title: "Age Calculator – Exact Age in Years, Months and Days",
    h1: "Age Calculator",
    description: "Calculate exact age from a date of birth in years, months and days, plus total months, weeks and days, the day of the week you were born and days until your next birthday.",
    intro: "Enter a date of birth to get an exact age today, or on any other date: in years, months and days, as totals, and with a countdown to the next birthday.",
    widget: () => `<div class="tv-calc" data-tool="age">
<div class="tv-fields"><label class="tv-field"><span>Date of birth</span><input class="tv-in" type="date" name="dob" value="1990-06-15"></label>
<label class="tv-field"><span>Age on</span><input class="tv-in" type="date" name="on"></label></div>
<div class="tv-stats">${stat("Age", "main", true)}${stat("In months", "months")}${stat("In weeks", "weeks")}${stat("In days", "days")}${stat("Next birthday", "next")}${stat("Born on a", "weekday")}</div></div>`,
    formula: ["Age in years = completed birthdays up to the chosen date", "then whole months since the last birthday, then the remaining days"],
    example: () => "Someone born on 15 June 1990 is 36 years, 5 months and 15 days old on 30 November 2026: 36 birthdays have passed, five more month-days (15 July to 15 November) and 15 days to 30 November.",
    about: [["Leap-day birthdays", "People born on 29 February are treated as having their birthday on 28 February in years without a 29 February, which is how most calculators and many official systems count it. Some legal systems use 1 March instead."],
            ["Why ages in days look large", "Totals count every calendar day, including leap days, between the two dates. 30 years is about 10,957 days, not 10,950, because of the 7 or 8 leap days in between."]],
    faq: [["How do I calculate my exact age?", "Enter your date of birth. The calculator counts completed years, then whole months since your last birthday, then the remaining days."],
          ["How old will I be on a future date?", "Change the “Age on” date to the date you want, for example a retirement date or the start of a contest."],
          ["Does it use my time zone?", "It works with calendar dates only, so the result does not change with your time zone or daylight saving time."],
          ["How many days old am I?", "The “In days” line shows the total number of days since your date of birth."]],
    related: ["/calculators/date-calculator", "/calculators/percentage-calculator", "/calculators/time-card-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "date-calculator", dir: "calculators", tool: "date", icon: "calc",
    title: "Date Calculator – Days Between Dates, Add or Subtract Days",
    h1: "Date Calculator: Days Between Dates",
    description: "Count the days between two dates (with weeks, months, years and weekdays), or add and subtract days, months or years from a date. Free and exact.",
    intro: "Count the days between two dates, including weekdays, or add and subtract days, months and years to find a deadline or due date.",
    widget: () => `<div class="tv-calc" data-tool="date">
<h2 class="tv-calc-h">Days between two dates</h2>
<div class="tv-fields"><label class="tv-field"><span>Start date</span><input class="tv-in" type="date" name="start"></label>
<label class="tv-field"><span>End date</span><input class="tv-in" type="date" name="end" value="2026-12-25"></label>
<label class="tv-check"><input type="checkbox" name="inclusive"> Include the end date</label></div>
<div class="tv-stats">${stat("Days", "days", true)}${stat("Weeks", "weeks")}${stat("Years, months, days", "ymd")}${stat("Weekdays (Mon–Fri)", "weekdays")}</div>
<h2 class="tv-calc-h">Add or subtract</h2>
<div class="tv-fields"><label class="tv-field"><span>Start date</span><input class="tv-in" type="date" name="base"></label>
<label class="tv-field"><span>Operation</span><select class="tv-in" name="op"><option value="add">Add</option><option value="sub">Subtract</option></select></label>
<label class="tv-field"><span>Years</span>${inp("y", 0, ' min="0"')}</label><label class="tv-field"><span>Months</span>${inp("m", 0, ' min="0"')}</label><label class="tv-field"><span>Days</span>${inp("d", 90, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Result", "result", true)}</div></div>`,
    formula: ["Days between = end date − start date (+ 1 to include the end date)", "Adding months keeps the day of the month, moving to the month’s last day when needed (31 January + 1 month = 28 or 29 February)"],
    example: () => "From 1 March 2026 to 1 June 2026 is 92 days: 31 in March, 30 in April and 31 in May. Adding 90 days to 30 November 2026 gives 28 February 2027.",
    about: [["Including the end date", "By default the count is the number of days from the start date to the end date, like nights in a hotel. Tick “Include the end date” to count both days, like days of a holiday or rental."],
            ["Weekdays", "Weekdays count Monday to Friday only. Public holidays differ by country and are not removed."]],
    faq: [["How many days are between two dates?", "Enter a start and end date; the result shows the days plus the same span in weeks and in years, months and days."],
          ["How do I count business days?", "Use the weekdays figure, which counts Monday to Friday. Subtract any public holidays in your country."],
          ["What date is 90 days from today?", "In Add or subtract, keep today as the start date, enter 90 days and choose Add."],
          ["Does daylight saving time affect the result?", "No. The calculator works with calendar dates, so clock changes never add or remove a day."]],
    related: ["/calculators/age-calculator", "/calculators/time-card-calculator", "/calculators/percentage-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "time-card-calculator", dir: "calculators", tool: "timecard", icon: "calc",
    title: "Time Card Calculator – Hours Worked, Breaks & Overtime Pay",
    h1: "Time Card Calculator",
    description: "Free time card calculator: add up hours worked for the week from start and end times, subtract unpaid breaks, handle overnight shifts and calculate overtime and pay.",
    intro: "Enter start and end times for each day to total the hours worked this week. Unpaid breaks are subtracted, overnight shifts are handled, and overtime and pay are worked out for you.",
    widget: () => `<div class="tv-calc" data-tool="timecard">
<div class="tv-table-wrap"><table class="tv-table tv-timecard"><thead><tr><th>Day</th><th>Start</th><th>End</th><th>Break (min)</th><th>Hours</th></tr></thead><tbody>
${DAYS.map((d, i) => `<tr data-day><td>${d}</td><td data-label="Start"><input class="tv-in" type="time" data-start aria-label="${d} start"${i < 5 ? ' value="09:00"' : ""}></td><td data-label="End"><input class="tv-in" type="time" data-end aria-label="${d} end"${i < 5 ? ' value="17:30"' : ""}></td><td data-label="Break (min)"><input class="tv-in" type="number" min="0" step="1" data-break aria-label="${d} break minutes" value="${i < 5 ? 30 : 0}"></td><td data-label="Hours" data-total>—</td></tr>`).join("")}
</tbody></table></div>
<div class="tv-fields"><label class="tv-field"><span>Hourly rate ($)</span>${inp("rate", "", ' min="0" placeholder="Optional"')}</label>
<label class="tv-field"><span>Overtime after (hours/week)</span>${inp("ot", 40, ' min="0"')}</label>
<label class="tv-field"><span>Overtime multiplier</span>${inp("otx", 1.5, ' min="1"')}</label></div>
<p class="tv-error" data-out="error"></p>
<div class="tv-stats">${stat("Total this week", "total", true)}${stat("Regular", "regular")}${stat("Overtime", "overtime")}${stat("Pay", "pay")}${stat("Pay breakdown", "paysplit")}</div></div>`,
    formula: ["Hours per day = end time − start time − unpaid break (an end time earlier than the start means the shift crossed midnight)", "Overtime hours = weekly hours − overtime threshold; pay = regular hours × rate + overtime hours × rate × multiplier"],
    example: () => "Monday to Friday, 9:00 to 17:30 with a 30-minute break, is 8 hours a day and 40 hours a week. Working 8:00 to 17:30 instead gives 9 hours a day, 45 hours a week: 40 regular hours plus 5 overtime hours at 1.5 × the hourly rate.",
    about: [["Overtime rules", "The US Fair Labor Standards Act requires overtime at 1.5 × the regular rate for non-exempt employees after 40 hours in a workweek; some states, such as California, also have daily overtime rules. In the UK and EU, overtime pay depends on your contract. Adjust the threshold and multiplier to match yours."],
            ["Decimal hours", "Payroll systems often use decimal hours: 7 hours 45 minutes is 7.75 hours, not 7.45. The calculator shows both forms."]],
    faq: [["How do I calculate hours worked?", "Subtract the start time from the end time and then subtract unpaid breaks. 8:30 to 17:00 with a 30-minute break is 8 hours."],
          ["How do I enter a night shift?", "Enter the real start and end times, for example 22:00 and 06:00. An end time earlier than the start is treated as the next day."],
          ["How do I convert minutes to decimal hours?", "Divide the minutes by 60. 15 minutes = 0.25, 30 = 0.5, 45 = 0.75 hours."],
          ["Is overtime calculated per day or per week?", "Per week, over the threshold you set (40 hours by default). For daily overtime rules, check the day totals in the table."]],
    related: ["/calculators/date-calculator", "/calculators/percentage-calculator", "/calculators/age-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "gpa-calculator", dir: "calculators", tool: "gpa", icon: "calc",
    title: "GPA Calculator – Semester & Cumulative GPA (4.0 Scale, Weighted)",
    h1: "GPA Calculator",
    description: "Calculate your semester and cumulative GPA on the US 4.0 scale from letter grades and credit hours. Optional weighted GPA for honors and AP/IB classes.",
    intro: "Enter each class with its letter grade and credits to get your GPA on the standard 4.0 scale. Add your previous GPA to see the new cumulative GPA, or switch on weighting for honors and AP classes.",
    widget: () => `<div class="tv-calc" data-tool="gpa">
<div class="tv-table-wrap"><table class="tv-table tv-gpa"><thead><tr><th>Class (optional)</th><th>Grade</th><th>Credits</th><th class="tv-w">Level</th><th></th></tr></thead><tbody data-courses></tbody></table></div>
<template><tr><td><input class="tv-in" type="text" aria-label="Class name" placeholder="Biology"></td><td><select class="tv-in" data-grade aria-label="Grade"><option value="">–</option>${GRADE_OPTIONS}</select></td><td><input class="tv-in" type="number" data-credits min="0" step="0.5" aria-label="Credits" value="3"></td><td class="tv-w"><select class="tv-in" data-level aria-label="Level"><option value="regular">Regular</option><option value="honors">Honors (+0.5)</option><option value="ap">AP / IB (+1.0)</option></select></td><td><button type="button" class="tv-del" data-del aria-label="Remove class">✕</button></td></tr></template>
<div class="tv-actions"><button type="button" class="tv-btn tv-btn-secondary" data-add>+ Add class</button><label class="tv-check"><input type="checkbox" name="weighted"> Weighted GPA (honors / AP)</label></div>
<div class="tv-fields"><label class="tv-field"><span>Previous cumulative GPA</span>${inp("pgpa", "", ' min="0" max="5" placeholder="Optional"')}</label><label class="tv-field"><span>Previous credits</span>${inp("pcredits", "", ' min="0" placeholder="Optional"')}</label></div>
<div class="tv-stats">${stat("Semester GPA", "gpa", true)}${stat("Totals", "credits")}${stat("New cumulative GPA", "cum")}</div></div>`,
    formula: ["GPA = Σ(grade points × credits) ÷ Σ credits", "Cumulative GPA = (old GPA × old credits + term GPA × term credits) ÷ total credits"],
    example: () => "An A (4.0) in a 3-credit class, a B+ (3.3) in a 4-credit class and a C (2.0) in a 3-credit class give (12 + 13.2 + 6) ÷ 10 = 3.12.",
    scale: true,
    about: [["Weighted GPA", "Many US high schools add 0.5 points for honors classes and 1.0 for AP or IB classes, so a weighted GPA can exceed 4.0. Colleges usually recalculate GPA their own way, so check your school’s rules."],
            ["Pass/fail and withdrawn classes", "Leave the grade blank for pass/fail, audited or withdrawn classes; they usually do not count towards GPA. An F counts as 0 points with full credits."]],
    faq: [["How is GPA calculated?", "Multiply each class’s grade points by its credit hours, add them up, and divide by the total credits."],
          ["What is a good GPA?", "On the 4.0 scale, 3.0 is a B average and 3.5 or higher is often needed for honors or competitive programs."],
          ["Does an A+ count as 4.3?", "On the standard scale used here, A+ is 4.0. Some schools use 4.3; check your school’s scale."],
          ["How do I raise my cumulative GPA?", "Enter your current cumulative GPA and credits, then try different grades for this term to see the effect."]],
    related: ["/calculators/final-grade-calculator", "/calculators/percentage-calculator", "/calculators/date-calculator", "/calculators/age-calculator"],
  },
  {
    slug: "final-grade-calculator", dir: "calculators", tool: "final", icon: "calc",
    title: "Final Grade Calculator – What Do I Need on My Final Exam?",
    h1: "Final Grade Calculator",
    description: "Find the score you need on your final exam to get the course grade you want, from your current grade and the final's weight. Shows what you need for an A, B, C or D.",
    intro: "Enter your current grade, the grade you want and how much the final exam counts. You get the score you need on the final, plus what it takes for each letter grade.",
    widget: () => `<div class="tv-calc" data-tool="final">
<div class="tv-fields"><label class="tv-field"><span>Current grade (%)</span>${inp("current", 85, ' min="0"')}</label><label class="tv-field"><span>Grade you want (%)</span>${inp("target", 90, ' min="0"')}</label><label class="tv-field"><span>Final exam weight (%)</span>${inp("weight", 25, ' min="1" max="100"')}</label></div>
<p class="tv-error" data-out="error"></p>
<div class="tv-stats">${stat("You need on the final", "need", true)}${stat("What that means", "verdict")}${stat("For an A (90%)", "t90")}${stat("For a B (80%)", "t80")}${stat("For a C (70%)", "t70")}${stat("For a D (60%)", "t60")}</div></div>`,
    formula: ["Needed on final = (target − current × (1 − w)) ÷ w, where w = final weight ÷ 100"],
    example: () => `With 85% now, a target of 90% and a final worth 25%: (90 − 85 × 0.75) ÷ 0.25 = ${fx(finalNeeded(85, 90, 25), 2)}%. Above 100%, so an A is out of reach without extra credit; an 80% overall needs ${fx(finalNeeded(85, 80, 25), 2)}% on the final.`,
    about: [["What “current grade” means", "Use your grade in the class so far, before the final, as a percentage. If your teacher uses points, divide your points by the points possible so far."],
            ["Weighted categories", "If the final replaces or drops other scores, or the class has its own rounding rules, the exact result can differ. Ask your teacher for the grading policy."]],
    faq: [["How do I calculate what I need on my final?", "Subtract the share of the grade you already have (current grade × (1 − final weight)) from your target, then divide by the final’s weight."],
          ["What if the answer is over 100%?", "That target cannot be reached with the final alone, unless extra credit is available. Look at the next grade down in the list."],
          ["What if the answer is negative?", "You have already secured that grade, even if you score 0% on the final."],
          ["Where do I find the final exam weight?", "It is usually in the course syllabus, for example “Final exam: 20%”."]],
    related: ["/calculators/gpa-calculator", "/calculators/percentage-calculator", "/calculators/date-calculator", "/calculators/age-calculator"],
  },
  {
    slug: "wire-gauge-converter", dir: "converters", tool: "wire", icon: "units",
    title: "Wire Gauge Converter – AWG to mm², mm² to AWG, SWG Chart",
    h1: "Wire Gauge Converter: AWG, SWG and mm²",
    description: "Convert American Wire Gauge (AWG) to mm² and diameter, mm² to AWG, and British SWG to mm. Full AWG and SWG charts calculated from the standard definitions.",
    intro: "Convert between AWG wire sizes, metric cross-sections in mm² and British SWG. AWG values come from the gauge’s defining formula, so every size from 4/0 to 40 is exact.",
    gauge: "wire",
    widget: () => `<div class="tv-calc" data-gauge="wire">
<div class="tv-fields"><label class="tv-field"><span>AWG size</span><select class="tv-in" name="awg">${AWG_LABELS.map(([g, l]) => `<option value="${g}"${g === 12 ? " selected" : ""}>AWG ${l}</option>`).join("")}</select></label></div>
<div class="tv-stats">${stat("Diameter", "awg-d", true)}${stat("Cross-section", "awg-a")}</div>
<div class="tv-fields"><label class="tv-field"><span>Metric size (mm²)</span>${inp("mm2", 2.5, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Closest AWG", "mm2-awg", true)}${stat("Not smaller than", "mm2-min")}</div>
<div class="tv-fields"><label class="tv-field"><span>SWG size</span><select class="tv-in" name="swg">${Object.keys(SWG_IN).map(g => `<option value="${g}"${g === "14" ? " selected" : ""}>SWG ${g}</option>`).join("")}</select></label></div>
<div class="tv-stats">${stat("SWG diameter", "swg-d", true)}${stat("SWG cross-section", "swg-a")}</div></div>`,
    formula: ["AWG diameter (in) = 0.005 × 92^((36 − n) ÷ 39), where 1/0 = 0, 2/0 = −1, 3/0 = −2, 4/0 = −3", "Cross-section (mm²) = π ÷ 4 × diameter (mm)²"],
    example: () => `AWG 12 has a diameter of 0.005 × 92^(24 ÷ 39) = ${fx(awgDiameterIn(12), 4)} in = ${fx(awgDiameterMm(12), 3)} mm, so its cross-section is ${fx(awgAreaMm2(12), 3)} mm². A metric 2.5 mm² cable sits between AWG 14 (${fx(awgAreaMm2(14), 3)} mm²) and AWG 13 (${fx(awgAreaMm2(13), 3)} mm²).`,
    chart: () => `<h2>AWG chart</h2>${table(["AWG", "Diameter (mm)", "Diameter (in)", "Area (mm²)", "Area (kcmil)"], AWG_LABELS.map(([g, l]) => [l, fx(awgDiameterMm(g), 3), fx(awgDiameterIn(g), 4), fx(awgAreaMm2(g), 3), fx(awgCircularMils(g) / 1000, 3)]))}
<h2>SWG chart (British Standard Wire Gauge)</h2>${table(["SWG", "Diameter (mm)", "Diameter (in)", "Area (mm²)"], Object.keys(SWG_IN).map(g => [g, fx(swgDiameterMm(g), 3), fx(SWG_IN[g], 4), fx(swgAreaMm2(g), 3)]))}`,
    about: [["Choosing a cable size", "Gauge only describes the conductor size. The size a circuit needs depends on current, cable length (voltage drop), insulation temperature rating and installation method, under your local electrical code (NEC in the US, BS 7671 in the UK, IEC 60364 elsewhere). Use the voltage drop calculator to check long runs."],
            ["Solid vs stranded wire", "AWG sizes refer to the total conductor cross-section. Stranded wire of the same gauge has nearly the same copper area but a slightly larger outside diameter."]],
    faq: [["What is 12 AWG in mm²?", `12 AWG is ${fx(awgAreaMm2(12), 3)} mm², with a diameter of ${fx(awgDiameterMm(12), 3)} mm.`],
          ["Is 2.5 mm² the same as 14 AWG?", `Not exactly. 14 AWG is ${fx(awgAreaMm2(14), 3)} mm², smaller than 2.5 mm²; 13 AWG (${fx(awgAreaMm2(13), 3)} mm²) is the nearest equivalent. When substituting, choose the size that is not smaller than the one specified.`],
          ["Why does a bigger AWG number mean a thinner wire?", "AWG numbers come from the number of drawing steps used to make the wire: more steps, thinner wire. Every 6 gauges halves the diameter."],
          ["What is the difference between AWG and SWG?", "AWG is used in North America and is defined by a formula; SWG is the older British standard defined by a table. The same number gives different sizes: 14 SWG is 2.032 mm, 14 AWG is 1.628 mm."]],
    related: ["/engineering/voltage-drop-calculator", "/converters/sheet-metal-gauge-chart", "/converters/mm-to-inches", "/solar/solar-load-calculator"],
  },
  {
    slug: "sheet-metal-gauge-chart", dir: "converters", tool: "sheet", icon: "units",
    title: "Sheet Metal Gauge Chart & Converter – Gauge to mm and Inches",
    h1: "Sheet Metal Gauge Chart and Converter",
    description: "Convert sheet metal gauge to thickness in mm and inches for steel, galvanized steel, stainless steel and aluminum, or find the gauge for a thickness. Full gauge chart.",
    intro: "Find the thickness of a sheet metal gauge, or the gauge closest to a thickness. Steel, galvanized, stainless and aluminum use different gauge tables, so always choose the material first.",
    gauge: "sheet",
    widget: () => `<div class="tv-calc" data-gauge="sheet">
<div class="tv-fields"><label class="tv-field"><span>Material</span><select class="tv-in" name="material">${Object.entries(SHEET_MATERIALS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
<label class="tv-field"><span>Gauge</span><select class="tv-in" name="gauge"><option value="16">16 gauge</option></select></label></div>
<div class="tv-stats">${stat("Nominal thickness", "thick", true)}${stat("Gauge table", "material")}</div>
<div class="tv-fields"><label class="tv-field"><span>Thickness (mm)</span>${inp("mm", 1.5, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Closest gauge", "from-mm", true)}</div></div>`,
    formula: ["Steel, galvanized and stainless: thickness from the published gauge tables", "Aluminum: Brown & Sharpe gauge, thickness (in) = 0.005 × 92^((36 − n) ÷ 39)"],
    example: () => `16 gauge is ${fx(sheetThicknessIn("steel", 16) * 25.4, 3)} mm in standard steel, ${fx(sheetThicknessIn("galvanized", 16) * 25.4, 3)} mm in galvanized steel, ${fx(sheetThicknessIn("stainless", 16) * 25.4, 3)} mm in stainless steel and only ${fx(sheetThicknessIn("aluminum", 16) * 25.4, 3)} mm in aluminum.`,
    chart: () => {
      const gauges = Array.from({ length: 28 }, (_, i) => i + 3);
      const cell = (m, g) => { const t = sheetThicknessIn(m, g); return Number.isFinite(t) ? `${fx(t * 25.4, 3)} mm / ${fx(t, 4)}″` : "—"; };
      return `<h2>Sheet metal gauge chart</h2>${table(["Gauge", "Steel", "Galvanized", "Stainless", "Aluminum"], gauges.map(g => [String(g), cell("steel", g), cell("galvanized", g), cell("stainless", g), cell("aluminum", g)]))}`;
    },
    about: [["Nominal thickness and tolerance", "Gauge tables give nominal thicknesses. Real sheet varies within mill tolerances and coatings add thickness, so measure with a micrometer or confirm with the supplier for precise work."],
            ["Why materials differ", "Steel gauges were originally based on weight per square foot, while aluminum uses the Brown & Sharpe wire gauge. That is why the same gauge number gives different thicknesses for different metals."]],
    faq: [["How thick is 16 gauge steel?", `${fx(sheetThicknessIn("steel", 16), 4)} in (${fx(sheetThicknessIn("steel", 16) * 25.4, 3)} mm) for standard steel.`],
          ["Which is thicker, 10 or 20 gauge?", "10 gauge. Higher gauge numbers mean thinner sheet."],
          ["How thick is 18 gauge aluminum?", `${fx(sheetThicknessIn("aluminum", 18), 4)} in (${fx(sheetThicknessIn("aluminum", 18) * 25.4, 3)} mm).`],
          ["What gauge is 1 mm sheet?", "About 19–20 gauge in steel, depending on the material table; enter 1 in the thickness box to see the closest gauge for your material."]],
    related: ["/converters/wire-gauge-converter", "/converters/mm-to-inches", "/construction/board-foot-calculator", "/converters/cm-to-inches"],
  },
];

// ------------------------------------------------------------------ rendering
const NAMES = Object.fromEntries(TOOLS.map(t => [`/${t.dir}/${t.slug}`, t.h1]));
const OTHER = {
  "/converters/cm-to-inches": "CM to Inches Converter", "/converters/mm-to-inches": "MM to Inches Converter",
  "/engineering/voltage-drop-calculator": "Voltage Drop Calculator", "/solar/solar-load-calculator": "Solar Load Calculator",
  "/construction/board-foot-calculator": "Board Foot Calculator",
};

function scaleTable() {
  return `<h2>4.0 grade scale used</h2>${table(["Letter", "Grade points"], Object.entries(GRADE_POINTS).map(([l, p]) => [l, p.toFixed(1)]))}`;
}

function body(t) {
  const related = t.related.map(p => `<a class="tv-card" href="${p}"><span class="tv-card-body"><span class="tv-card-title">${esc(NAMES[p] || OTHER[p])}</span></span></a>`).join("");
  const script = t.gauge ? "/converters/gauge-ui.js" : "/calculators/everyday-ui.js";
  return `<!-- tv:tool -->
<section class="tv-page-hero tv-conv-hero"><div class="tv-conv-head"><h1>${esc(t.h1)}</h1><p class="tv-lead">${esc(t.intro)}</p></div>
${t.widget()}</section>
<div class="tv-conv-layout"><article class="tv-prose">
<h2>How it works</h2>
<div class="tv-formula">${t.formula.map(x => `<p>${esc(x)}</p>`).join("")}</div>
<p><strong>Worked example.</strong> ${esc(t.example())}</p>
${t.chart ? t.chart() : ""}${t.scale ? scaleTable() : ""}
${t.about.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join("\n")}
<h2>Frequently asked questions</h2>
${t.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n")}
</article>
<aside class="tv-conv-aside"><h2 class="tv-aside-h">Related tools</h2><div class="tv-related">${related}</div>
<a class="tv-aside-all" href="/${t.dir}/">All ${esc(HUBS[t.dir].toLowerCase())} →</a></aside></div>
<script type="module" src="${script}"></script>
<!-- /tv:tool -->`;
}

function head(t) {
  const url = `${SITE}/${t.dir}/${t.slug}`, title = `${t.title} | ToolVault`;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebApplication", "@id": `${url}#app`, name: t.h1, url, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: t.description },
    { "@type": "WebPage", "@id": `${url}#page`, name: title, url, description: t.description, isPartOf: { "@type": "WebSite", name: "ToolVault", url: `${SITE}/` } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "ToolVault", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: HUBS[t.dir], item: `${SITE}/${t.dir}/` },
      { "@type": "ListItem", position: 3, name: t.h1, item: url }] }] };
  return `<!-- tv:tool-head -->
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="description" content="${esc(t.description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${ROBOTS}">
<meta name="theme-color" content="#0b8f78">
<meta property="og:site_name" content="ToolVault">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(t.description)}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<!-- /tv:tool-head -->`;
}

const HEAD_RE = /<!-- tv:tool-head -->[\s\S]*?<!-- \/tv:tool-head -->/;
const BODY_RE = /<!-- tv:tool -->[\s\S]*?<!-- \/tv:tool -->/;

async function main() {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const t of TOOLS) {
    const file = join(ROOT, t.dir, `${t.slug}.html`);
    const exists = await access(file).then(() => true, () => false);
    const original = exists ? await readFile(file, "utf8") : "";
    const html = exists
      ? original.replace(HEAD_RE, () => head(t)).replace(BODY_RE, () => body(t))
      : `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n${head(t)}\n</head>\n<body>\n<main id="main" class="wrap">${body(t)}</main>\n</body>\n</html>\n`;
    if (html !== original) { stale++; if (!check) await writeFile(file, html); }
    console.log(`${t.dir}/${t.slug}.html`);
  }
  if (check && stale) { console.error(`${stale} tool page(s) out of date: run node scripts/tools.mjs`); process.exitCode = 1; }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
