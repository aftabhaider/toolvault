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
