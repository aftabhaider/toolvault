// ToolVault building-materials engine: bulk volume (cubic yards, topsoil),
// tile, flooring, drywall, brick/block and asphalt. Geometry is in metres
// internally; pages convert their inputs before calling these functions.

export const FT = 0.3048, IN = 0.0254;
export const M3_PER_YD3 = 0.764554857984, M2_PER_FT2 = 0.09290304;
export const KG_PER_LB = 0.45359237, KG_PER_SHORT_TON = 907.18474;

const pos = v => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const waste = w => 1 + Math.max(0, Number(w) || 0) / 100;

// Typical loose bulk densities (t/m³). Real values vary with moisture and
// grading, so pages show them as editable defaults.
export const BULK_DENSITY = { topsoil: 1.3, sand: 1.6, gravel: 1.6, mulch: 0.4, compost: 0.7, concrete: 2.4 };

// Volume for an area × depth, with waste, in m³, yd³ and ft³, plus weight.
export function bulkVolume({ areaM2, depthM, wastePercent = 0, densityTPerM3 = 0 }) {
  const m3 = pos(areaM2) * pos(depthM) * waste(wastePercent);
  const tonnes = m3 * pos(densityTPerM3);
  return { m3, yd3: m3 / M3_PER_YD3, ft3: m3 / (FT ** 3), tonnes, shortTons: tonnes * 1000 / KG_PER_SHORT_TON };
}

// Number of bags of `bagVolumeM3` needed for a volume (rounded up).
export function bagsFor(volumeM3, bagVolumeM3) {
  const b = pos(bagVolumeM3);
  return b ? Math.ceil(pos(volumeM3) / b - 1e-9) : 0;
}

// Tiles for an area. Tile and grout sizes in metres; each tile covers
// (length + grout) × (width + grout).
export function tiles({ areaM2, tileLengthM, tileWidthM, groutM = 0, wastePercent = 10, perBox = 0 }) {
  const cover = (pos(tileLengthM) + Math.max(0, Number(groutM) || 0)) * (pos(tileWidthM) + Math.max(0, Number(groutM) || 0));
  if (!cover) throw new Error("Enter the tile size.");
  const exact = pos(areaM2) / cover;
  const count = Math.ceil(exact * waste(wastePercent) - 1e-9);
  const box = Math.max(0, Math.floor(Number(perBox) || 0));
  return { perM2: 1 / cover, exact, count, boxes: box ? Math.ceil(count / box) : 0, leftover: box ? Math.ceil(count / box) * box - count : 0 };
}

// Flooring sold by coverage per box (m²).
export function flooring({ areaM2, wastePercent = 10, boxCoverageM2 = 0 }) {
  const needM2 = pos(areaM2) * waste(wastePercent);
  const cov = pos(boxCoverageM2);
  const boxes = cov ? Math.ceil(needM2 / cov - 1e-9) : 0;
  return { needM2, boxes, boughtM2: boxes * cov };
}

// Drywall/plasterboard sheets for a rectangular room.
export function drywall({ lengthM, widthM, heightM, openingsM2 = 0, ceiling = false, sheetWM, sheetHM, wastePercent = 10 }) {
  const walls = 2 * (pos(lengthM) + pos(widthM)) * pos(heightM);
  const ceil = ceiling ? pos(lengthM) * pos(widthM) : 0;
  const net = Math.max(0, walls + ceil - Math.min(walls, Math.max(0, Number(openingsM2) || 0)));
  const sheet = pos(sheetWM) * pos(sheetHM);
  if (!sheet) throw new Error("Choose a sheet size.");
  return { wallsM2: walls, ceilingM2: ceil, netM2: net, sheets: Math.ceil(net * waste(wastePercent) / sheet - 1e-9), sheetM2: sheet };
}

// Bricks or blocks for a wall face. Each unit is described by its laid
// module (face size + mortar joint), which is how masonry is planned and how
// the published per-area counts are derived: US modular brick is laid 3
// courses per 8 in (6.75 per ft²); 8 × 16 in concrete block 1.125 per ft²;
// UK/EU brick 225 × 75 mm with 10 mm joints (≈59 per m², often quoted as 60).
export const MASONRY = {
  "us-modular": { label: "US modular brick", moduleL: 8 * IN, moduleH: (8 / 3) * IN },
  "cmu-8x16": { label: "Concrete block 8×16 in", moduleL: 16 * IN, moduleH: 8 * IN },
  "uk-brick": { label: "UK/EU brick, 215 × 65 mm", moduleL: 0.225, moduleH: 0.075 },
  "uk-block": { label: "UK/EU block, 440 × 215 mm", moduleL: 0.450, moduleH: 0.225 },
};
export function masonry({ areaM2, openingsM2 = 0, unit, wastePercent = 5 }) {
  const u = MASONRY[unit];
  if (!u) throw new Error("Choose a brick or block size.");
  const net = Math.max(0, pos(areaM2) - Math.max(0, Number(openingsM2) || 0));
  const perM2 = 1 / (u.moduleL * u.moduleH);
  return { netM2: net, perM2, perFt2: perM2 * M2_PER_FT2, count: Math.ceil(net * perM2 * waste(wastePercent) - 1e-9) };
}

// Hot-mix asphalt by weight. Default compacted density 2.32 t/m³ (≈145 lb/ft³).
export function asphalt({ areaM2, thicknessM, densityTPerM3 = 2.32, wastePercent = 5 }) {
  const v = bulkVolume({ areaM2, depthM: thicknessM, wastePercent, densityTPerM3 });
  return { ...v };
}

// Wood picket fence along a run. Gates are removed from the fenced length and
// each gate adds one post (a gate sits between two posts). Corners and ends
// that fall between spacing marks each add one post.
export function fence({ lengthM, heightM = 0, postSpacingM, railsPerSection = 2, picketWidthM, picketGapM = 0, gates = 0, gateWidthM = 0, corners = 0, holeDiameterM = 0, holeDepthM = 0, postWidthM = 0 }) {
  const g = Math.max(0, Math.floor(Number(gates) || 0)), c = Math.max(0, Math.floor(Number(corners) || 0));
  const run = pos(lengthM) - g * pos(gateWidthM);
  if (run <= 0) throw new Error("The gates are wider than the fence.");
  const spacing = pos(postSpacingM);
  if (!spacing) throw new Error("Enter the post spacing.");
  const sections = Math.ceil(run / spacing - 1e-9) + c;
  const posts = sections + 1 + g;
  const rails = sections * Math.max(0, Math.floor(Number(railsPerSection) || 0));
  const pitch = pos(picketWidthM) + Math.max(0, Number(picketGapM) || 0);
  const pickets = pos(picketWidthM) ? Math.ceil(run / pitch - 1e-9) : 0;
  // Concrete per hole = hole cylinder minus the square post inside it.
  const r = pos(holeDiameterM) / 2;
  const perHoleM3 = Math.max(0, (Math.PI * r * r - pos(postWidthM) ** 2) * pos(holeDepthM));
  return { runM: run, sections, posts, rails, pickets, postLengthM: pos(heightM) + pos(holeDepthM), perHoleM3, concreteM3: perHoleM3 * posts };
}

// Deck framing and decking for a rectangular deck. Joists run from the house
// (ledger) out across the projection, spaced along the width; deck boards run
// parallel to the house.
export function deck({ widthM, projectionM, joistSpacingM, boardWidthM, boardGapM = 0, boardLengthM, wastePercent = 10 }) {
  const w = pos(widthM), p = pos(projectionM), s = pos(joistSpacingM), bw = pos(boardWidthM), bl = pos(boardLengthM);
  if (!w || !p) throw new Error("Enter the deck size.");
  if (!s) throw new Error("Choose a joist spacing.");
  if (!bw || !bl) throw new Error("Enter the board width and length.");
  const joists = Math.ceil(w / s - 1e-9) + 1;
  const rows = Math.ceil(p / (bw + Math.max(0, Number(boardGapM) || 0)) - 1e-9);
  const boardM = rows * w;
  return { areaM2: w * p, joists, joistLengthM: p, rimM: w, rows, boardM, boards: Math.ceil(boardM * waste(wastePercent) / bl - 1e-9), screws: rows * joists * 2, hangers: joists };
}

// Maximum deck joist spans (ft-in) for No. 2 lumber, 40 psf live + 10 psf
// dead load, wet service, no cantilever: AWC DCA 6 / IRC Table R507.6.
export const JOIST_SPANS = {
  "southern-pine": { label: "Southern pine", "2x6": [[9, 11], [9, 0], [7, 7]], "2x8": [[13, 1], [11, 10], [9, 8]], "2x10": [[16, 2], [14, 0], [11, 5]], "2x12": [[18, 0], [16, 6], [13, 6]] },
  "df-hf-spf": { label: "Douglas fir-larch, hem-fir, SPF", "2x6": [[9, 6], [8, 8], [7, 2]], "2x8": [[12, 6], [11, 1], [9, 1]], "2x10": [[15, 8], [13, 7], [11, 1]], "2x12": [[18, 0], [15, 9], [12, 10]] },
};
export const SPAN_SPACINGS_IN = [12, 16, 24];
// Smallest joist size whose tabulated span covers `spanM` at `spacingIn`.
export function joistSize(spanM, spacingIn, species = "southern-pine") {
  const t = JOIST_SPANS[species], i = SPAN_SPACINGS_IN.indexOf(Number(spacingIn));
  if (!t || i < 0) return null;
  for (const size of ["2x6", "2x8", "2x10", "2x12"]) {
    const [ft, inch] = t[size][i];
    const maxM = (ft * 12 + inch) * IN;
    if (pos(spanM) <= maxM + 1e-9) return { size, maxM, label: `${ft}′-${inch}″` };
  }
  return null;
}
