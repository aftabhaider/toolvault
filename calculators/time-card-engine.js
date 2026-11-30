// ToolVault time card engine: hours worked from start/end times and breaks,
// weekly overtime and pay. Times are "HH:MM" (24-hour, as <input type=time> gives).

export function parseTime(value) {
  const m = String(value ?? "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}

// Minutes worked in one shift. An end time earlier than the start means the
// shift ran past midnight. Breaks (minutes) are unpaid and subtracted.
export function shiftMinutes(start, end, breakMinutes = 0) {
  const s = parseTime(start), e = parseTime(end);
  if (s === null || e === null) return null;
  let span = e - s;
  if (span < 0) span += 24 * 60;
  const brk = Math.max(0, Number(breakMinutes) || 0);
  if (brk > span) throw new Error("A break cannot be longer than the shift.");
  return span - brk;
}

export const minutesToHours = m => m / 60;
export function formatHM(minutes) {
  const m = Math.round(minutes), h = Math.floor(m / 60), r = m - h * 60;
  return `${h}:${String(r).padStart(2, "0")}`;
}

// Weekly totals. `rows` = [{start, end, breakMinutes}] (blank rows ignored).
// Overtime: hours over `overtimeAfter` per week (US FLSA default 40) at
// `overtimeRate` × pay (default 1.5).
export function weekTotals(rows, { hourlyRate = 0, overtimeAfter = 40, overtimeRate = 1.5 } = {}) {
  let minutes = 0;
  const perDay = rows.map(r => {
    if (!r || (!r.start && !r.end)) return null;
    const m = shiftMinutes(r.start, r.end, r.breakMinutes);
    if (m !== null) minutes += m;
    return m;
  });
  const hours = minutes / 60;
  const limit = Math.max(0, Number(overtimeAfter) || 0);
  const regularHours = limit > 0 ? Math.min(hours, limit) : hours;
  const overtimeHours = limit > 0 ? Math.max(0, hours - limit) : 0;
  const rate = Math.max(0, Number(hourlyRate) || 0);
  const regularPay = regularHours * rate, overtimePay = overtimeHours * rate * (Number(overtimeRate) || 1);
  return { perDay, minutes, hours, regularHours, overtimeHours, regularPay, overtimePay, totalPay: regularPay + overtimePay };
}
