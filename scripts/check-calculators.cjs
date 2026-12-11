// End-to-end accuracy check for every calculator page.
//
// Drives each page in a real browser (Playwright + Chromium), enters known
// cases, and compares what the page displays with values computed here from
// first principles. Also switches units to confirm values convert without
// changing the result.
//
//   python3 -m http.server 8811 --bind 127.0.0.1 &   # from the repo root
//   node scripts/check-calculators.cjs [base-url]
//
// Exit code 1 if any check fails.

const { chromium } = require("playwright");
const BASE = (process.argv[2] || "http://127.0.0.1:8811").replace(/\/$/, "");

const FT = 0.3048, IN = 0.0254, FT2_PER_M2 = 1 / (FT * FT), FT3_PER_M3 = 1 / FT ** 3, YD3_PER_M3 = 1 / (3 * FT) ** 3;
const L_PER_GAL = 3.785411784;
let failures = 0, passes = 0;

function check(name, ok, detail = "") {
  if (ok) passes++; else failures++;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${detail ? "  " + detail : ""}`);
}
const close = (a, b, tol) => Math.abs(a - b) <= tol;

async function open(browser, path) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => {
    // QR library: serve a local copy when QR_LIB is set (offline runs), else fetch the CDN.
    if (/qrcode-generator/.test(r.request().url())) return process.env.QR_LIB ? r.fulfill({ path: process.env.QR_LIB, contentType: "application/javascript" }) : r.continue();
    return r.abort();
  });
  await page.goto(BASE + path);
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll("main details").forEach(d => (d.open = true)));
  page.errors = errors;
  return page;
}
async function set(page, selector, value) {
  await page.locator(selector).first().fill(String(value));
  await page.locator(selector).first().dispatchEvent("input");
  await page.locator(selector).first().dispatchEvent("change");
  await page.waitForTimeout(80);
}
async function choose(page, selector, value) {
  await page.locator(selector).first().selectOption(value);
  await page.waitForTimeout(80);
}
async function text(page) { return (await page.innerText("main")).replace(/\s+/g, " "); }
// Number displayed right after a result label (first exact, case-sensitive
// match), e.g. after "NET VOLUME". Result labels are upper case on the pages.
async function after(page, label) {
  const t = await text(page);
  const i = t.indexOf(label);
  if (i < 0) return NaN;
  const m = t.slice(i + label.length).match(/-?[\d,]*\.?\d+/);
  return m ? Number(m[0].replace(/,/g, "")) : NaN;
}
async function value(page, selector) { return Number(await page.locator(selector).first().inputValue()); }
function noErrors(page, name) { check(`${name}: no script errors`, page.errors.length === 0, page.errors.join("; ")); }

const tests = {
  async concrete(b) {
    const p = await open(b, "/construction/concrete-calculator.html");
    // Default: 5 m × 4 m × 10 cm slab, 10% waste, 2400 kg/m³.
    const gross = 5 * 4 * 0.1 * 1.1;
    check("concrete: order volume m³", close(await after(p, "ORDER VOLUME"), gross, 0.0005));
    check("concrete: yd³", close(await after(p, "yd³") || await after(p, "VOLUME"), gross * YD3_PER_M3, 0.002) || (await text(p)).includes((gross * YD3_PER_M3).toFixed(3)));
    check("concrete: weight kg", (await text(p)).includes((gross * 2400).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })));
    // Change length; switch its unit to ft — the result must not change.
    await set(p, '[data-key="length"]', 6.5);
    const g2 = 6.5 * 4 * 0.1 * 1.1;
    check("concrete: recalculates on input", close(await after(p, "ORDER VOLUME"), g2, 0.0005));
    await choose(p, 'select[data-unit-for="length"]', "ft");
    check("concrete: m→ft converts value", close(await value(p, '[data-key="length"]'), 6.5 / FT, 1e-4));
    check("concrete: result unchanged after unit switch", close(await after(p, "ORDER VOLUME"), g2, 0.0005));
    noErrors(p, "concrete"); await p.close();
  },
  async gravel(b) {
    const p = await open(b, "/construction/gravel-calculator.html");
    const gross = 10 * 5 * 0.1 * 1.1;
    check("gravel: m³", (await text(p)).includes(gross.toFixed(2) + " m³"));
    check("gravel: tonnes", close(await after(p, "WEIGHT"), gross * 1.6, 0.006));
    check("gravel: US tons", (await text(p)).includes((gross * 1.6 * 1.10231131).toFixed(2) + " US tons"));
    check("gravel: yd³", close(await after(p, "cubic metres VOLUME"), gross * YD3_PER_M3, 0.006) || (await text(p)).includes((gross * YD3_PER_M3).toFixed(2)));
    await set(p, "#bagSize", 25);
    check("gravel: bags", (await text(p)).includes(String(Math.ceil(gross * 1600 / 25))));
    await choose(p, 'select[data-unit-for="depth"]', "in");
    check("gravel: cm→in converts", close(await value(p, '[data-key="depth"]'), 0.1 / IN, 1e-4));
    check("gravel: result unchanged after unit switch", (await text(p)).includes(gross.toFixed(2) + " m³"));
    noErrors(p, "gravel"); await p.close();
  },
  async mulch(b) {
    const p = await open(b, "/construction/mulch-calculator.html");
    // Default: 20 ft × 10 ft, 3 in, 5% → 52.5 ft³ = 1.944 yd³; 2 ft³ bags.
    const ft3 = 20 * 10 * 0.25 * 1.05;
    check("mulch: cubic yards", close(await after(p, "MULCH NEEDED"), ft3 / 27, 0.006));
    check("mulch: bags", (await after(p, "BAGS NEEDED")) === Math.ceil(ft3 / 2));
    check("mulch: cubic feet", close(await after(p, "CUBIC FEET"), ft3, 0.06));
    await set(p, "#existing", 1);
    const ft3b = 20 * 10 * (2 / 12) * 1.05;
    check("mulch: existing depth reduces volume", close(await after(p, "MULCH NEEDED"), ft3b / 27, 0.006));
    noErrors(p, "mulch"); await p.close();
  },
  async paint(b) {
    const p = await open(b, "/construction/paint-calculator.html");
    const litres = 2 * (4 + 3) * 2.7 * 2 / 10 * 1.05;
    check("paint: litres", (await text(p)).includes(litres.toFixed(2) + " L"));
    check("paint: US gallons", (await text(p)).includes((litres / L_PER_GAL).toFixed(2)));
    await choose(p, "#lengthUnit", "ft");
    check("paint: m→ft converts", close(await value(p, "#length"), 4 / FT, 1e-4));
    check("paint: result unchanged after unit switch", (await text(p)).includes(litres.toFixed(2) + " L"));
    await set(p, "#canSize", 4);
    check("paint: whole cans", (await after(p, "WHOLE CANS")) === Math.ceil(litres / 4));
    noErrors(p, "paint"); await p.close();
  },
  async stair(b) {
    const p = await open(b, "/construction/stair-calculator.html");
    // Default: 9 ft rise, 7.5 in target, 10 in tread → 15 risers of 7.2 in.
    const rise = 108, risers = Math.ceil(rise / 7.5), riser = rise / risers, run = (risers - 1) * 10;
    check("stair: risers", (await after(p, "RISERS")) === risers, `got ${await after(p, "RISERS")}`);
    check("stair: riser height", close(await after(p, "RISER HEIGHT"), riser, 0.006));
    check("stair: total run", close(await after(p, "TOTAL RUN"), run, 0.006));
    check("stair: stringer length", (await text(p)).includes(Math.hypot(rise, run).toFixed(2)));
    check("stair: angle", close(await after(p, "STAIR ANGLE"), Math.atan2(riser, 10) * 180 / Math.PI, 0.006));
    await set(p, "#totalRise", "8 1/2");
    const r2 = 102, n2 = Math.ceil(r2 / 7.5);
    check("stair: fraction input (8 1/2 ft)", (await after(p, "RISERS")) === n2, `got ${await after(p, "RISERS")}`);
    noErrors(p, "stair"); await p.close();
  },
  async roof(b) {
    const p = await open(b, "/construction/roof-pitch-calculator.html");
    check("roof: 6/12 angle", (await text(p)).includes("26.57"));
    check("roof: 6/12 rafter for 12 in run", (await text(p)).includes((12 * Math.sqrt(1.25)).toFixed(2)));
    await set(p, "#rise", 9);
    check("roof: 9/12 angle", (await text(p)).includes((Math.atan(9 / 12) * 180 / Math.PI).toFixed(2)));
    noErrors(p, "roof"); await p.close();
  },
  async boardFoot(b) {
    const p = await open(b, "/construction/board-foot-calculator.html");
    check("board foot: 1×6×8 = 4 BF raw", (await after(p, "RAW BOARD FEET")) === 4);
    check("board foot: +10% = 4.4", close(await after(p, "BOARD FEET TO BUY"), 4.4, 1e-9));
    await set(p, '[data-key="thickness"]', "1 1/2");
    await set(p, '[data-key="width"]', 3.5);
    check("board foot: 1 1/2 × 3.5 × 8 = 3.5 BF", close(await after(p, "RAW BOARD FEET"), 1.5 * 3.5 * 8 / 12, 0.006));
    noErrors(p, "board foot"); await p.close();
  },
  async squareFootage(b) {
    const p = await open(b, "/calculators/square-footage-calculator.html");
    const t = await text(p);
    check("square footage: 12×10 ft = 120 ft²", t.includes("120 ft²") || t.includes("120.00 ft²"));
    check("square footage: m²", t.includes((120 / FT2_PER_M2).toFixed(2)));
    noErrors(p, "square footage"); await p.close();
  },
  async acBtu(b) {
    const p = await open(b, "/calculators/ac-btu-calculator.html");
    check("AC: 15×12 ft → 6,000 BTU/h", (await text(p)).includes("6,000 BTU/h"));
    await set(p, "#length", 20); await set(p, "#width", 20);
    check("AC: 400 ft² → 9,000 BTU/h", (await text(p)).includes("9,000 BTU/h"));
    await p.locator('label[for="kitchen-yes"], label:has(#kitchen-yes)').first().click(); await p.waitForTimeout(80);
    check("AC: +4,000 kitchen → 13,000 → 14,000 standard", (await text(p)).includes("14,000 BTU/h"));
    noErrors(p, "AC"); await p.close();
  },
  async voltageDrop(b) {
    const p = await open(b, "/engineering/voltage-drop-calculator.html");
    // Default: DC 48 V, 20 A, 30 m one way, 6 mm² copper.
    const v = 2 * 20 * 30 * 1.724e-8 / 6e-6;
    check("voltage drop: volts", close(await after(p, "VOLTAGE DROP"), v, 0.0006), `expected ${v.toFixed(3)} V`);
    check("voltage drop: percent", (await text(p)).includes((v / 48 * 100).toFixed(2)));
    await choose(p, "#material", "aluminum");
    const va = 2 * 20 * 30 * 2.826e-8 / 6e-6;
    check("voltage drop: aluminium", close(await after(p, "VOLTAGE DROP"), va, 0.0006), `expected ${va.toFixed(3)} V`);
    noErrors(p, "voltage drop"); await p.close();
  },
  async solarLoad(b) {
    const p = await open(b, "/solar/solar-load-calculator.html");
    // Defaults: 5×10 W×6 h + 3×70 W×8 h + 1×100 W×5 h = 2.48 kWh/day; 5 sun-hours, 20% losses.
    const wh = 5 * 10 * 6 + 3 * 70 * 8 + 100 * 5, pv = Math.ceil(wh / (5 * 0.8) / 10) * 10;
    const t = await text(p);
    check("solar load: daily kWh", t.includes((wh / 1000).toFixed(2) + " kWh"));
    check("solar load: PV kW", t.includes((pv / 1000).toFixed(2) + " kW"), `expected ${(pv / 1000).toFixed(2)} kW`);
    check("solar load: connected W", t.includes("360 W") || t.includes("360W"));
    noErrors(p, "solar load"); await p.close();
  },
  async solarArea(b) {
    const p = await open(b, "/solar/solar-panel-area-calculator.html");
    const one = 2.382 * 1.134, total = one * 8, install = total * 1.2;
    const t = await text(p);
    check("solar area: panel m²", t.includes(one.toFixed(2)));
    check("solar area: installation m²", t.includes(install.toFixed(2)));
    check("solar area: installation ft²", t.includes((install * FT2_PER_M2).toFixed(2)));
    check("solar area: whole-number panel count", /for 8 panels/.test(t));
    await choose(p, "#lengthUnit", "m");
    check("solar area: mm→m keeps 2.382", close(await value(p, "#length"), 2.382, 1e-9), `got ${await value(p, "#length")}`);
    check("solar area: result unchanged after unit switch", (await text(p)).includes(install.toFixed(2)));
    noErrors(p, "solar area"); await p.close();
  },
  async converters(b) {
    const cases = [
      ["cm-to-inches", 30, 30 / 2.54, 12, 12 * 2.54],
      ["mm-to-inches", 19, 19 / 25.4, 1, 25.4],
      ["feet-to-meters", 12, 12 * 0.3048, 5, 5 / 0.3048],
      ["miles-to-km", 26.2, 26.2 * 1.609344, 10, 10 / 1.609344],
      ["kg-to-lbs", 70, 70 / 0.45359237, 150, 150 * 0.45359237],
      ["grams-to-ounces", 250, 250 / 28.349523125, 8, 8 * 28.349523125],
      ["ml-to-oz", 330, 330 / 29.5735295625, 16, 16 * 29.5735295625],
      ["liters-to-gallons", 50, 50 / 3.785411784, 5, 5 * 3.785411784],
      ["celsius-to-fahrenheit", 37, 37 * 9 / 5 + 32, 350, (350 - 32) * 5 / 9],
    ];
    for (const [slug, a, aExpected, bIn, bExpected] of cases) {
      const p = await open(b, `/converters/${slug}.html`);
      await set(p, "#conv-a", a);
      check(`${slug}: forward`, close(await value(p, "#conv-b"), aExpected, 1e-6), `got ${await value(p, "#conv-b")}`);
      await set(p, "#conv-b", bIn);
      check(`${slug}: reverse`, close(await value(p, "#conv-a"), bExpected, 1e-6), `got ${await value(p, "#conv-a")}`);
      if (slug === "ml-to-oz" || slug === "liters-to-gallons") {
        await set(p, "#conv-a", 100);
        await choose(p, "#conv-b-unit", slug === "ml-to-oz" ? "ukfloz" : "ukgal");
        const uk = slug === "ml-to-oz" ? 100 / 28.4130625 : 100 / 4.54609;
        check(`${slug}: UK unit`, close(await value(p, "#conv-b"), uk, 1e-6), `got ${await value(p, "#conv-b")}`);
      }
      noErrors(p, slug); await p.close();
    }
    const p = await open(b, "/converters/feet-and-inches-to-cm.html");
    await set(p, "#conv-ft", 6); await set(p, "#conv-in", 2);
    check("height: 6 ft 2 in → 187.96 cm", close(await value(p, "#conv-cm"), 74 * 2.54, 1e-6));
    await set(p, "#conv-cm", 170);
    check("height: 170 cm → 5 ft 6.93 in", (await value(p, "#conv-ft")) === 5 && close(await value(p, "#conv-in"), 170 / 2.54 - 60, 0.006));
    noErrors(p, "height"); await p.close();
  },
  async everyday(b) {
    const out = async (p, key) => (await p.locator(`[data-out="${key}"]`).first().textContent()).trim();
    let p = await open(b, "/calculators/percentage-calculator.html");
    check("percentage: 15% of 80 = 12", (await out(p, "r1")) === "12");
    check("percentage: 30 is 25% of 120", (await out(p, "r2")) === "25%");
    check("percentage: 80 → 100 is +25%", (await out(p, "r3")).startsWith("+25%"));
    check("percentage: 200 − 15% = 170", (await out(p, "r4")) === "170");
    check("percentage: difference 40 vs 60 = 40%", (await out(p, "r5")) === "40%");
    await set(p, '[name="f3"]', 100); await set(p, '[name="t3"]', 80);
    check("percentage: 100 → 80 is −20%", (await out(p, "r3")).startsWith("-20%"));
    noErrors(p, "percentage"); await p.close();

    p = await open(b, "/calculators/age-calculator.html");
    await set(p, '[name="on"]', "2026-11-30");
    check("age: 1990-06-15 on 2026-11-30", (await out(p, "main")) === "36 years, 5 months, 15 days", await out(p, "main"));
    check("age: born on a Friday", (await out(p, "weekday")) === "Friday");
    await set(p, '[name="dob"]', "2004-02-29"); await set(p, '[name="on"]', "2026-02-28");
    check("age: leap-day birthday", (await out(p, "main")) === "22 years, 0 months, 0 days", await out(p, "main"));
    noErrors(p, "age"); await p.close();

    p = await open(b, "/calculators/date-calculator.html");
    await set(p, '[name="start"]', "2026-03-01"); await set(p, '[name="end"]', "2026-06-01");
    check("date: 1 Mar → 1 Jun 2026 = 92 days", (await out(p, "days")) === "92 days");
    await p.locator('[name="inclusive"]').check(); await p.waitForTimeout(80);
    check("date: inclusive = 93 days", (await out(p, "days")) === "93 days");
    await set(p, '[name="base"]', "2026-11-30");
    check("date: +90 days = 28 Feb 2027", (await out(p, "result")) === "Sunday, February 28, 2027", await out(p, "result"));
    noErrors(p, "date"); await p.close();

    p = await open(b, "/calculators/time-card-calculator.html");
    check("time card: 5 × (9:00–17:30 − 30 min) = 40 h", (await out(p, "total")) === "40:00 (40 hours)", await out(p, "total"));
    await set(p, '[name="rate"]', 20);
    check("time card: pay $800", (await out(p, "pay")) === "$800");
    await set(p, "tr[data-day] [data-end]", "19:30");
    check("time card: 2 h overtime → $860", (await out(p, "overtime")) === "2 h" && (await out(p, "pay")) === "$860", `${await out(p, "overtime")} ${await out(p, "pay")}`);
    noErrors(p, "time card"); await p.close();

    p = await open(b, "/calculators/gpa-calculator.html");
    check("GPA: A·3, B+·4, A−·3, B·3 = 3.48", (await out(p, "gpa")) === (45.3 / 13).toFixed(2), await out(p, "gpa"));
    await set(p, '[name="pgpa"]', 3.2); await set(p, '[name="pcredits"]', 60);
    check("GPA: cumulative", (await out(p, "cum")) === ((3.2 * 60 + 45.3) / 73).toFixed(2), await out(p, "cum"));
    noErrors(p, "GPA"); await p.close();

    p = await open(b, "/calculators/final-grade-calculator.html");
    check("final grade: 85 → 90 with 25% final needs 105%", (await out(p, "need")) === "105%");
    check("final grade: 80% needs 65%", (await out(p, "t80")) === "65%");
    noErrors(p, "final grade"); await p.close();

    p = await open(b, "/converters/wire-gauge-converter.html");
    check("wire: AWG 12 = 2.053 mm", (await out(p, "awg-d")).startsWith("2.053 mm"), await out(p, "awg-d"));
    check("wire: 2.5 mm² → nearest AWG 13", (await out(p, "mm2-awg")).startsWith("Nearest: AWG 13"), await out(p, "mm2-awg"));
    check("wire: SWG 14 = 2.032 mm", (await out(p, "swg-d")).startsWith("2.032 mm"));
    noErrors(p, "wire gauge"); await p.close();

    p = await open(b, "/converters/sheet-metal-gauge-chart.html");
    check("sheet: 16 ga steel = 1.519 mm", (await out(p, "thick")).startsWith("1.519 mm"), await out(p, "thick"));
    check("sheet: 1.5 mm steel → 16 gauge", (await out(p, "from-mm")).startsWith("16 gauge"));
    await choose(p, '[name="material"]', "aluminum");
    check("sheet: 16 ga aluminum = 1.29 mm", (await out(p, "thick")).startsWith("1.29 mm"), await out(p, "thick"));
    noErrors(p, "sheet gauge"); await p.close();
  },
  async tier3(b) {
    const out = async (p, key) => (await p.locator(`[data-out="${key}"]`).first().textContent()).trim();
    let p = await open(b, "/construction/cubic-yard-calculator.html");
    await set(p, '[name="l"]', 10); await set(p, '[name="w"]', 10); await set(p, '[name="d"]', 3); await set(p, '[name="waste"]', 0);
    check("cubic yard: 10×10 ft × 3 in = 0.93 yd³", (await out(p, "yd3")) === "0.93 yd³", await out(p, "yd3"));
    check("cubic yard: 25 ft³, 13 bags of 2 ft³", (await out(p, "ft3")) === "25 ft³" && (await out(p, "bags")) === "13 bags", `${await out(p, "ft3")} ${await out(p, "bags")}`);
    await p.click('label:has([name="units"][value="met"])'); await p.waitForTimeout(80);
    check("cubic yard: metric switch keeps the volume", (await out(p, "m3")) === "0.71 m³" && close(await value(p, '[name="l"]'), 3.048, 1e-4), await out(p, "m3"));
    noErrors(p, "cubic yard"); await p.close();

    p = await open(b, "/construction/topsoil-calculator.html");
    check("topsoil: 20×10 ft × 4 in +10% = 2.72 yd³", (await out(p, "yd3")) === "2.72 yd³", await out(p, "yd3"));
    noErrors(p, "topsoil"); await p.close();

    p = await open(b, "/construction/tile-calculator.html");
    await set(p, '[name="grout"]', 0);
    check("tile: 120 ft², 12×12 in, 10% = 132 tiles, 14 boxes", (await out(p, "tiles")) === "132 tiles" && (await out(p, "boxes")).startsWith("14 boxes"), `${await out(p, "tiles")} ${await out(p, "boxes")}`);
    noErrors(p, "tile"); await p.close();

    p = await open(b, "/construction/flooring-calculator.html");
    check("flooring: 180 ft² +10% at 20 ft²/box = 10 boxes", (await out(p, "boxes")).startsWith("10 boxes"), await out(p, "boxes"));
    noErrors(p, "flooring"); await p.close();

    p = await open(b, "/construction/drywall-calculator.html");
    check("drywall: 12×10×8 room + ceiling − 40 ft² = 15 sheets", (await out(p, "sheets")) === "15 sheets", await out(p, "sheets"));
    noErrors(p, "drywall"); await p.close();

    p = await open(b, "/construction/brick-calculator.html");
    check("brick: 20×8 ft US modular +5% = 1,134", (await out(p, "count")) === "1,134 units", await out(p, "count"));
    noErrors(p, "brick"); await p.close();

    p = await open(b, "/construction/asphalt-calculator.html");
    await set(p, '[name="waste"]', 0);
    check("asphalt: 50×12 ft × 2 in = 7.25 US tons", (await out(p, "tons")).startsWith("7.25 US tons"), await out(p, "tons"));
    noErrors(p, "asphalt"); await p.close();

    p = await open(b, "/construction/fence-calculator.html");
    check("fence: 100 ft, 1 gate → 14 posts, 36 rails, 192 pickets", (await out(p, "posts")) === "14 posts" && (await out(p, "rails")).startsWith("36 rails") && (await out(p, "pickets")) === "192 pickets", `${await out(p, "posts")} ${await out(p, "rails")} ${await out(p, "pickets")}`);
    check("fence: 80 lb bags, 2 per hole, 22 total", (await out(p, "bags")) === "22 bags (2 per hole)", await out(p, "bags"));
    await p.click('label:has([name="units"][value="met"])'); await p.waitForTimeout(80);
    check("fence: metric switch keeps 14 posts", (await out(p, "posts")) === "14 posts", await out(p, "posts"));
    noErrors(p, "fence"); await p.close();

    p = await open(b, "/construction/deck-calculator.html");
    check("deck: 16×12 ft → 29 boards, 13 joists, 2x10", (await out(p, "boards")) === "29 boards" && (await out(p, "joists")).startsWith("13 joists") && (await out(p, "size")).startsWith("2x10"), `${await out(p, "boards")} | ${await out(p, "joists")} | ${await out(p, "size")}`);
    await set(p, '[name="p"]', 11);
    check("deck: 11 ft span → 2x8", (await out(p, "size")).startsWith("2x8"), await out(p, "size"));
    await set(p, '[name="p"]', 20);
    check("deck: 20 ft span → needs a beam", (await out(p, "size")).startsWith("Span too long"), await out(p, "size"));
    noErrors(p, "deck"); await p.close();

    p = await open(b, "/engineering/watts-amps-converter.html");
    await set(p, '[name="watts"]', 1500);
    check("watts→amps: 1500 W / 120 V = 12.5 A", (await value(p, '[name="amps"]')) === 12.5);
    await choose(p, '[name="system"]', "three"); await set(p, '[name="volts"]', 400); await set(p, '[name="pf"]', 0.85); await set(p, '[name="amps"]', 10);
    check("amps→watts: 3-phase 400 V 10 A pf 0.85 ≈ 5889 W", close(await value(p, '[name="watts"]'), Math.sqrt(3) * 4000 * 0.85, 0.01));
    noErrors(p, "watts amps"); await p.close();

    p = await open(b, "/engineering/ohms-law-calculator.html");
    check("ohm: 12 V, 2 A → 6 Ω, 24 W", (await value(p, '[data-q="R"]')) === 6 && (await value(p, '[data-q="P"]')) === 24);
    await set(p, '[data-q="R"]', 4);
    check("ohm: then R = 4 keeps I = 2 → 8 V, 16 W", (await value(p, '[data-q="V"]')) === 8 && (await value(p, '[data-q="P"]')) === 16);
    noErrors(p, "ohms law"); await p.close();

    p = await open(b, "/engineering/electricity-cost-calculator.html");
    check("cost: 1500 W × 4 h × $0.17 = $30.60/month", (await out(p, "month")) === "180 kWh · $30.60", await out(p, "month"));
    noErrors(p, "electricity cost"); await p.close();

    p = await open(b, "/engineering/wire-size-calculator.html");
    check("wire size: 20 A 120 V 50 ft 3% → AWG 12", (await out(p, "awg")).startsWith("AWG 12 "), await out(p, "awg"));
    noErrors(p, "wire size"); await p.close();
  },
};

const tier4 = {
  async tier4(b) {
    const out = async (p, key) => (await p.locator(`[data-out="${key}"]`).first().textContent()).trim();
    let p = await open(b, "/converters/square-feet-to-square-meters.html");
    check("area: 1000 ft² = 92.90304 m²", (await value(p, "#conv-b")) === 92.90304, String(await value(p, "#conv-b")));
    await choose(p, "#conv-b-unit", "yd2");
    check("area: 1000 ft² = 111.111111 yd²", close(await value(p, "#conv-b"), 1000 / 9, 1e-5));
    noErrors(p, "sq ft"); await p.close();

    p = await open(b, "/converters/acres-to-hectares.html");
    check("acres: 10 ac = 4.046856 ha", close(await value(p, "#conv-b"), 4.0468564224, 1e-6));
    await set(p, "#conv-b", 1);
    check("acres: 1 ha = 2.471054 ac", close(await value(p, "#conv-a"), 2.4710538, 1e-6));
    noErrors(p, "acres"); await p.close();

    p = await open(b, "/converters/mph-to-kmh.html");
    check("speed: 60 mph = 96.56064 km/h", (await value(p, "#conv-b")) === 96.56064);
    noErrors(p, "mph"); await p.close();

    p = await open(b, "/converters/roman-numeral-converter.html");
    check("roman: 2026 = MMXXVI", (await out(p, "rsum")) === "2,026 = MMXXVI", await out(p, "rsum"));
    await set(p, '[name="rom"]', "mcmxciv");
    check("roman: MCMXCIV = 1994", (await value(p, '[name="num"]')) === 1994);
    await set(p, '[name="rom"]', "IIII");
    check("roman: IIII rejected with IV hint", (await out(p, "error")).includes("standard form of 4 is IV"), await out(p, "error"));
    noErrors(p, "roman"); await p.close();

    p = await open(b, "/calculators/hours-calculator.html");
    check("hours: 9:00–17:30 minus 30 = 8 h", (await out(p, "dur")).startsWith("8 h 0 min") && (await out(p, "dec")) === "8 hours", `${await out(p, "dur")} | ${await out(p, "dec")}`);
    await set(p, '[name="s"]', "22:00"); await set(p, '[name="e"]', "06:15"); await set(p, '[name="brk"]', 0);
    check("hours: overnight 22:00–06:15 = 8.25 h", (await out(p, "dec")) === "8.25 hours", await out(p, "dec"));
    check("hours: 22:30 + 3:45 = 2:15 AM next day", (await out(p, "clock")) === "2:15 AM (02:15), next day", await out(p, "clock"));
    noErrors(p, "hours"); await p.close();

    p = await open(b, "/text/word-counter.html");
    await set(p, '[name="text"]', "Hello world. Don't stop — it's well-known!\n\nSecond paragraph here?");
    check("words: 9 words, 3 sentences, 2 paragraphs", (await out(p, "words")) === "9" && (await out(p, "sentences")) === "3" && (await out(p, "paragraphs")) === "2", `${await out(p, "words")} ${await out(p, "sentences")} ${await out(p, "paragraphs")}`);
    noErrors(p, "word counter"); await p.close();

    p = await open(b, "/text/case-converter.html");
    await set(p, '[name="text"]', "the lord of the rings");
    await p.click('[data-case="title"]'); await p.waitForTimeout(50);
    check("case: title case", (await p.inputValue('[name="result"]')) === "The Lord of the Rings", await p.inputValue('[name="result"]'));
    await p.click('[data-case="snake"]'); await p.waitForTimeout(50);
    check("case: snake_case", (await p.inputValue('[name="result"]')) === "the_lord_of_the_rings");
    noErrors(p, "case"); await p.close();

    p = await open(b, "/text/password-generator.html");
    const pw1 = await out(p, "pw");
    check("password: 16 chars, all types", pw1.length === 16 && /[a-z]/.test(pw1) && /[A-Z]/.test(pw1) && /\d/.test(pw1) && /[^A-Za-z0-9]/.test(pw1), pw1);
    await p.click('[data-act="gen"]'); await p.waitForTimeout(50);
    check("password: new one differs", (await out(p, "pw")) !== pw1);
    await p.uncheck('[name="symbols"]'); await set(p, '[name="len"]', 24);
    const pw2 = await out(p, "pw");
    check("password: 24 chars, no symbols", /^[A-Za-z0-9]{24}$/.test(pw2), pw2);
    check("password: strength shown", (await out(p, "strength")) === "Very strong" && (await out(p, "bits")).startsWith("143 bits"), `${await out(p, "strength")} ${await out(p, "bits")}`);
    noErrors(p, "password"); await p.close();

    p = await open(b, "/text/random-number-generator.html");
    await p.click('[data-preset="1,49,6,1"]'); await p.waitForTimeout(50);
    const nums = (await out(p, "nums")).split(", ").map(Number);
    check("random: 6 unique numbers in 1–49", nums.length === 6 && new Set(nums).size === 6 && nums.every(x => x >= 1 && x <= 49), nums.join());
    await set(p, '[name="max"]', 5); await set(p, '[name="count"]', 6); await p.click('[data-act="gen"]');
    check("random: too many unique numbers is an error", (await out(p, "error")).startsWith("Only 5"), await out(p, "error"));
    noErrors(p, "random"); await p.close();

    p = await open(b, "/text/qr-code-generator.html");
    await p.waitForTimeout(300);
    const dark = await p.evaluate(() => { const c = document.querySelector("[data-text] canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) k++; return k; });
    check("qr: preview drawn", dark > 2000 && (await out(p, "info")).startsWith("Version"), `${dark} ${await out(p, "info")}`);
    await choose(p, '[name="kind"]', "wifi"); await set(p, '[name="ssid"]', "Home");
    check("qr: Wi-Fi needs a password", (await out(p, "error")).includes("password"), await out(p, "error"));
    noErrors(p, "qr"); await p.close();
  },
};
Object.assign(tests, tier4);

(async () => {
  const browser = await chromium.launch();
  for (const [name, fn] of Object.entries(tests)) {
    console.log(name);
    try { await fn(browser); } catch (e) { check(`${name}: ran without exception`, false, e.message.split("\n")[0]); }
  }
  await browser.close();
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exitCode = failures ? 1 : 0;
})();
