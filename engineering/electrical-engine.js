// ToolVault electrical engine: Ohm's law, watts/amps/volts for DC and AC,
// energy cost, and cable size by voltage drop.
import { RHO_OHM_M, PHASE_FACTOR, METRIC_SIZES_MM2, minimumAreaForDrop } from "./voltage-drop-engine.js";
import { AWG_LABELS, awgAreaMm2 } from "../converters/gauge-engine.js";

const has = v => v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));

// Ohm's law: give any two of V (volts), I (amps), R (ohms), P (watts).
export function ohmsLaw({ V, I, R, P }) {
  const k = { V: has(V), I: has(I), R: has(R), P: has(P) };
  const n = Object.values(k).filter(Boolean).length;
  if (n !== 2) throw new Error("Enter exactly two of voltage, current, resistance and power.");
  let v = Number(V), i = Number(I), r = Number(R), p = Number(P);
  if (k.V && k.I) { r = v / i; p = v * i; }
  else if (k.V && k.R) { i = v / r; p = v * v / r; }
  else if (k.V && k.P) { i = p / v; r = v * v / p; }
  else if (k.I && k.R) { v = i * r; p = i * i * r; }
  else if (k.I && k.P) { v = p / i; r = p / (i * i); }
  else { v = Math.sqrt(p * r); i = Math.sqrt(p / r); }
  const out = { V: v, I: i, R: r, P: p };
  if (Object.values(out).some(x => !Number.isFinite(x))) throw new Error("Those values cannot be combined (division by zero).");
  return out;
}

// Real power from current for DC, single-phase AC and balanced three-phase
// AC (line-to-line voltage). pf = power factor (1 for resistive loads).
const phaseK = system => (system === "three" ? Math.sqrt(3) : 1);
export function wattsFromAmps({ amps, volts, system = "dc", pf = 1 }) {
  const f = system === "dc" ? 1 : Number(pf);
  return Number(amps) * Number(volts) * phaseK(system) * f;
}
export function ampsFromWatts({ watts, volts, system = "dc", pf = 1 }) {
  const f = system === "dc" ? 1 : Number(pf);
  const d = Number(volts) * phaseK(system) * f;
  return d ? Number(watts) / d : NaN;
}
export function apparentPowerVA({ amps, volts, system = "single" }) {
  return Number(amps) * Number(volts) * phaseK(system);
}

// Energy and cost for a device.
export function energyCost({ watts, hoursPerDay, daysPerMonth = 30, pricePerKWh = 0, quantity = 1 }) {
  const kWhDay = Number(watts) * Number(hoursPerDay) * (Number(quantity) || 1) / 1000;
  const price = Number(pricePerKWh) || 0;
  const kWhMonth = kWhDay * Number(daysPerMonth), kWhYear = kWhDay * 365;
  return { kWhDay, kWhMonth, kWhYear, costDay: kWhDay * price, costMonth: kWhMonth * price, costYear: kWhYear * price };
}

// Smallest standard conductor that keeps voltage drop within the target.
// Returns the exact minimum area plus the next metric size and AWG at least
// that large. Current-carrying capacity (ampacity) must still be checked
// against the local electrical code.
export function cableSizeForDrop({ sourceV, targetPercent, currentA, lengthM, material = "copper", system = "single" }) {
  if (!PHASE_FACTOR[system]) throw new Error("Choose DC, single-phase or three-phase.");
  if (!RHO_OHM_M[material]) throw new Error("Choose copper or aluminum.");
  const minMm2 = minimumAreaForDrop({ sourceV, targetPercent, currentA, lengthM, material, system });
  const metric = METRIC_SIZES_MM2.find(a => a >= minMm2 - 1e-9) ?? null;
  const awg = [...AWG_LABELS].reverse().find(([g]) => awgAreaMm2(g) >= minMm2 - 1e-9) ?? null;
  return { minMm2, metricMm2: metric, awg: awg ? { gauge: awg[0], label: awg[1], areaMm2: awgAreaMm2(awg[0]) } : null };
}
