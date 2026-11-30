// ToolVault grade engine: GPA (US 4.0 scale) and final exam grade needed.

// Standard US unweighted 4.0 scale (most colleges and high schools).
export const GRADE_POINTS = {
  "A+": 4.0, A: 4.0, "A-": 3.7, "B+": 3.3, B: 3.0, "B-": 2.7,
  "C+": 2.3, C: 2.0, "C-": 1.7, "D+": 1.3, D: 1.0, "D-": 0.7, F: 0.0,
};
// Weighted (high school) bonus points by course level.
export const LEVEL_BONUS = { regular: 0, honors: 0.5, ap: 1.0 };

// courses: [{grade: "B+", credits: 3, level: "regular"}]. Courses without a
// grade or with zero credits are skipped. F still counts (0 points).
export function gpa(courses, { weighted = false } = {}) {
  let points = 0, credits = 0, weightedPoints = 0;
  for (const c of courses) {
    const g = GRADE_POINTS[String(c.grade ?? "").trim().toUpperCase()];
    const cr = Number(c.credits);
    if (g === undefined || !(cr > 0)) continue;
    const bonus = weighted && g > 0 ? (LEVEL_BONUS[c.level] ?? 0) : 0;
    points += g * cr; weightedPoints += (g + bonus) * cr; credits += cr;
  }
  if (!credits) return { gpa: NaN, credits: 0, qualityPoints: 0 };
  return { gpa: (weighted ? weightedPoints : points) / credits, credits, qualityPoints: weighted ? weightedPoints : points };
}

// Combines a previous cumulative GPA with this term's result.
export function cumulativeGpa(previousGpa, previousCredits, termGpa, termCredits) {
  const pc = Number(previousCredits) || 0, tc = Number(termCredits) || 0;
  if (pc + tc === 0) return NaN;
  return ((Number(previousGpa) || 0) * pc + (Number(termGpa) || 0) * tc) / (pc + tc);
}

// Final exam score needed: current grade (%) counts for (100 − w)% of the
// course and the final for w%. Returns the % needed on the final to finish
// with `target`%.
export function finalNeeded(current, target, finalWeight) {
  const c = Number(current), t = Number(target), w = Number(finalWeight) / 100;
  if (!(w > 0 && w <= 1)) throw new Error("The final exam weight must be between 0 and 100%.");
  return (t - c * (1 - w)) / w;
}

// Overall course grade (%) after scoring `finalScore` on the final.
export function gradeWithFinal(current, finalScore, finalWeight) {
  const w = Number(finalWeight) / 100;
  return Number(current) * (1 - w) + Number(finalScore) * w;
}

// Usual US letter for a percentage (90/80/70/60 with +/− at 7 and 3).
export function letterFor(percent) {
  const p = Number(percent);
  if (!Number.isFinite(p)) return "";
  const base = p >= 90 ? "A" : p >= 80 ? "B" : p >= 70 ? "C" : p >= 60 ? "D" : "F";
  if (base === "F") return "F";
  const unit = p - Math.floor(p / 10) * 10;
  if (base === "A" && p >= 97) return "A+";
  return unit >= 7 ? `${base}+` : unit < 3 ? `${base}-` : base;
}
