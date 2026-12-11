// Hours calculator: time between two clock times, and adding or subtracting
// a duration from a clock time. Times are "HH:MM" (24-hour).
import { parseTime, shiftMinutes, formatHM } from "./time-card-engine.js";
export { parseTime, formatHM };

// Duration between two times (overnight if end < start), minus a break.
export function hoursBetween(start, end, breakMinutes = 0) {
  const m = shiftMinutes(start, end, breakMinutes);
  if (m === null) return null;
  return { minutes: m, hours: m / 60, hm: formatHM(m) };
}

// Clock time after adding (sign = +1) or subtracting (−1) hours and minutes.
// dayOffset counts how many midnights were crossed (negative = earlier day).
export function addToClock(time, hours = 0, minutes = 0, sign = 1) {
  const t = parseTime(time);
  if (t === null) return null;
  const delta = (Number(hours) || 0) * 60 + (Number(minutes) || 0);
  const total = t + Math.sign(sign || 1) * Math.round(delta);
  const dayOffset = Math.floor(total / 1440), m = total - dayOffset * 1440;
  const h = Math.floor(m / 60), mm = m % 60;
  const h12 = h % 12 || 12;
  return { time24: `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, time12: `${h12}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`, dayOffset };
}

// Decimal hours ↔ hours and minutes (e.g. 7.75 h = 7:45).
export const decimalToHM = h => formatHM(Number(h) * 60);
