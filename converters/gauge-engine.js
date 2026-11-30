// ToolVault gauge engine: wire gauges (AWG, SWG) and sheet metal gauges.

// ---------------------------------------------------------------- AWG
// American Wire Gauge (Brown & Sharpe) is defined by formula:
//   d(in) = 0.005 × 92^((36 − n) / 39), with 0 = 1/0, −1 = 2/0, −2 = 3/0, −3 = 4/0.
export const AWG_LABELS = [[-3, "4/0 (0000)"], [-2, "3/0 (000)"], [-1, "2/0 (00)"], [0, "1/0 (0)"],
  ...Array.from({ length: 40 }, (_, i) => [i + 1, String(i + 1)])];

export function awgDiameterIn(n) { return 0.005 * Math.pow(92, (36 - Number(n)) / 39); }
export function awgDiameterMm(n) { return awgDiameterIn(n) * 25.4; }
export function awgAreaMm2(n) { const d = awgDiameterMm(n); return Math.PI / 4 * d * d; }
export function awgCircularMils(n) { const d = awgDiameterIn(n) * 1000; return d * d; }

// Nearest AWG for a conductor area in mm² (by area, which is what current
// capacity and voltage drop depend on). Returns the gauge whose area is
// closest on a log scale, plus the next larger gauge (never smaller wire).
export function awgForArea(mm2) {
  const a = Number(mm2);
  if (!(a > 0)) return null;
  let best = null, larger = null;
  for (const [n] of AWG_LABELS) {
    const area = awgAreaMm2(n);
    const err = Math.abs(Math.log(area / a));
    if (!best || err < best.err) best = { n, area, err };
    if (area >= a && (!larger || area < larger.area)) larger = { n, area };
  }
  return { nearest: best.n, nearestArea: best.area, atLeast: larger ? larger.n : null, atLeastArea: larger ? larger.area : null };
}

// ---------------------------------------------------------------- SWG
// British Standard Wire Gauge (Imperial Standard Wire Gauge, BS 3737), inches.
export const SWG_IN = {
  "7/0": 0.500, "6/0": 0.464, "5/0": 0.432, "4/0": 0.400, "3/0": 0.372, "2/0": 0.348, "0": 0.324,
  1: 0.300, 2: 0.276, 3: 0.252, 4: 0.232, 5: 0.212, 6: 0.192, 7: 0.176, 8: 0.160, 9: 0.144, 10: 0.128,
  11: 0.116, 12: 0.104, 13: 0.092, 14: 0.080, 15: 0.072, 16: 0.064, 17: 0.056, 18: 0.048, 19: 0.040, 20: 0.036,
  21: 0.032, 22: 0.028, 23: 0.024, 24: 0.022, 25: 0.020, 26: 0.018, 27: 0.0164, 28: 0.0148, 29: 0.0136, 30: 0.0124,
  31: 0.0116, 32: 0.0108, 33: 0.0100, 34: 0.0092, 35: 0.0084, 36: 0.0076, 37: 0.0068, 38: 0.0060, 39: 0.0052, 40: 0.0048,
};
export function swgDiameterMm(g) { const d = SWG_IN[g]; return d === undefined ? NaN : d * 25.4; }
export function swgAreaMm2(g) { const d = swgDiameterMm(g); return Math.PI / 4 * d * d; }

// ---------------------------------------------------------------- sheet metal
// Nominal thickness in inches by gauge, from the standard published tables:
// steel = Manufacturers' Standard Gauge; galvanized = galvanized steel gauge;
// stainless = stainless steel gauge; aluminum = Brown & Sharpe (same as AWG).
export const SHEET_IN = {
  steel: { 3: 0.2391, 4: 0.2242, 5: 0.2092, 6: 0.1943, 7: 0.1793, 8: 0.1644, 9: 0.1495, 10: 0.1345, 11: 0.1196, 12: 0.1046, 13: 0.0897, 14: 0.0747, 15: 0.0673, 16: 0.0598, 17: 0.0538, 18: 0.0478, 19: 0.0418, 20: 0.0359, 21: 0.0329, 22: 0.0299, 23: 0.0269, 24: 0.0239, 25: 0.0209, 26: 0.0179, 27: 0.0164, 28: 0.0149, 29: 0.0135, 30: 0.0120 },
  galvanized: { 8: 0.1681, 9: 0.1532, 10: 0.1382, 11: 0.1233, 12: 0.1084, 13: 0.0934, 14: 0.0785, 15: 0.0710, 16: 0.0635, 17: 0.0575, 18: 0.0516, 19: 0.0456, 20: 0.0396, 21: 0.0366, 22: 0.0336, 23: 0.0306, 24: 0.0276, 25: 0.0247, 26: 0.0217, 27: 0.0202, 28: 0.0187, 29: 0.0172, 30: 0.0157 },
  stainless: { 7: 0.1875, 8: 0.1719, 9: 0.1563, 10: 0.1406, 11: 0.1250, 12: 0.1094, 13: 0.0940, 14: 0.0781, 15: 0.0700, 16: 0.0625, 17: 0.0560, 18: 0.0500, 19: 0.0440, 20: 0.0375, 21: 0.0344, 22: 0.0313, 23: 0.0281, 24: 0.0250, 25: 0.0219, 26: 0.0188, 27: 0.0172, 28: 0.0156, 29: 0.0141, 30: 0.0125 },
};
export const SHEET_MATERIALS = { steel: "Steel (standard)", galvanized: "Galvanized steel", stainless: "Stainless steel", aluminum: "Aluminum" };

export function sheetThicknessIn(material, gauge) {
  const g = Number(gauge);
  if (material === "aluminum") return g >= 3 && g <= 30 && Number.isInteger(g) ? Math.round(awgDiameterIn(g) * 1e4) / 1e4 : NaN;
  return SHEET_IN[material]?.[g] ?? NaN;
}
export function sheetGauges(material) {
  if (material === "aluminum") return Array.from({ length: 28 }, (_, i) => i + 3);
  return Object.keys(SHEET_IN[material] || {}).map(Number).sort((a, b) => a - b);
}
// Gauge whose nominal thickness is closest to `mm` for a material.
export function sheetGaugeFor(material, mm) {
  const t = Number(mm) / 25.4;
  if (!(t > 0)) return null;
  let best = null;
  for (const g of sheetGauges(material)) {
    const d = Math.abs(sheetThicknessIn(material, g) - t);
    if (!best || d < best.d) best = { gauge: g, d };
  }
  return best.gauge;
}
