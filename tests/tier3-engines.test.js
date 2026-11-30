import { test } from "node:test";
import assert from "node:assert/strict";
import { approx } from "./helpers.js";
import { FT, IN, M2_PER_FT2, bulkVolume, bagsFor, tiles, flooring, drywall, masonry, asphalt } from "../construction/materials-engine.js";
import { ohmsLaw, wattsFromAmps, ampsFromWatts, apparentPowerVA, energyCost, cableSizeForDrop } from "../engineering/electrical-engine.js";

const ft2 = x => x * M2_PER_FT2;

test("bulk volume: 10 × 10 ft at 3 in = 25 ft³ = 0.926 yd³", () => {
  const v = bulkVolume({ areaM2: ft2(100), depthM: 3 * IN });
  approx(v.ft3, 25, 1e-9);
  approx(v.yd3, 25 / 27, 1e-9);
  const w = bulkVolume({ areaM2: 10, depthM: 0.1, wastePercent: 10, densityTPerM3: 1.3 });
  approx(w.m3, 1.1);
  approx(w.tonnes, 1.43);
  approx(w.shortTons, 1.43 * 1000 / 907.18474);
  assert.equal(bagsFor(1.1, 0.05), 22);
  assert.equal(bagsFor(1, 0), 0);
});

test("tiles", () => {
  // 12 × 12 in tile, no grout: 1 per ft²; 100 ft² + 10% = 110 tiles.
  const t = tiles({ areaM2: ft2(100), tileLengthM: FT, tileWidthM: FT, wastePercent: 10, perBox: 15 });
  assert.equal(t.count, 110);
  assert.equal(t.boxes, 8);
  assert.equal(t.leftover, 10);
  // 300 × 300 mm with 3 mm grout: 1 / 0.303² = 10.89 per m².
  approx(tiles({ areaM2: 1, tileLengthM: 0.3, tileWidthM: 0.3, groutM: 0.003 }).perM2, 1 / 0.303 ** 2);
  assert.throws(() => tiles({ areaM2: 1, tileLengthM: 0, tileWidthM: 0.3 }), /tile size/);
});

test("flooring boxes", () => {
  const f = flooring({ areaM2: ft2(200), wastePercent: 10, boxCoverageM2: ft2(20) });
  approx(f.needM2, ft2(220));
  assert.equal(f.boxes, 11);
});

test("drywall: 12 × 10 × 8 ft room with ceiling, 4 × 8 sheets", () => {
  const d = drywall({ lengthM: 12 * FT, widthM: 10 * FT, heightM: 8 * FT, openingsM2: ft2(40), ceiling: true, sheetWM: 4 * FT, sheetHM: 8 * FT, wastePercent: 10 });
  approx(d.wallsM2, ft2(352));
  approx(d.netM2, ft2(352 + 120 - 40));
  assert.equal(d.sheets, Math.ceil(432 * 1.1 / 32 - 1e-9)); // 15
});

test("masonry matches published per-area counts", () => {
  approx(masonry({ areaM2: 1, unit: "us-modular", wastePercent: 0 }).perFt2, 6.75, 1e-9);
  approx(masonry({ areaM2: 1, unit: "cmu-8x16", wastePercent: 0 }).perFt2, 1.125, 1e-9);
  approx(masonry({ areaM2: 1, unit: "uk-brick", wastePercent: 0 }).perM2, 1 / (0.225 * 0.075), 1e-9); // 59.26
  approx(masonry({ areaM2: 1, unit: "uk-block", wastePercent: 0 }).perM2, 1 / (0.45 * 0.225), 1e-9);  // 9.88
  const m = masonry({ areaM2: ft2(200), openingsM2: ft2(20), unit: "us-modular", wastePercent: 5 });
  assert.equal(m.count, Math.ceil(180 * 6.75 * 1.05 - 1e-9));
  assert.throws(() => masonry({ areaM2: 1, unit: "adobe" }), /Choose/);
});

test("asphalt: 1000 ft² at 2 in ≈ 6.04 short tons at 145 lb/ft³", () => {
  const a = asphalt({ areaM2: ft2(1000), thicknessM: 2 * IN, densityTPerM3: 145 * 0.45359237 / FT ** 3 / 1000, wastePercent: 0 });
  approx(a.ft3, 1000 / 6, 1e-9);
  approx(a.shortTons, 1000 / 6 * 145 / 2000, 1e-9);
});

test("Ohm's law in every combination", () => {
  const ref = { V: 12, I: 2, R: 6, P: 24 };
  for (const [a, b] of [["V", "I"], ["V", "R"], ["V", "P"], ["I", "R"], ["I", "P"], ["R", "P"]]) {
    const r = ohmsLaw({ [a]: ref[a], [b]: ref[b] });
    for (const k of ["V", "I", "R", "P"]) approx(r[k], ref[k], 1e-12, `${a}+${b} → ${k}`);
  }
  assert.throws(() => ohmsLaw({ V: 12 }), /exactly two/);
  assert.throws(() => ohmsLaw({ V: 12, I: 2, R: 6 }), /exactly two/);
  assert.throws(() => ohmsLaw({ V: 12, I: 0 }), /cannot be combined/);
});

test("watts, amps and volts", () => {
  approx(wattsFromAmps({ amps: 10, volts: 120 }), 1200);
  approx(wattsFromAmps({ amps: 10, volts: 230, system: "single", pf: 0.8 }), 1840);
  approx(wattsFromAmps({ amps: 10, volts: 400, system: "three", pf: 0.9 }), Math.sqrt(3) * 4000 * 0.9);
  approx(ampsFromWatts({ watts: 1500, volts: 120, system: "single", pf: 1 }), 12.5);
  approx(ampsFromWatts({ watts: wattsFromAmps({ amps: 7.3, volts: 480, system: "three", pf: 0.85 }), volts: 480, system: "three", pf: 0.85 }), 7.3);
  approx(apparentPowerVA({ amps: 10, volts: 400, system: "three" }), Math.sqrt(3) * 4000);
  assert.ok(Number.isNaN(ampsFromWatts({ watts: 100, volts: 0 })));
});

test("energy cost", () => {
  const e = energyCost({ watts: 1500, hoursPerDay: 4, pricePerKWh: 0.17, daysPerMonth: 30 });
  approx(e.kWhDay, 6);
  approx(e.costMonth, 6 * 30 * 0.17);
  approx(e.costYear, 6 * 365 * 0.17);
  approx(energyCost({ watts: 10, hoursPerDay: 5, quantity: 6 }).kWhDay, 0.3);
});

test("cable size by voltage drop", () => {
  // 230 V single-phase, 32 A, 40 m copper, 3%: min = 2·32·40·1.724e-8/(6.9) m² = 6.397 mm² → 10 mm².
  const r = cableSizeForDrop({ sourceV: 230, targetPercent: 3, currentA: 32, lengthM: 40, material: "copper", system: "single" });
  approx(r.minMm2, 2 * 32 * 40 * 1.724e-8 / (6.9e-6), 1e-9);
  assert.equal(r.metricMm2, 10);
  // Smallest AWG at least 6.396 mm² is AWG 9 (6.634 mm²); AWG 10 (5.261) is too small.
  assert.deepEqual([r.awg.gauge, r.awg.areaMm2 >= r.minMm2], [9, true]);
  // 120 V, 20 A, 15 m one way, 3%: 2.873 mm² → AWG 12 (3.309 mm²), metric 4 mm².
  const s = cableSizeForDrop({ sourceV: 120, targetPercent: 3, currentA: 20, lengthM: 15, system: "single" });
  assert.deepEqual([s.awg.gauge, s.metricMm2], [12, 4]);
});
