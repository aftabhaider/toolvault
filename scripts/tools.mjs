// Generates the Tier 2 tool pages (everyday calculators and gauge converters)
// from the definitions below. Maths lives in the *-engine.js modules; chart
// values on the gauge pages are computed with the same engine the page runs.
//
//   node scripts/tools.mjs          (part of npm run seo)
//   node scripts/tools.mjs --check
//
// Only the <!-- tv:tool-head --> and <!-- tv:tool --> regions are written.

import { readFile, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { GRADE_POINTS } from "../calculators/grade-engine.js";
import { percentOf, whatPercent, percentChange, applyPercent, percentDifference } from "../calculators/percentage-engine.js";
import { finalNeeded } from "../calculators/grade-engine.js";
import { MASONRY, JOIST_SPANS, SPAN_SPACINGS_IN } from "../construction/materials-engine.js";
import { AWG_LABELS, awgDiameterMm, awgDiameterIn, awgAreaMm2, awgCircularMils, SWG_IN, swgDiameterMm, swgAreaMm2, sheetThicknessIn, SHEET_MATERIALS } from "../converters/gauge-engine.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://toolvault.aftabjordan1.workers.dev";
const ROBOTS = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fx = (v, d) => Number.isFinite(v) ? Number(v.toFixed(d)).toLocaleString("en-US", { maximumFractionDigits: d }) : "—";
const HUBS = { calculators: "Calculators", converters: "Converters", construction: "Construction", engineering: "Engineering" };

const inp = (name, value = "", attrs = "") => `<input class="tv-in" name="${name}" type="number" inputmode="decimal" step="any" value="${value}"${attrs}>`;
const out = key => `<output class="tv-out" data-out="${key}">—</output>`;
const stat = (label, key, big = false) => `<div class="tv-stat${big ? " tv-stat-big" : ""}"><span>${esc(label)}</span>${out(key)}</div>`;
const table = (head, rows) => `<div class="tv-table-wrap"><table class="tv-table"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

const GRADE_OPTIONS = Object.keys(GRADE_POINTS).map(g => `<option>${g}</option>`).join("");
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// ------------------------------------------------------------------ Tier 3
const units = () => `<div class="tv-field"><span>Units</span><div class="tv-seg" role="radiogroup"><label><input type="radio" name="units" value="imp" checked><span>Imperial (ft, in)</span></label><label><input type="radio" name="units" value="met"><span>Metric (m, cm)</span></label></div></div>`;
const dim = (name, label, value, kind) => `<label class="tv-field"><span>${esc(label)} (<span data-u="${kind}">${kind === "long" ? "ft" : kind === "short" ? "in" : "ft²"}</span>)</span>${inp(name, value, ` min="0" data-kind="${kind}"`)}</label>`;
const pct = (name, label, value) => `<label class="tv-field"><span>${esc(label)} (%)</span>${inp(name, value, ' min="0" max="100"')}</label>`;
const err = `<p class="tv-error" data-out="error"></p>`;
const BULK_OPTIONS = [["topsoil", "Topsoil (1.3 t/m³)"], ["sand", "Sand (1.6 t/m³)"], ["gravel", "Gravel (1.6 t/m³)"], ["mulch", "Mulch (0.4 t/m³)"], ["compost", "Compost (0.7 t/m³)"], ["none", "Volume only"]];
const bulkWidget = material => () => `<div class="tv-calc" data-mat="bulk">${units()}
<div class="tv-fields">${dim("l", "Length", 20, "long")}${dim("w", "Width", 10, "long")}${dim("d", "Depth", material === "topsoil" ? 4 : 3, "short")}${pct("waste", "Extra allowance", 10)}</div>
<div class="tv-fields"><label class="tv-field"><span>Material</span><select class="tv-in" name="material">${BULK_OPTIONS.map(([k, l]) => `<option value="${k}"${k === material ? " selected" : ""}>${l}</option>`).join("")}</select></label>
<label class="tv-field"><span>Density (t/m³)</span>${inp("density", material === "none" ? "" : material === "topsoil" ? 1.3 : 1.6, ' min="0"')}</label>
<label class="tv-field"><span>Bag size</span><select class="tv-in" name="bag"><option value="0.75">0.75 ft³</option><option value="1">1 ft³</option><option value="1.5">1.5 ft³</option><option value="2" selected>2 ft³</option><option value="25L">25 L</option><option value="40L">40 L</option><option value="50L">50 L</option></select></label></div>${err}
<div class="tv-stats">${stat("Cubic yards", "yd3", true)}${stat("Cubic feet", "ft3")}${stat("Cubic metres", "m3")}${stat("Weight", "weight")}${stat("Bags", "bags")}</div></div>`;

const TIER3 = [
  {
    slug: "cubic-yard-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Cubic Yard Calculator – Yards of Soil, Gravel, Mulch & Sand",
    h1: "Cubic Yard Calculator",
    description: "Calculate cubic yards from length, width and depth in feet and inches or metres. Get cubic feet, cubic metres, weight in tons and bag counts for soil, sand, gravel and mulch.",
    intro: "Work out how many cubic yards of material you need for an area, from its length, width and depth. Results also show cubic feet, cubic metres, weight and the number of bags.",
    widget: bulkWidget("gravel"),
    formula: ["Cubic yards = length (ft) × width (ft) × depth (ft) ÷ 27", "Depth in inches ÷ 12 = depth in feet; 1 yd³ = 27 ft³ = 0.7646 m³"],
    example: () => "A 20 × 10 ft area filled 3 in deep is 20 × 10 × 0.25 = 50 ft³, which is 50 ÷ 27 = 1.85 yd³. With a 10% allowance, order about 2.04 yd³.",
    about: [["Weight and density", "Weight depends on the material and how wet it is. The densities used (topsoil 1.3, sand and gravel 1.6, compost 0.7, mulch 0.4 t/m³) are typical loose values; change them to your supplier’s figure if you have it."],
            ["Ordering", "Suppliers usually sell bulk material by the cubic yard (US) or cubic metre/tonne (UK and Europe), often in half-yard steps. Round up, and add an allowance for settling and uneven ground."]],
    faq: [["How do I calculate cubic yards?", "Multiply length × width × depth in feet, then divide by 27. Convert inches to feet by dividing by 12."],
          ["How many cubic feet are in a cubic yard?", "27 (3 ft × 3 ft × 3 ft)."],
          ["How many bags make a cubic yard?", "13.5 bags of 2 ft³, 27 bags of 1 ft³, or 36 bags of 0.75 ft³."],
          ["How much does a cubic yard of gravel weigh?", "About 1.2–1.4 US tons (2,400–2,800 lb), depending on the stone and moisture."]],
    related: ["/construction/topsoil-calculator", "/construction/gravel-calculator", "/construction/mulch-calculator", "/construction/concrete-calculator"],
  },
  {
    slug: "topsoil-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Topsoil Calculator – How Much Topsoil Do I Need?",
    h1: "Topsoil Calculator",
    description: "Find how much topsoil you need for lawns, raised beds and gardens: cubic yards, cubic metres, tons and bags from area and depth in imperial or metric units.",
    intro: "Calculate the topsoil for a new lawn, garden bed or raised bed. Enter the area and depth to get cubic yards, tonnes and bags.",
    widget: bulkWidget("topsoil"),
    formula: ["Volume = length × width × depth", "Cubic yards = cubic feet ÷ 27; weight = volume × density (topsoil ≈ 1.3 t/m³, about 1.1 US tons per yd³)"],
    example: () => "Raising a 20 × 10 ft bed by 4 in needs 20 × 10 × (4 ÷ 12) = 66.7 ft³ = 2.47 yd³ of topsoil. With 10% extra for settling, order about 2.7 yd³.",
    about: [["Recommended depths", "New lawns: 4–6 in (10–15 cm). Vegetable beds and borders: 8–12 in (20–30 cm). Top-dressing an existing lawn: ¼–½ in (0.5–1 cm)."],
            ["Settling", "Loose topsoil settles by 10–20% after watering and compaction, which is why the default extra allowance is 10%."]],
    faq: [["How much topsoil do I need for a lawn?", "4–6 in for a new lawn. For 1,000 ft² at 4 in, that is 1,000 × 4 ÷ 12 ÷ 27 = 12.3 yd³."],
          ["How much does a cubic yard of topsoil weigh?", "Roughly 1,900–2,200 lb (0.95–1.1 US tons) when moist; wet soil can be heavier."],
          ["How many bags of topsoil make a yard?", "About 13.5 bags of 2 ft³ or 27 bags of 1 ft³."],
          ["Is topsoil sold by weight or volume?", "Usually by volume (cubic yard or cubic metre) in bulk, and by volume (ft³ or litres) in bags. Some UK suppliers sell by the tonne bag."]],
    related: ["/construction/cubic-yard-calculator", "/construction/mulch-calculator", "/construction/gravel-calculator", "/calculators/square-footage-calculator"],
  },
  {
    slug: "tile-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Tile Calculator – How Many Tiles and Boxes Do I Need?",
    h1: "Tile Calculator",
    description: "Calculate how many floor or wall tiles you need from the area, tile size and grout gap, including waste and the number of boxes. Imperial or metric.",
    intro: "Enter the area to tile, the tile size and the grout gap to get the number of tiles and boxes, with an allowance for cuts and breakage.",
    widget: () => `<div class="tv-calc" data-mat="tile">${units()}
<div class="tv-fields">${dim("l", "Area length", 12, "long")}${dim("w", "Area width", 10, "long")}</div>
<div class="tv-fields"><label class="tv-field"><span>Tile length (<span data-u="short">in</span>)</span>${inp("tl", 12, ' min="0" data-kind="short"')}</label><label class="tv-field"><span>Tile width (<span data-u="short">in</span>)</span>${inp("tw", 12, ' min="0" data-kind="short"')}</label>
<label class="tv-field"><span>Grout gap (in / mm)</span>${inp("grout", 0.125, ' min="0"')}</label>${pct("waste", "Waste allowance", 10)}<label class="tv-field"><span>Tiles per box</span>${inp("perbox", 10, ' min="0"')}</label></div>${err}
<div class="tv-stats">${stat("Tiles needed", "tiles", true)}${stat("Boxes", "boxes")}${stat("Area", "area")}${stat("Tiles per area", "per")}</div></div>`,
    formula: ["Tiles = area ÷ ((tile length + grout) × (tile width + grout)) × (1 + waste)", "Boxes = tiles ÷ tiles per box, rounded up"],
    example: () => "A 12 × 10 ft floor (120 ft²) with 12 × 12 in tiles and no grout gap needs 120 tiles; with a 10% allowance, 132 tiles. At 10 per box, that is 14 boxes.",
    about: [["Waste allowance", "Use about 10% for straight layouts, 15% for diagonal or herringbone patterns, and more for small or irregular rooms with many cuts. Keep a few spare tiles for future repairs: the same batch is hard to match later."],
            ["Grout gap", "In imperial mode the grout gap is in inches (⅛ in = 0.125); in metric mode it is in millimetres. Wider joints mean slightly fewer tiles."]],
    faq: [["How many tiles do I need for 100 square feet?", "With 12 × 12 in tiles, 100 tiles plus 10% for waste: about 110. With 6 × 6 in tiles, 400 plus waste."],
          ["How do I calculate tiles for a wall?", "Measure the wall’s width and height, subtract windows and doors, and enter the remaining area."],
          ["Should I include the grout gap?", "Yes for accuracy: each tile occupies its size plus one grout joint. The difference matters most with small tiles."],
          ["How many extra tiles should I buy?", "10% is standard; 15% for diagonal layouts or patterned tiles."]],
    related: ["/construction/flooring-calculator", "/calculators/square-footage-calculator", "/construction/drywall-calculator", "/construction/paint-calculator"],
  },
  {
    slug: "flooring-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Flooring Calculator – Square Feet and Boxes of Laminate, Vinyl or Wood",
    h1: "Flooring Calculator",
    description: "Calculate how much laminate, vinyl plank or hardwood flooring you need, in square feet or square metres and boxes, including a waste allowance.",
    intro: "Enter the room size and the coverage printed on the flooring box to see how many boxes to buy, with an allowance for cuts.",
    widget: () => `<div class="tv-calc" data-mat="floor">${units()}
<div class="tv-fields">${dim("l", "Room length", 15, "long")}${dim("w", "Room width", 12, "long")}${pct("waste", "Waste allowance", 10)}<label class="tv-field"><span>Coverage per box (<span data-u="area">ft²</span>)</span>${inp("cov", 20, ' min="0" data-kind="area"')}</label></div>${err}
<div class="tv-stats">${stat("Boxes to buy", "boxes", true)}${stat("Room area", "area")}${stat("Area incl. waste", "need")}</div></div>`,
    formula: ["Flooring needed = room area × (1 + waste)", "Boxes = flooring needed ÷ coverage per box, rounded up"],
    example: () => "A 15 × 12 ft room is 180 ft². With 10% waste you need 198 ft²; at 20 ft² per box, buy 10 boxes (200 ft²).",
    about: [["Waste allowance", "Use 5–10% for straight plank layouts in simple rooms, and 15% for diagonal or herringbone patterns or rooms with many corners."],
            ["Irregular rooms", "Split L-shaped or irregular rooms into rectangles, work out each area with the square footage calculator, and add them together."]],
    faq: [["How much flooring do I need?", "Multiply the room’s length by its width, add 10% for cuts, then divide by the coverage per box and round up."],
          ["Where do I find coverage per box?", "It is printed on the box or product page, for example “19.63 sq ft per carton”."],
          ["Should I buy extra boxes?", "Keep at least one spare box for repairs; flooring batches can differ slightly in colour."],
          ["Does this work for carpet?", "Carpet is sold by the roll width, so seams and pile direction matter; use the area as a starting point and ask the supplier to plan the cuts."]],
    related: ["/construction/tile-calculator", "/calculators/square-footage-calculator", "/construction/paint-calculator", "/construction/drywall-calculator"],
  },
  {
    slug: "drywall-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Drywall Calculator – How Many Sheets of Drywall Do I Need?",
    h1: "Drywall Calculator",
    description: "Calculate drywall (plasterboard) sheets for a room's walls and ceiling: subtract doors and windows, choose 4×8, 4×10, 4×12 or metric sheets, and add waste.",
    intro: "Enter the room dimensions, door and window area and sheet size to get the number of drywall sheets for the walls and, optionally, the ceiling.",
    widget: () => `<div class="tv-calc" data-mat="drywall">${units()}
<div class="tv-fields">${dim("l", "Room length", 12, "long")}${dim("w", "Room width", 10, "long")}${dim("h", "Wall height", 8, "long")}${dim("open", "Doors and windows", 40, "area")}</div>
<div class="tv-fields"><label class="tv-field"><span>Sheet size</span><select class="tv-in" name="sheet"><option value="4x8" selected>4 × 8 ft</option><option value="4x10">4 × 10 ft</option><option value="4x12">4 × 12 ft</option><option value="1.2x2.4m">1.2 × 2.4 m</option><option value="1.2x2.7m">1.2 × 2.7 m</option></select></label>${pct("waste", "Waste allowance", 10)}
<label class="tv-check"><input type="checkbox" name="ceiling" checked> Include the ceiling</label></div>${err}
<div class="tv-stats">${stat("Sheets needed", "sheets", true)}${stat("Area to cover", "net")}${stat("Walls", "walls")}${stat("Ceiling", "ceil")}${stat("Screws (estimate)", "screws")}</div></div>`,
    formula: ["Wall area = 2 × (length + width) × height; add the ceiling (length × width) if included", "Sheets = (wall area + ceiling − openings) × (1 + waste) ÷ sheet area, rounded up"],
    example: () => "A 12 × 10 ft room with 8 ft walls has 2 × 22 × 8 = 352 ft² of wall. Add the 120 ft² ceiling and subtract 40 ft² of openings: 432 ft². With 10% waste and 32 ft² sheets (4 × 8), you need 15 sheets.",
    about: [["Sheet choice", "Longer sheets (4 × 12 ft) mean fewer joints to tape; 4 × 8 ft sheets are easier to carry and handle alone. In the UK and Europe, 1.2 × 2.4 m plasterboard is standard."],
            ["Screws, tape and compound", "Plan on roughly one drywall screw per square foot (about 32 per 4 × 8 sheet). Joint tape and compound depend on the number of joints and the finish level, so ask your supplier."]],
    faq: [["How many sheets of drywall do I need for a 12 × 12 room?", "With 8 ft walls: 384 ft² of wall, plus 144 ft² of ceiling, minus openings; around 15–17 sheets of 4 × 8 with waste."],
          ["Should I subtract doors and windows?", "Yes, but many installers subtract only part of each opening, because offcuts rarely fit elsewhere. The waste allowance covers this."],
          ["What size is a sheet of drywall?", "4 × 8 ft (32 ft²) is the most common; 4 × 10 and 4 × 12 ft are used to reduce joints. Metric plasterboard is usually 1.2 × 2.4 m."],
          ["How much waste should I allow?", "10% for simple rooms; 15% for rooms with many corners, angles or openings."]],
    related: ["/construction/paint-calculator", "/construction/tile-calculator", "/construction/flooring-calculator", "/calculators/square-footage-calculator"],
  },
  {
    slug: "brick-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Brick Calculator – Bricks and Blocks per Wall (US & UK Sizes)",
    h1: "Brick and Block Calculator",
    description: "Calculate how many bricks or concrete blocks a wall needs from its length and height, minus openings, for US modular brick, CMU block and UK/EU brick and block sizes.",
    intro: "Enter the wall’s length and height and choose the brick or block size to get the number of units, including a waste allowance.",
    widget: () => `<div class="tv-calc" data-mat="brick">${units()}
<div class="tv-fields">${dim("l", "Wall length", 20, "long")}${dim("h", "Wall height", 8, "long")}${dim("open", "Doors and windows", 0, "area")}${pct("waste", "Waste allowance", 5)}</div>
<div class="tv-fields"><label class="tv-field"><span>Brick or block</span><select class="tv-in" name="unit">${Object.entries(MASONRY).map(([k, u]) => `<option value="${k}">${esc(u.label)}</option>`).join("")}</select></label></div>${err}
<div class="tv-stats">${stat("Bricks / blocks needed", "count", true)}${stat("Per area", "per")}${stat("Wall area", "net")}</div></div>`,
    formula: ["Units per area = 1 ÷ ((brick length + joint) × (brick height + joint))", "Units = (wall area − openings) × units per area × (1 + waste)"],
    example: () => "A 20 × 8 ft wall (160 ft²) in US modular brick at 6.75 per ft² needs 1,080 bricks; with 5% waste, 1,134.",
    about: [["Brick sizes", "US modular brick (7⅝ × 2¼ in) is laid three courses per 8 in, giving 6.75 bricks per ft². Standard concrete block (8 × 8 × 16 in nominal) is 1.125 per ft². UK/EU brick (215 × 65 mm with 10 mm joints) is about 59–60 per m²; UK blocks (440 × 215 mm) are about 10 per m²."],
            ["Single-skin walls", "The count is for one layer (wythe) of brick. Double the result for a solid two-skin wall, or calculate the inner block leaf separately for a cavity wall."]],
    faq: [["How many bricks are in a square foot?", "About 6.75 US modular bricks per ft² with ⅜ in joints."],
          ["How many bricks are in a square metre?", "About 60 UK/EU standard bricks (215 × 65 mm) per m² for a single-skin wall."],
          ["How many concrete blocks do I need per square foot?", "1.125 standard 8 × 16 in blocks per ft² (one block covers 0.89 ft²)."],
          ["How much extra should I buy?", "5% is common for bricks, more if you need many cut bricks around openings and corners."]],
    related: ["/construction/concrete-calculator", "/construction/cubic-yard-calculator", "/construction/drywall-calculator", "/construction/paint-calculator"],
  },
  {
    slug: "asphalt-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Asphalt Calculator – Tons of Asphalt for a Driveway or Patch",
    h1: "Asphalt Calculator",
    description: "Calculate how many tons of hot-mix asphalt you need for a driveway, path or parking area from length, width and compacted thickness, in imperial or metric units.",
    intro: "Estimate the asphalt for a driveway, path or patch from its area and compacted thickness. The result is in US tons and tonnes, the way asphalt is sold.",
    widget: () => `<div class="tv-calc" data-mat="asphalt">${units()}
<div class="tv-fields">${dim("l", "Length", 50, "long")}${dim("w", "Width", 12, "long")}${dim("t", "Compacted thickness", 2, "short")}${pct("waste", "Extra allowance", 5)}
<label class="tv-field"><span>Density (<span data-density-unit>lb/ft³</span>)</span>${inp("density", 145, ' min="0"')}</label></div>${err}
<div class="tv-stats">${stat("Asphalt needed", "tons", true)}${stat("Volume", "vol")}</div></div>`,
    formula: ["Volume = length × width × compacted thickness", "Weight = volume × density (compacted hot-mix asphalt ≈ 145 lb/ft³ = 2.32 t/m³)"],
    example: () => "A 50 × 12 ft driveway at 2 in thick is 600 × (2 ÷ 12) = 100 ft³. At 145 lb/ft³ that is 14,500 lb = 7.25 US tons; with 5% extra, about 7.6 tons.",
    about: [["Thickness", "Residential driveways are typically 2–3 in (5–8 cm) of compacted asphalt over a prepared base; heavier traffic needs more. Enter the compacted thickness, not the loose depth."],
            ["Density", "Compacted hot-mix asphalt is about 140–150 lb/ft³ (2.2–2.4 t/m³). Use your supplier’s figure if they give one."]],
    faq: [["How many tons of asphalt do I need?", "Multiply length × width × thickness (in feet) to get ft³, multiply by 145 lb/ft³ and divide by 2,000 for US tons."],
          ["How much area does a ton of asphalt cover?", "About 83 ft² at 2 in thick (2,000 ÷ 145 ÷ (2 ÷ 12))."],
          ["Is this for asphalt millings or cold patch?", "It is set up for hot-mix asphalt. For millings or cold patch, change the density to the supplier’s figure."],
          ["How thick should a driveway be?", "Commonly 2–3 in of asphalt on a compacted gravel base of 4–8 in; follow local practice and ground conditions."]],
    related: ["/construction/gravel-calculator", "/construction/concrete-calculator", "/construction/cubic-yard-calculator", "/calculators/square-footage-calculator"],
  },
  {
    slug: "fence-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Fence Calculator – Posts, Rails, Pickets and Concrete",
    h1: "Fence Calculator",
    description: "Calculate fence posts, rails, pickets and concrete bags for a wood fence from its length, height, post spacing and gates. Imperial or metric units.",
    intro: "Enter the fence length, post spacing, gates and picket size to get the number of posts, rails and pickets, and the concrete to set the posts.",
    widget: () => `<div class="tv-calc" data-mat="fence">${units()}
<div class="tv-fields">${dim("l", "Fence length", 100, "long")}${dim("h", "Fence height", 6, "long")}${dim("spacing", "Post spacing", 8, "long")}<label class="tv-field"><span>Rails per section</span>${inp("rails", 3, ' min="0" step="1"')}</label></div>
<div class="tv-fields"><label class="tv-field"><span>Number of gates</span>${inp("gates", 1, ' min="0" step="1"')}</label>${dim("gw", "Gate width", 4, "long")}<label class="tv-field"><span>Corners</span>${inp("corners", 0, ' min="0" step="1"')}</label>${dim("pw", "Picket width", 5.5, "short")}${dim("gap", "Gap between pickets", 0.5, "short")}</div>
<div class="tv-fields">${dim("post", "Post width", 3.5, "short")}${dim("hd", "Hole diameter", 10, "short")}${dim("hdepth", "Hole depth", 24, "short")}
<label class="tv-field"><span>Concrete bag</span><select class="tv-in" name="bag"><option value="0.3">40 lb (0.30 ft³)</option><option value="0.45">60 lb (0.45 ft³)</option><option value="0.6" selected>80 lb (0.60 ft³)</option><option value="20kg">20 kg (≈10 L)</option><option value="25kg">25 kg (≈12 L)</option></select></label></div>${err}
<div class="tv-stats">${stat("Posts", "posts", true)}${stat("Post length", "postlen")}${stat("Rails", "rails")}${stat("Pickets", "pickets")}${stat("Concrete", "concrete")}${stat("Concrete bags", "bags")}</div></div>`,
    formula: ["Sections = (fence length − gate widths) ÷ post spacing, rounded up, plus one per corner", "Posts = sections + 1 + one per gate; rails = sections × rails per section", "Pickets = fenced length ÷ (picket width + gap); concrete per hole = (π × (diameter ÷ 2)² − post width²) × depth"],
    example: () => "A 100 ft fence with one 4 ft gate has 96 ft of fencing. At 8 ft spacing that is 12 sections: 14 posts, 36 rails (3 per section) and 192 pickets 5½ in wide with ½ in gaps. A 10 in × 24 in hole around a 4 × 4 post takes 0.92 ft³ of concrete, about 2 bags of 80 lb per post.",
    about: [["Post depth", "A common rule is to bury about one third of the post’s length, typically 24–36 in (60–90 cm) for a 6 ft fence, and always below the local frost line. Holes are usually about three times the post width."],
            ["Gates and corners", "Each gate needs a post on both sides, so it adds one post. Corners and changes of direction usually need a post of their own; enter them so the extra posts and sections are counted. Gates themselves (frames, hinges, latches) are not included in the rail and picket count."]],
    faq: [["How many fence posts do I need?", "Divide the fence length by the post spacing, round up, and add one. Add one more for each gate and corner."],
          ["What is the standard fence post spacing?", "6–8 ft (1.8–2.4 m) for wood fences; 8 ft is the most common because rails come in 8 ft lengths."],
          ["How many rails does a fence need?", "Two rails for fences up to about 4 ft tall, three for 5–6 ft fences, and sometimes four for taller fences."],
          ["How much concrete per fence post?", "For a 4 × 4 post in a 10 in × 24 in hole, about 0.92 ft³: two 80 lb bags (0.60 ft³ each) or three 60 lb bags (0.45 ft³ each)."]],
    related: ["/construction/concrete-calculator", "/construction/deck-calculator", "/construction/board-foot-calculator", "/construction/paint-calculator"],
  },
  {
    slug: "deck-calculator", dir: "construction", script: "/construction/materials-ui.js",
    title: "Deck Calculator – Decking Boards, Joists, Screws and Joist Size",
    h1: "Deck Calculator",
    description: "Calculate decking boards, joists, joist hangers and screws for a rectangular deck, and the joist size for the span from the IRC deck span table. Imperial or metric.",
    intro: "Enter the deck size, joist spacing and board size to get the decking boards, joists and fixings, plus the smallest joist size the deck span table allows.",
    widget: () => `<div class="tv-calc" data-mat="deck">${units()}
<div class="tv-fields">${dim("l", "Width along the house", 16, "long")}${dim("p", "Projection from the house", 12, "long")}
<label class="tv-field"><span>Joist spacing</span><select class="tv-in" name="spacing"><option value="12in">12 in (305 mm)</option><option value="16in" selected>16 in (406 mm)</option><option value="24in">24 in (610 mm)</option><option value="400mm">400 mm</option><option value="450mm">450 mm</option><option value="600mm">600 mm</option></select></label>
<label class="tv-field"><span>Wood species</span><select class="tv-in" name="species">${Object.entries(JOIST_SPANS).map(([k, t]) => `<option value="${k}">${esc(t.label)}</option>`).join("")}</select></label></div>
<div class="tv-fields">${dim("bw", "Board width", 5.5, "short")}${dim("gap", "Gap between boards", 0.125, "short")}${dim("blen", "Board length", 16, "long")}${pct("waste", "Waste allowance", 10)}</div>${err}
<div class="tv-stats">${stat("Decking boards", "boards", true)}${stat("Deck area", "area")}${stat("Decking", "linear")}${stat("Joists", "joists")}${stat("Joist size (span table)", "size")}${stat("Fixings", "fixings")}</div></div>`,
    formula: ["Joists = width ÷ joist spacing, rounded up, + 1", "Board rows = projection ÷ (board width + gap), rounded up; boards = rows × width × (1 + waste) ÷ board length", "Screws ≈ 2 per board per joist"],
    example: () => "A 16 × 12 ft deck with joists at 16 in needs 13 joists 12 ft long. With 5½ in boards and ⅛ in gaps there are 26 rows of 16 ft: 416 ft of decking, or 29 boards of 16 ft with 10% waste. In southern pine, 2x10 joists are needed for a 12 ft span at 16 in (2x8 reaches only 11′-10″).",
    chart: () => `<h2>Deck joist span table</h2><p>Maximum joist span, No. 2 grade, 40 psf live + 10 psf dead load, wet service, no cantilever (AWC DCA 6, IRC Table R507.6).</p>${Object.values(JOIST_SPANS).map(t => `<h3>${esc(t.label)}</h3>${table(["Joist", ...SPAN_SPACINGS_IN.map(s => `${s} in o.c.`)], ["2x6", "2x8", "2x10", "2x12"].map(z => [z, ...t[z].map(([ft, i]) => `${ft}′-${i}″`)]))}`).join("")}`,
    about: [["Joist span and beams", "The joist size assumes the joists span from a ledger on the house to a beam at the outer edge, with no cantilever. Deeper decks need an intermediate beam, and the beams, posts and footings must be sized separately from your local code or a deck guide such as AWC DCA 6."],
            ["Metric spacing", "For 400, 450 and 600 mm spacing the table column for the next wider spacing (16 or 24 in) is used, which is conservative. Span tables for European timber grades (C16, C24) differ; check national guidance such as TRADA in the UK."]],
    faq: [["How many deck boards do I need?", "Divide the deck’s projection by the board width plus gap to get the rows, multiply by the deck width for the length of decking, add 10% and divide by the board length."],
          ["How far apart should deck joists be?", "16 in (400 mm) on centre is standard. Composite decking and diagonal boards often need 12 in; check the board manufacturer’s spacing."],
          ["How far can a 2x8 deck joist span?", "In southern pine at 16 in on centre, 11′-10″; in Douglas fir-larch, hem-fir or SPF, 11′-1″ (No. 2 grade, 40 psf live load)."],
          ["Do I need a permit for a deck?", "Usually yes for attached decks or decks more than about 30 in above the ground. Check with your local building department."]],
    related: ["/construction/fence-calculator", "/construction/board-foot-calculator", "/construction/concrete-calculator", "/calculators/square-footage-calculator"],
  },
  {
    slug: "watts-amps-converter", dir: "engineering", script: "/engineering/electrical-ui.js",
    title: "Watts to Amps Calculator (and Amps to Watts) – DC, AC 1-Phase, 3-Phase",
    h1: "Watts to Amps Calculator",
    description: "Convert watts to amps and amps to watts for DC, single-phase AC and three-phase AC circuits, with power factor and kVA. Exact formulas.",
    intro: "Convert between watts and amps for a known voltage. Choose DC, single-phase or three-phase AC and enter the power factor for AC loads.",
    widget: () => `<div class="tv-calc" data-elec="power">
<div class="tv-fields"><label class="tv-field"><span>Circuit</span><select class="tv-in" name="system"><option value="dc">DC</option><option value="single" selected>AC single-phase</option><option value="three">AC three-phase</option></select></label>
<label class="tv-field"><span>Voltage (V)</span>${inp("volts", 120, ' min="0"')}</label><label class="tv-field tv-ac"><span>Power factor</span>${inp("pf", 1, ' min="0" max="1" step="0.01"')}</label></div>
<div class="tv-fields"><label class="tv-field"><span>Current (A)</span>${inp("amps", 12.5, ' min="0"')}</label><label class="tv-field"><span>Power (W)</span>${inp("watts", 1500, ' min="0"')}</label></div>${err}
<div class="tv-stats">${stat("Kilowatts", "kw", true)}${stat("Apparent power", "va")}</div></div>`,
    formula: ["DC: W = V × A", "AC single-phase: W = V × A × PF", "AC three-phase: W = √3 × V(line-to-line) × A × PF"],
    example: () => "A 1,500 W heater on 120 V draws 1,500 ÷ 120 = 12.5 A. A 10 A three-phase motor on 400 V with PF 0.85 uses √3 × 400 × 10 × 0.85 ≈ 5,889 W.",
    about: [["Power factor", "Resistive loads such as heaters and incandescent lamps have a power factor of 1. Motors, compressors and many power supplies are typically 0.7–0.95; check the nameplate."],
            ["Three-phase voltage", "Use the line-to-line voltage (for example 208, 400 or 480 V), not the line-to-neutral voltage."]],
    faq: [["How many amps is 1,500 watts?", "12.5 A at 120 V, 6.5 A at 230 V (resistive load)."],
          ["How do I convert amps to watts?", "Multiply amps by volts (and by the power factor for AC loads; by √3 as well for three-phase)."],
          ["What is the difference between W and VA?", "VA (apparent power) is volts × amps; watts (real power) is VA × power factor. They are equal for resistive loads."],
          ["Can I size a breaker from this?", "This gives the operating current. Breaker and wire sizes follow your electrical code, including continuous-load rules."]],
    related: ["/engineering/ohms-law-calculator", "/engineering/electricity-cost-calculator", "/engineering/wire-size-calculator", "/engineering/voltage-drop-calculator"],
  },
  {
    slug: "ohms-law-calculator", dir: "engineering", script: "/engineering/electrical-ui.js",
    title: "Ohm's Law Calculator – Voltage, Current, Resistance and Power",
    h1: "Ohm's Law Calculator",
    description: "Enter any two of voltage, current, resistance and power to calculate the other two with Ohm's law and the power formula. Shows all formulas.",
    intro: "Type any two values and the calculator fills in the other two. The values you typed most recently are kept; the others are calculated.",
    widget: () => `<div class="tv-calc" data-elec="ohms">
<div class="tv-fields"><label class="tv-field"><span>Voltage V (volts)</span><input class="tv-in" data-q="V" type="number" step="any" value="12" aria-label="Voltage"></label>
<label class="tv-field"><span>Current I (amps)</span><input class="tv-in" data-q="I" type="number" step="any" value="2" aria-label="Current"></label>
<label class="tv-field"><span>Resistance R (ohms)</span><input class="tv-in" data-q="R" type="number" step="any" aria-label="Resistance"></label>
<label class="tv-field"><span>Power P (watts)</span><input class="tv-in" data-q="P" type="number" step="any" aria-label="Power"></label></div>${err}
<div class="tv-stats">${stat("Result", "summary", true)}</div></div>`,
    formula: ["V = I × R, I = V ÷ R, R = V ÷ I", "P = V × I = I² × R = V² ÷ R"],
    example: () => "A 12 V supply driving 2 A sees a resistance of 12 ÷ 2 = 6 Ω and delivers 12 × 2 = 24 W.",
    about: [["Where Ohm’s law applies", "It holds for resistive components at a steady temperature. For AC circuits with motors or capacitors, use impedance instead of resistance and include the power factor."],
            ["Resistor power ratings", "Choose a resistor rated well above the calculated power, commonly at least twice, to keep it cool."]],
    faq: [["What is Ohm’s law?", "Voltage equals current times resistance: V = I × R."],
          ["How do I find resistance from voltage and current?", "Divide the voltage by the current: R = V ÷ I."],
          ["How do I calculate power?", "Multiply voltage by current (P = V × I), or use I² × R or V² ÷ R."],
          ["Why does the calculator change one of my values?", "With four quantities, only two can be chosen freely. It keeps the two you entered most recently and recalculates the others."]],
    related: ["/engineering/watts-amps-converter", "/engineering/voltage-drop-calculator", "/engineering/wire-size-calculator", "/engineering/electricity-cost-calculator"],
  },
  {
    slug: "electricity-cost-calculator", dir: "engineering", script: "/engineering/electrical-ui.js",
    title: "Electricity Cost Calculator – kWh and Cost per Day, Month, Year",
    h1: "Electricity Cost Calculator",
    description: "Calculate how much electricity an appliance uses and what it costs per day, month and year from its wattage, hours of use and your price per kWh.",
    intro: "Find out how much an appliance costs to run. Enter its power, how long it runs each day and your electricity price per kWh.",
    widget: () => `<div class="tv-calc" data-elec="cost">
<div class="tv-fields"><label class="tv-field"><span>Power (W)</span>${inp("watts", 1500, ' min="0"')}</label><label class="tv-field"><span>Hours per day</span>${inp("hours", 4, ' min="0" max="24"')}</label><label class="tv-field"><span>Number of devices</span>${inp("qty", 1, ' min="1" step="1"')}</label>
<label class="tv-field"><span>Price per kWh</span>${inp("price", 0.17, ' min="0" step="0.01"')}</label><label class="tv-field"><span>Currency</span><input class="tv-in" type="text" name="cur" value="$" maxlength="4"></label></div>${err}
<div class="tv-stats">${stat("Per month (30 days)", "month", true)}${stat("Per day", "day")}${stat("Per year", "year")}</div></div>`,
    formula: ["kWh per day = watts × hours per day × number of devices ÷ 1,000", "Cost = kWh × price per kWh"],
    example: () => "A 1,500 W space heater used 4 hours a day uses 1.5 × 4 = 6 kWh a day, 180 kWh a month. At $0.17 per kWh that is $1.02 a day, about $30.60 a month.",
    about: [["Finding the wattage", "Check the label or manual. For appliances that cycle on and off, such as fridges, the label’s annual kWh figure divided by 365 gives a better daily figure than the wattage."],
            ["Your price per kWh", "Use the energy rate from your bill, excluding fixed daily or monthly charges. Prices vary widely by country and supplier."]],
    faq: [["How do I calculate electricity cost?", "Multiply the watts by hours of use, divide by 1,000 to get kWh, then multiply by your price per kWh."],
          ["How much does it cost to run a 1,000 W appliance for an hour?", "1 kWh, so exactly your price per kWh, for example $0.17."],
          ["What is a kWh?", "A kilowatt-hour: 1,000 watts used for one hour. It is the unit on your electricity bill."],
          ["Does standby power count?", "Yes. A device drawing 5 W on standby all day uses 0.12 kWh a day, about 44 kWh a year."]],
    related: ["/engineering/watts-amps-converter", "/solar/solar-load-calculator", "/solar/solar-energy-generation-calculator", "/engineering/ohms-law-calculator"],
  },
  {
    slug: "wire-size-calculator", dir: "engineering", script: "/engineering/electrical-ui.js",
    title: "Wire Size Calculator by Voltage Drop – AWG and mm²",
    h1: "Wire Size Calculator (Voltage Drop)",
    description: "Find the smallest copper or aluminum wire, in AWG and mm², that keeps voltage drop within your limit for a given current, voltage and cable length.",
    intro: "Find the smallest cable that keeps voltage drop within your limit over a run. The result is checked against the actual drop for each recommended size.",
    widget: () => `<div class="tv-calc" data-elec="wire">
<div class="tv-fields"><label class="tv-field"><span>Circuit</span><select class="tv-in" name="system"><option value="dc">DC</option><option value="single" selected>AC single-phase</option><option value="three">AC three-phase</option></select></label>
<label class="tv-field"><span>Voltage (V)</span>${inp("volts", 120, ' min="0"')}</label><label class="tv-field"><span>Current (A)</span>${inp("amps", 20, ' min="0"')}</label>
<label class="tv-field"><span>One-way length</span>${inp("len", 50, ' min="0"')}</label><label class="tv-field"><span>Length unit</span><select class="tv-in" name="lenUnit"><option value="ft" selected>feet</option><option value="m">metres</option></select></label>
<label class="tv-field"><span>Material</span><select class="tv-in" name="material"><option value="copper">Copper</option><option value="aluminum">Aluminum</option></select></label>${pct("drop", "Maximum voltage drop", 3)}</div>${err}
<div class="tv-stats">${stat("Smallest AWG", "awg", true)}${stat("Smallest metric size", "metric")}${stat("Minimum cross-section", "min")}</div></div>`,
    formula: ["Minimum area = k × I × L × ρ ÷ (allowed drop in volts), with k = 2 for DC and single-phase, √3 for three-phase", "ρ at 20 °C: copper 1.724 × 10⁻⁸ Ω·m, aluminum 2.826 × 10⁻⁸ Ω·m"],
    example: () => "For 20 A at 120 V over 50 ft (15.24 m) with a 3% limit (3.6 V): 2 × 20 × 15.24 × 1.724 × 10⁻⁸ ÷ 3.6 = 2.92 mm², so AWG 12 (3.31 mm²) is the smallest that works.",
    about: [["Ampacity comes first", "This calculator sizes for voltage drop only. Every conductor must also be rated for the current (ampacity) under your electrical code, for its insulation temperature and installation method (NEC Table 310.16 in the US, BS 7671 in the UK, IEC 60364 elsewhere). Use the larger of the two sizes."],
            ["Resistance assumptions", "Resistance is taken at 20 °C and reactance is ignored, which suits most small and medium circuits. Cables running hot, or large AC feeders, have somewhat higher drop."]],
    faq: [["What wire size do I need for 20 amps at 100 feet?", "At 120 V single-phase with a 3% limit, copper needs at least 5.84 mm², so AWG 9 (6.63 mm²); since odd sizes are rarely stocked, most people use AWG 8. Ampacity alone would allow 12 AWG copper for 20 A."],
          ["What voltage drop is acceptable?", "A common design target is 3% for branch circuits and 5% total from the service to the load (an NEC recommendation, not a requirement)."],
          ["Is the length one way or round trip?", "One way. The formula already counts the return conductor for DC and single-phase circuits."],
          ["Why is aluminum wire larger?", "Aluminum has about 64% more resistance than copper, so it needs a larger cross-section for the same voltage drop."]],
    related: ["/engineering/voltage-drop-calculator", "/converters/wire-gauge-converter", "/engineering/watts-amps-converter", "/engineering/ohms-law-calculator"],
  },
];

export const TOOLS = [
  {
    slug: "percentage-calculator", dir: "calculators", tool: "percentage", icon: "calc",
    title: "Percentage Calculator – Percent of, % Change, Increase & Decrease",
    h1: "Percentage Calculator",
    description: "Free percentage calculator: find X% of a number, what percent one number is of another, percentage change, increase or decrease by a percent, and percentage difference.",
    intro: "Five everyday percentage questions in one place. Type into any line and the answer updates instantly; the formulas and worked examples are below.",
    widget: () => `<div class="tv-calc" data-tool="percentage">
<div class="tv-row"><span>What is</span>${inp("p1", 15)}<span>% of</span>${inp("x1", 80)}<span>?</span><b class="tv-eq">=</b>${out("r1")}</div>
<div class="tv-row">${inp("a2", 30)}<span>is what % of</span>${inp("b2", 120)}<span>?</span><b class="tv-eq">=</b>${out("r2")}</div>
<div class="tv-row"><span>% change from</span>${inp("f3", 80)}<span>to</span>${inp("t3", 100)}<b class="tv-eq">=</b>${out("r3")}</div>
<div class="tv-row">${inp("x4", 200)}<select class="tv-in" name="dir4"><option value="up">increased</option><option value="down" selected>decreased</option></select><span>by</span>${inp("p4", 15)}<span>%</span><b class="tv-eq">=</b>${out("r4")}</div>
<div class="tv-row"><span>% difference between</span>${inp("a5", 40)}<span>and</span>${inp("b5", 60)}<b class="tv-eq">=</b>${out("r5")}</div></div>`,
    formula: ["X% of Y = X ÷ 100 × Y", "A is what % of B = A ÷ B × 100", "% change = (new − old) ÷ |old| × 100", "Y increased by X% = Y × (1 + X ÷ 100); decreased = Y × (1 − X ÷ 100)", "% difference = |A − B| ÷ ((|A| + |B|) ÷ 2) × 100"],
    example: () => `15% of 80 is 0.15 × 80 = ${fx(percentOf(15, 80), 2)}. 30 is ${fx(whatPercent(30, 120), 2)}% of 120. A price going from 80 to 100 is a ${fx(percentChange(80, 100), 2)}% increase, but going back from 100 to 80 is a ${fx(Math.abs(percentChange(100, 80)), 2)}% decrease, because each change is measured from its own starting value. 200 decreased by 15% is ${fx(applyPercent(200, -15), 2)}.`,
    about: [["Percentage change vs percentage difference", `Percentage change has a direction: it compares a new value with an old one. Percentage difference compares two values with neither as the reference, using their average, so 40 and 60 differ by ${fx(percentDifference(40, 60), 2)}% whichever way round you enter them.`],
            ["Percentage points", "When a rate moves from 4% to 5%, it rises by 1 percentage point but by 25% in relative terms. Use percentage points for differences between two percentages."]],
    faq: [["How do I calculate a percentage of a number?", "Divide the percentage by 100 and multiply by the number. 15% of 80 = 0.15 × 80 = 12."],
          ["How do I work out percentage increase?", "Subtract the old value from the new one, divide by the old value and multiply by 100. From 80 to 100: (100 − 80) ÷ 80 × 100 = 25%."],
          ["How do I find the original price before a discount?", "Divide the sale price by (1 − discount ÷ 100). A $68 price after 15% off was 68 ÷ 0.85 = $80."],
          ["Why is a 50% increase not undone by a 50% decrease?", "The second change works from the larger number. 100 + 50% = 150, and 150 − 50% = 75, not 100."]],
    related: ["/calculators/age-calculator", "/calculators/date-calculator", "/calculators/gpa-calculator", "/converters/cm-to-inches"],
  },
  {
    slug: "age-calculator", dir: "calculators", tool: "age", icon: "calc",
    title: "Age Calculator – Exact Age in Years, Months and Days",
    h1: "Age Calculator",
    description: "Calculate exact age from a date of birth in years, months and days, plus total months, weeks and days, the day of the week you were born and days until your next birthday.",
    intro: "Enter a date of birth to get an exact age today, or on any other date: in years, months and days, as totals, and with a countdown to the next birthday.",
    widget: () => `<div class="tv-calc" data-tool="age">
<div class="tv-fields"><label class="tv-field"><span>Date of birth</span><input class="tv-in" type="date" name="dob" value="1990-06-15"></label>
<label class="tv-field"><span>Age on</span><input class="tv-in" type="date" name="on"></label></div>
<div class="tv-stats">${stat("Age", "main", true)}${stat("In months", "months")}${stat("In weeks", "weeks")}${stat("In days", "days")}${stat("Next birthday", "next")}${stat("Born on a", "weekday")}</div></div>`,
    formula: ["Age in years = completed birthdays up to the chosen date", "then whole months since the last birthday, then the remaining days"],
    example: () => "Someone born on 15 June 1990 is 36 years, 5 months and 15 days old on 30 November 2026: 36 birthdays have passed, five more month-days (15 July to 15 November) and 15 days to 30 November.",
    about: [["Leap-day birthdays", "People born on 29 February are treated as having their birthday on 28 February in years without a 29 February, which is how most calculators and many official systems count it. Some legal systems use 1 March instead."],
            ["Why ages in days look large", "Totals count every calendar day, including leap days, between the two dates. 30 years is about 10,957 days, not 10,950, because of the 7 or 8 leap days in between."]],
    faq: [["How do I calculate my exact age?", "Enter your date of birth. The calculator counts completed years, then whole months since your last birthday, then the remaining days."],
          ["How old will I be on a future date?", "Change the “Age on” date to the date you want, for example a retirement date or the start of a contest."],
          ["Does it use my time zone?", "It works with calendar dates only, so the result does not change with your time zone or daylight saving time."],
          ["How many days old am I?", "The “In days” line shows the total number of days since your date of birth."]],
    related: ["/calculators/date-calculator", "/calculators/percentage-calculator", "/calculators/time-card-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "date-calculator", dir: "calculators", tool: "date", icon: "calc",
    title: "Date Calculator – Days Between Dates, Add or Subtract Days",
    h1: "Date Calculator: Days Between Dates",
    description: "Count the days between two dates (with weeks, months, years and weekdays), or add and subtract days, months or years from a date. Free and exact.",
    intro: "Count the days between two dates, including weekdays, or add and subtract days, months and years to find a deadline or due date.",
    widget: () => `<div class="tv-calc" data-tool="date">
<h2 class="tv-calc-h">Days between two dates</h2>
<div class="tv-fields"><label class="tv-field"><span>Start date</span><input class="tv-in" type="date" name="start"></label>
<label class="tv-field"><span>End date</span><input class="tv-in" type="date" name="end" value="2026-12-25"></label>
<label class="tv-check"><input type="checkbox" name="inclusive"> Include the end date</label></div>
<div class="tv-stats">${stat("Days", "days", true)}${stat("Weeks", "weeks")}${stat("Years, months, days", "ymd")}${stat("Weekdays (Mon–Fri)", "weekdays")}</div>
<h2 class="tv-calc-h">Add or subtract</h2>
<div class="tv-fields"><label class="tv-field"><span>Start date</span><input class="tv-in" type="date" name="base"></label>
<label class="tv-field"><span>Operation</span><select class="tv-in" name="op"><option value="add">Add</option><option value="sub">Subtract</option></select></label>
<label class="tv-field"><span>Years</span>${inp("y", 0, ' min="0"')}</label><label class="tv-field"><span>Months</span>${inp("m", 0, ' min="0"')}</label><label class="tv-field"><span>Days</span>${inp("d", 90, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Result", "result", true)}</div></div>`,
    formula: ["Days between = end date − start date (+ 1 to include the end date)", "Adding months keeps the day of the month, moving to the month’s last day when needed (31 January + 1 month = 28 or 29 February)"],
    example: () => "From 1 March 2026 to 1 June 2026 is 92 days: 31 in March, 30 in April and 31 in May. Adding 90 days to 30 November 2026 gives 28 February 2027.",
    about: [["Including the end date", "By default the count is the number of days from the start date to the end date, like nights in a hotel. Tick “Include the end date” to count both days, like days of a holiday or rental."],
            ["Weekdays", "Weekdays count Monday to Friday only. Public holidays differ by country and are not removed."]],
    faq: [["How many days are between two dates?", "Enter a start and end date; the result shows the days plus the same span in weeks and in years, months and days."],
          ["How do I count business days?", "Use the weekdays figure, which counts Monday to Friday. Subtract any public holidays in your country."],
          ["What date is 90 days from today?", "In Add or subtract, keep today as the start date, enter 90 days and choose Add."],
          ["Does daylight saving time affect the result?", "No. The calculator works with calendar dates, so clock changes never add or remove a day."]],
    related: ["/calculators/age-calculator", "/calculators/time-card-calculator", "/calculators/percentage-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "time-card-calculator", dir: "calculators", tool: "timecard", icon: "calc",
    title: "Time Card Calculator – Hours Worked, Breaks & Overtime Pay",
    h1: "Time Card Calculator",
    description: "Free time card calculator: add up hours worked for the week from start and end times, subtract unpaid breaks, handle overnight shifts and calculate overtime and pay.",
    intro: "Enter start and end times for each day to total the hours worked this week. Unpaid breaks are subtracted, overnight shifts are handled, and overtime and pay are worked out for you.",
    widget: () => `<div class="tv-calc" data-tool="timecard">
<div class="tv-table-wrap"><table class="tv-table tv-timecard"><thead><tr><th>Day</th><th>Start</th><th>End</th><th>Break (min)</th><th>Hours</th></tr></thead><tbody>
${DAYS.map((d, i) => `<tr data-day><td>${d}</td><td data-label="Start"><input class="tv-in" type="time" data-start aria-label="${d} start"${i < 5 ? ' value="09:00"' : ""}></td><td data-label="End"><input class="tv-in" type="time" data-end aria-label="${d} end"${i < 5 ? ' value="17:30"' : ""}></td><td data-label="Break (min)"><input class="tv-in" type="number" min="0" step="1" data-break aria-label="${d} break minutes" value="${i < 5 ? 30 : 0}"></td><td data-label="Hours" data-total>—</td></tr>`).join("")}
</tbody></table></div>
<div class="tv-fields"><label class="tv-field"><span>Hourly rate ($)</span>${inp("rate", "", ' min="0" placeholder="Optional"')}</label>
<label class="tv-field"><span>Overtime after (hours/week)</span>${inp("ot", 40, ' min="0"')}</label>
<label class="tv-field"><span>Overtime multiplier</span>${inp("otx", 1.5, ' min="1"')}</label></div>
<p class="tv-error" data-out="error"></p>
<div class="tv-stats">${stat("Total this week", "total", true)}${stat("Regular", "regular")}${stat("Overtime", "overtime")}${stat("Pay", "pay")}${stat("Pay breakdown", "paysplit")}</div></div>`,
    formula: ["Hours per day = end time − start time − unpaid break (an end time earlier than the start means the shift crossed midnight)", "Overtime hours = weekly hours − overtime threshold; pay = regular hours × rate + overtime hours × rate × multiplier"],
    example: () => "Monday to Friday, 9:00 to 17:30 with a 30-minute break, is 8 hours a day and 40 hours a week. Working 8:00 to 17:30 instead gives 9 hours a day, 45 hours a week: 40 regular hours plus 5 overtime hours at 1.5 × the hourly rate.",
    about: [["Overtime rules", "The US Fair Labor Standards Act requires overtime at 1.5 × the regular rate for non-exempt employees after 40 hours in a workweek; some states, such as California, also have daily overtime rules. In the UK and EU, overtime pay depends on your contract. Adjust the threshold and multiplier to match yours."],
            ["Decimal hours", "Payroll systems often use decimal hours: 7 hours 45 minutes is 7.75 hours, not 7.45. The calculator shows both forms."]],
    faq: [["How do I calculate hours worked?", "Subtract the start time from the end time and then subtract unpaid breaks. 8:30 to 17:00 with a 30-minute break is 8 hours."],
          ["How do I enter a night shift?", "Enter the real start and end times, for example 22:00 and 06:00. An end time earlier than the start is treated as the next day."],
          ["How do I convert minutes to decimal hours?", "Divide the minutes by 60. 15 minutes = 0.25, 30 = 0.5, 45 = 0.75 hours."],
          ["Is overtime calculated per day or per week?", "Per week, over the threshold you set (40 hours by default). For daily overtime rules, check the day totals in the table."]],
    related: ["/calculators/date-calculator", "/calculators/percentage-calculator", "/calculators/age-calculator", "/calculators/gpa-calculator"],
  },
  {
    slug: "gpa-calculator", dir: "calculators", tool: "gpa", icon: "calc",
    title: "GPA Calculator – Semester & Cumulative GPA (4.0 Scale, Weighted)",
    h1: "GPA Calculator",
    description: "Calculate your semester and cumulative GPA on the US 4.0 scale from letter grades and credit hours. Optional weighted GPA for honors and AP/IB classes.",
    intro: "Enter each class with its letter grade and credits to get your GPA on the standard 4.0 scale. Add your previous GPA to see the new cumulative GPA, or switch on weighting for honors and AP classes.",
    widget: () => `<div class="tv-calc" data-tool="gpa">
<div class="tv-table-wrap"><table class="tv-table tv-gpa"><thead><tr><th>Class (optional)</th><th>Grade</th><th>Credits</th><th class="tv-w">Level</th><th></th></tr></thead><tbody data-courses></tbody></table></div>
<template><tr><td><input class="tv-in" type="text" aria-label="Class name" placeholder="Biology"></td><td><select class="tv-in" data-grade aria-label="Grade"><option value="">–</option>${GRADE_OPTIONS}</select></td><td><input class="tv-in" type="number" data-credits min="0" step="0.5" aria-label="Credits" value="3"></td><td class="tv-w"><select class="tv-in" data-level aria-label="Level"><option value="regular">Regular</option><option value="honors">Honors (+0.5)</option><option value="ap">AP / IB (+1.0)</option></select></td><td><button type="button" class="tv-del" data-del aria-label="Remove class">✕</button></td></tr></template>
<div class="tv-actions"><button type="button" class="tv-btn tv-btn-secondary" data-add>+ Add class</button><label class="tv-check"><input type="checkbox" name="weighted"> Weighted GPA (honors / AP)</label></div>
<div class="tv-fields"><label class="tv-field"><span>Previous cumulative GPA</span>${inp("pgpa", "", ' min="0" max="5" placeholder="Optional"')}</label><label class="tv-field"><span>Previous credits</span>${inp("pcredits", "", ' min="0" placeholder="Optional"')}</label></div>
<div class="tv-stats">${stat("Semester GPA", "gpa", true)}${stat("Totals", "credits")}${stat("New cumulative GPA", "cum")}</div></div>`,
    formula: ["GPA = Σ(grade points × credits) ÷ Σ credits", "Cumulative GPA = (old GPA × old credits + term GPA × term credits) ÷ total credits"],
    example: () => "An A (4.0) in a 3-credit class, a B+ (3.3) in a 4-credit class and a C (2.0) in a 3-credit class give (12 + 13.2 + 6) ÷ 10 = 3.12.",
    scale: true,
    about: [["Weighted GPA", "Many US high schools add 0.5 points for honors classes and 1.0 for AP or IB classes, so a weighted GPA can exceed 4.0. Colleges usually recalculate GPA their own way, so check your school’s rules."],
            ["Pass/fail and withdrawn classes", "Leave the grade blank for pass/fail, audited or withdrawn classes; they usually do not count towards GPA. An F counts as 0 points with full credits."]],
    faq: [["How is GPA calculated?", "Multiply each class’s grade points by its credit hours, add them up, and divide by the total credits."],
          ["What is a good GPA?", "On the 4.0 scale, 3.0 is a B average and 3.5 or higher is often needed for honors or competitive programs."],
          ["Does an A+ count as 4.3?", "On the standard scale used here, A+ is 4.0. Some schools use 4.3; check your school’s scale."],
          ["How do I raise my cumulative GPA?", "Enter your current cumulative GPA and credits, then try different grades for this term to see the effect."]],
    related: ["/calculators/final-grade-calculator", "/calculators/percentage-calculator", "/calculators/date-calculator", "/calculators/age-calculator"],
  },
  {
    slug: "final-grade-calculator", dir: "calculators", tool: "final", icon: "calc",
    title: "Final Grade Calculator – What Do I Need on My Final Exam?",
    h1: "Final Grade Calculator",
    description: "Find the score you need on your final exam to get the course grade you want, from your current grade and the final's weight. Shows what you need for an A, B, C or D.",
    intro: "Enter your current grade, the grade you want and how much the final exam counts. You get the score you need on the final, plus what it takes for each letter grade.",
    widget: () => `<div class="tv-calc" data-tool="final">
<div class="tv-fields"><label class="tv-field"><span>Current grade (%)</span>${inp("current", 85, ' min="0"')}</label><label class="tv-field"><span>Grade you want (%)</span>${inp("target", 90, ' min="0"')}</label><label class="tv-field"><span>Final exam weight (%)</span>${inp("weight", 25, ' min="1" max="100"')}</label></div>
<p class="tv-error" data-out="error"></p>
<div class="tv-stats">${stat("You need on the final", "need", true)}${stat("What that means", "verdict")}${stat("For an A (90%)", "t90")}${stat("For a B (80%)", "t80")}${stat("For a C (70%)", "t70")}${stat("For a D (60%)", "t60")}</div></div>`,
    formula: ["Needed on final = (target − current × (1 − w)) ÷ w, where w = final weight ÷ 100"],
    example: () => `With 85% now, a target of 90% and a final worth 25%: (90 − 85 × 0.75) ÷ 0.25 = ${fx(finalNeeded(85, 90, 25), 2)}%. Above 100%, so an A is out of reach without extra credit; an 80% overall needs ${fx(finalNeeded(85, 80, 25), 2)}% on the final.`,
    about: [["What “current grade” means", "Use your grade in the class so far, before the final, as a percentage. If your teacher uses points, divide your points by the points possible so far."],
            ["Weighted categories", "If the final replaces or drops other scores, or the class has its own rounding rules, the exact result can differ. Ask your teacher for the grading policy."]],
    faq: [["How do I calculate what I need on my final?", "Subtract the share of the grade you already have (current grade × (1 − final weight)) from your target, then divide by the final’s weight."],
          ["What if the answer is over 100%?", "That target cannot be reached with the final alone, unless extra credit is available. Look at the next grade down in the list."],
          ["What if the answer is negative?", "You have already secured that grade, even if you score 0% on the final."],
          ["Where do I find the final exam weight?", "It is usually in the course syllabus, for example “Final exam: 20%”."]],
    related: ["/calculators/gpa-calculator", "/calculators/percentage-calculator", "/calculators/date-calculator", "/calculators/age-calculator"],
  },
  {
    slug: "wire-gauge-converter", dir: "converters", tool: "wire", icon: "units",
    title: "Wire Gauge Converter – AWG to mm², mm² to AWG, SWG Chart",
    h1: "Wire Gauge Converter: AWG, SWG and mm²",
    description: "Convert American Wire Gauge (AWG) to mm² and diameter, mm² to AWG, and British SWG to mm. Full AWG and SWG charts calculated from the standard definitions.",
    intro: "Convert between AWG wire sizes, metric cross-sections in mm² and British SWG. AWG values come from the gauge’s defining formula, so every size from 4/0 to 40 is exact.",
    gauge: "wire",
    widget: () => `<div class="tv-calc" data-gauge="wire">
<div class="tv-fields"><label class="tv-field"><span>AWG size</span><select class="tv-in" name="awg">${AWG_LABELS.map(([g, l]) => `<option value="${g}"${g === 12 ? " selected" : ""}>AWG ${l}</option>`).join("")}</select></label></div>
<div class="tv-stats">${stat("Diameter", "awg-d", true)}${stat("Cross-section", "awg-a")}</div>
<div class="tv-fields"><label class="tv-field"><span>Metric size (mm²)</span>${inp("mm2", 2.5, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Closest AWG", "mm2-awg", true)}${stat("Not smaller than", "mm2-min")}</div>
<div class="tv-fields"><label class="tv-field"><span>SWG size</span><select class="tv-in" name="swg">${Object.keys(SWG_IN).map(g => `<option value="${g}"${g === "14" ? " selected" : ""}>SWG ${g}</option>`).join("")}</select></label></div>
<div class="tv-stats">${stat("SWG diameter", "swg-d", true)}${stat("SWG cross-section", "swg-a")}</div></div>`,
    formula: ["AWG diameter (in) = 0.005 × 92^((36 − n) ÷ 39), where 1/0 = 0, 2/0 = −1, 3/0 = −2, 4/0 = −3", "Cross-section (mm²) = π ÷ 4 × diameter (mm)²"],
    example: () => `AWG 12 has a diameter of 0.005 × 92^(24 ÷ 39) = ${fx(awgDiameterIn(12), 4)} in = ${fx(awgDiameterMm(12), 3)} mm, so its cross-section is ${fx(awgAreaMm2(12), 3)} mm². A metric 2.5 mm² cable sits between AWG 14 (${fx(awgAreaMm2(14), 3)} mm²) and AWG 13 (${fx(awgAreaMm2(13), 3)} mm²).`,
    chart: () => `<h2>AWG chart</h2>${table(["AWG", "Diameter (mm)", "Diameter (in)", "Area (mm²)", "Area (kcmil)"], AWG_LABELS.map(([g, l]) => [l, fx(awgDiameterMm(g), 3), fx(awgDiameterIn(g), 4), fx(awgAreaMm2(g), 3), fx(awgCircularMils(g) / 1000, 3)]))}
<h2>SWG chart (British Standard Wire Gauge)</h2>${table(["SWG", "Diameter (mm)", "Diameter (in)", "Area (mm²)"], Object.keys(SWG_IN).map(g => [g, fx(swgDiameterMm(g), 3), fx(SWG_IN[g], 4), fx(swgAreaMm2(g), 3)]))}`,
    about: [["Choosing a cable size", "Gauge only describes the conductor size. The size a circuit needs depends on current, cable length (voltage drop), insulation temperature rating and installation method, under your local electrical code (NEC in the US, BS 7671 in the UK, IEC 60364 elsewhere). Use the voltage drop calculator to check long runs."],
            ["Solid vs stranded wire", "AWG sizes refer to the total conductor cross-section. Stranded wire of the same gauge has nearly the same copper area but a slightly larger outside diameter."]],
    faq: [["What is 12 AWG in mm²?", `12 AWG is ${fx(awgAreaMm2(12), 3)} mm², with a diameter of ${fx(awgDiameterMm(12), 3)} mm.`],
          ["Is 2.5 mm² the same as 14 AWG?", `Not exactly. 14 AWG is ${fx(awgAreaMm2(14), 3)} mm², smaller than 2.5 mm²; 13 AWG (${fx(awgAreaMm2(13), 3)} mm²) is the nearest equivalent. When substituting, choose the size that is not smaller than the one specified.`],
          ["Why does a bigger AWG number mean a thinner wire?", "AWG numbers come from the number of drawing steps used to make the wire: more steps, thinner wire. Every 6 gauges halves the diameter."],
          ["What is the difference between AWG and SWG?", "AWG is used in North America and is defined by a formula; SWG is the older British standard defined by a table. The same number gives different sizes: 14 SWG is 2.032 mm, 14 AWG is 1.628 mm."]],
    related: ["/engineering/voltage-drop-calculator", "/converters/sheet-metal-gauge-chart", "/converters/mm-to-inches", "/solar/solar-load-calculator"],
  },
  {
    slug: "sheet-metal-gauge-chart", dir: "converters", tool: "sheet", icon: "units",
    title: "Sheet Metal Gauge Chart & Converter – Gauge to mm and Inches",
    h1: "Sheet Metal Gauge Chart and Converter",
    description: "Convert sheet metal gauge to thickness in mm and inches for steel, galvanized steel, stainless steel and aluminum, or find the gauge for a thickness. Full gauge chart.",
    intro: "Find the thickness of a sheet metal gauge, or the gauge closest to a thickness. Steel, galvanized, stainless and aluminum use different gauge tables, so always choose the material first.",
    gauge: "sheet",
    widget: () => `<div class="tv-calc" data-gauge="sheet">
<div class="tv-fields"><label class="tv-field"><span>Material</span><select class="tv-in" name="material">${Object.entries(SHEET_MATERIALS).map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>
<label class="tv-field"><span>Gauge</span><select class="tv-in" name="gauge"><option value="16">16 gauge</option></select></label></div>
<div class="tv-stats">${stat("Nominal thickness", "thick", true)}${stat("Gauge table", "material")}</div>
<div class="tv-fields"><label class="tv-field"><span>Thickness (mm)</span>${inp("mm", 1.5, ' min="0"')}</label></div>
<div class="tv-stats">${stat("Closest gauge", "from-mm", true)}</div></div>`,
    formula: ["Steel, galvanized and stainless: thickness from the published gauge tables", "Aluminum: Brown & Sharpe gauge, thickness (in) = 0.005 × 92^((36 − n) ÷ 39)"],
    example: () => `16 gauge is ${fx(sheetThicknessIn("steel", 16) * 25.4, 3)} mm in standard steel, ${fx(sheetThicknessIn("galvanized", 16) * 25.4, 3)} mm in galvanized steel, ${fx(sheetThicknessIn("stainless", 16) * 25.4, 3)} mm in stainless steel and only ${fx(sheetThicknessIn("aluminum", 16) * 25.4, 3)} mm in aluminum.`,
    chart: () => {
      const gauges = Array.from({ length: 28 }, (_, i) => i + 3);
      const cell = (m, g) => { const t = sheetThicknessIn(m, g); return Number.isFinite(t) ? `${fx(t * 25.4, 3)} mm / ${fx(t, 4)}″` : "—"; };
      return `<h2>Sheet metal gauge chart</h2>${table(["Gauge", "Steel", "Galvanized", "Stainless", "Aluminum"], gauges.map(g => [String(g), cell("steel", g), cell("galvanized", g), cell("stainless", g), cell("aluminum", g)]))}`;
    },
    about: [["Nominal thickness and tolerance", "Gauge tables give nominal thicknesses. Real sheet varies within mill tolerances and coatings add thickness, so measure with a micrometer or confirm with the supplier for precise work."],
            ["Why materials differ", "Steel gauges were originally based on weight per square foot, while aluminum uses the Brown & Sharpe wire gauge. That is why the same gauge number gives different thicknesses for different metals."]],
    faq: [["How thick is 16 gauge steel?", `${fx(sheetThicknessIn("steel", 16), 4)} in (${fx(sheetThicknessIn("steel", 16) * 25.4, 3)} mm) for standard steel.`],
          ["Which is thicker, 10 or 20 gauge?", "10 gauge. Higher gauge numbers mean thinner sheet."],
          ["How thick is 18 gauge aluminum?", `${fx(sheetThicknessIn("aluminum", 18), 4)} in (${fx(sheetThicknessIn("aluminum", 18) * 25.4, 3)} mm).`],
          ["What gauge is 1 mm sheet?", "About 19–20 gauge in steel, depending on the material table; enter 1 in the thickness box to see the closest gauge for your material."]],
    related: ["/converters/wire-gauge-converter", "/converters/mm-to-inches", "/construction/board-foot-calculator", "/converters/cm-to-inches"],
  },
  ...TIER3,
];

// ------------------------------------------------------------------ rendering
const NAMES = Object.fromEntries(TOOLS.map(t => [`/${t.dir}/${t.slug}`, t.h1]));
const OTHER = {
  "/converters/cm-to-inches": "CM to Inches Converter", "/converters/mm-to-inches": "MM to Inches Converter",
  "/engineering/voltage-drop-calculator": "Voltage Drop Calculator", "/solar/solar-load-calculator": "Solar Load Calculator",
  "/construction/board-foot-calculator": "Board Foot Calculator",
  "/construction/gravel-calculator": "Gravel Calculator", "/construction/mulch-calculator": "Mulch Calculator",
  "/construction/concrete-calculator": "Concrete Calculator", "/construction/paint-calculator": "Paint Calculator",
  "/calculators/square-footage-calculator": "Square Footage Calculator", "/engineering/voltage-drop-calculator": "Voltage Drop Calculator",
  "/solar/solar-energy-generation-calculator": "Solar Energy Generation Calculator",
};

function scaleTable() {
  return `<h2>4.0 grade scale used</h2>${table(["Letter", "Grade points"], Object.entries(GRADE_POINTS).map(([l, p]) => [l, p.toFixed(1)]))}`;
}

function body(t) {
  const related = t.related.map(p => `<a class="tv-card" href="${p}"><span class="tv-card-body"><span class="tv-card-title">${esc(NAMES[p] || OTHER[p])}</span></span></a>`).join("");
  const script = t.script || (t.gauge ? "/converters/gauge-ui.js" : "/calculators/everyday-ui.js");
  return `<!-- tv:tool -->
<section class="tv-page-hero tv-conv-hero"><div class="tv-conv-head"><h1>${esc(t.h1)}</h1><p class="tv-lead">${esc(t.intro)}</p></div>
${t.widget()}</section>
<div class="tv-conv-layout"><article class="tv-prose">
<h2>How it works</h2>
<div class="tv-formula">${t.formula.map(x => `<p>${esc(x)}</p>`).join("")}</div>
<p><strong>Worked example.</strong> ${esc(t.example())}</p>
${t.chart ? t.chart() : ""}${t.scale ? scaleTable() : ""}
${t.about.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join("\n")}
<h2>Frequently asked questions</h2>
${t.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n")}
</article>
<aside class="tv-conv-aside"><h2 class="tv-aside-h">Related tools</h2><div class="tv-related">${related}</div>
<a class="tv-aside-all" href="/${t.dir}/">All ${esc(HUBS[t.dir].toLowerCase())} →</a></aside></div>
<script type="module" src="${script}"></script>
<!-- /tv:tool -->`;
}

function head(t) {
  const url = `${SITE}/${t.dir}/${t.slug}`, title = `${t.title} | ToolVault`;
  const ld = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebApplication", "@id": `${url}#app`, name: t.h1, url, applicationCategory: "UtilitiesApplication", operatingSystem: "Any", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, description: t.description },
    { "@type": "WebPage", "@id": `${url}#page`, name: title, url, description: t.description, isPartOf: { "@type": "WebSite", name: "ToolVault", url: `${SITE}/` } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "ToolVault", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: HUBS[t.dir], item: `${SITE}/${t.dir}/` },
      { "@type": "ListItem", position: 3, name: t.h1, item: url }] }] };
  return `<!-- tv:tool-head -->
<title>${esc(title)}</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="description" content="${esc(t.description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${ROBOTS}">
<meta name="theme-color" content="#0b8f78">
<meta property="og:site_name" content="ToolVault">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(t.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(t.description)}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<!-- /tv:tool-head -->`;
}

const HEAD_RE = /<!-- tv:tool-head -->[\s\S]*?<!-- \/tv:tool-head -->/;
const BODY_RE = /<!-- tv:tool -->[\s\S]*?<!-- \/tv:tool -->/;

async function main() {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const t of TOOLS) {
    const file = join(ROOT, t.dir, `${t.slug}.html`);
    const exists = await access(file).then(() => true, () => false);
    const original = exists ? await readFile(file, "utf8") : "";
    const html = exists
      ? original.replace(HEAD_RE, () => head(t)).replace(BODY_RE, () => body(t))
      : `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n${head(t)}\n</head>\n<body>\n<main id="main" class="wrap">${body(t)}</main>\n</body>\n</html>\n`;
    if (html !== original) { stale++; if (!check) await writeFile(file, html); }
    console.log(`${t.dir}/${t.slug}.html`);
  }
  if (check && stale) { console.error(`${stale} tool page(s) out of date: run node scripts/tools.mjs`); process.exitCode = 1; }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
