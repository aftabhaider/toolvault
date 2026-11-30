// ToolVault date engine: ages, days between dates, adding days/months/years.
// Dates are calendar dates ("YYYY-MM-DD") handled in UTC, so daylight-saving
// changes and the visitor's time zone can never shift a result by a day.

const DAY = 86400000;

export function parseDate(value) {
  if (value instanceof Date) return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  const m = String(value ?? "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  // Reject impossible dates such as 2026-02-30 instead of rolling them over.
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
}

export const toISO = d => d.toISOString().slice(0, 10);
export const isLeapYear = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y, m0) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();

// Whole days from a to b (negative if b is earlier).
export function daysBetween(a, b) {
  return Math.round((b - a) / DAY);
}

// Adds years, months and days. Month/year steps keep the day of month and
// clamp to the month's last day (31 Jan + 1 month = 28/29 Feb).
export function addToDate(date, { years = 0, months = 0, days = 0 } = {}) {
  const totalMonths = date.getUTCFullYear() * 12 + date.getUTCMonth() + Number(years) * 12 + Number(months);
  const y = Math.floor(totalMonths / 12), m0 = totalMonths - y * 12;
  const d = Math.min(date.getUTCDate(), daysInMonth(y, m0));
  return new Date(Date.UTC(y, m0, d) + Number(days) * DAY);
}

// Monday–Friday days in [a, b) or [a, b] when includeEnd is set.
export function weekdaysBetween(a, b, includeEnd = false) {
  let start = a, end = b, sign = 1;
  if (end < start) { [start, end] = [end, start]; sign = -1; }
  const total = daysBetween(start, end) + (includeEnd ? 1 : 0);
  const fullWeeks = Math.floor(total / 7);
  let count = fullWeeks * 5;
  for (let i = fullWeeks * 7; i < total; i++) {
    const dow = new Date(start.getTime() + i * DAY).getUTCDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return sign * count;
}

// The anniversary of `birth` in `year`. People born on 29 February celebrate
// on 28 February in common years (the convention most calculators use).
function anniversary(birth, year) {
  const m0 = birth.getUTCMonth(), d = Math.min(birth.getUTCDate(), daysInMonth(year, m0));
  return new Date(Date.UTC(year, m0, d));
}

// Exact age on a date, in completed years, months and days, plus totals and
// the next birthday.
export function age(birth, on) {
  if (on < birth) throw new Error("The date of birth must be on or before the 'age on' date.");
  let years = on.getUTCFullYear() - birth.getUTCFullYear();
  if (anniversary(birth, on.getUTCFullYear()) > on) years--;
  const lastBirthday = anniversary(birth, birth.getUTCFullYear() + years);
  // Months after the last birthday: step month by month from it.
  let months = 0, cursor = lastBirthday;
  for (;;) {
    const next = addToDate(lastBirthday, { months: months + 1 });
    if (next > on) break;
    months++; cursor = next;
  }
  const days = daysBetween(cursor, on);
  let nextBirthday = anniversary(birth, on.getUTCFullYear());
  if (nextBirthday <= on) nextBirthday = anniversary(birth, on.getUTCFullYear() + 1);
  const totalDays = daysBetween(birth, on);
  return {
    years, months, days,
    totalMonths: years * 12 + months,
    totalWeeks: Math.floor(totalDays / 7), weekRemainder: totalDays % 7,
    totalDays,
    nextBirthday, daysToNextBirthday: daysBetween(on, nextBirthday), nextAge: years + 1,
    weekday: birth.getUTCDay(),
  };
}

// Calendar breakdown of the span from a to b (a ≤ b): years, months, days.
export function spanYMD(a, b) {
  let start = a, end = b;
  if (end < start) [start, end] = [end, start];
  let years = end.getUTCFullYear() - start.getUTCFullYear();
  if (addToDate(start, { years }) > end) years--;
  const afterYears = addToDate(start, { years });
  let months = 0;
  while (addToDate(afterYears, { months: months + 1 }) <= end) months++;
  const days = daysBetween(addToDate(afterYears, { months }), end);
  return { years, months, days };
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
