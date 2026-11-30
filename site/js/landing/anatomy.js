// The landing page's chest, drawn as six stacked SVG layers in one 600 × 800 coordinate space
// (front view, so the person's RIGHT lung is on the viewer's LEFT).
//
//   body       head, neck and torso: matte clay-white with soft shading
//   diaphragm  the dome under the lungs (right side higher, over the liver)
//   trachea    trachea with C-shaped cartilage rings, carina, both main bronchi
//   heart      heart + great vessels; sits behind the left lung, showing through the cardiac notch
//   lungs      right lung (3 lobes, horizontal + oblique fissures), left lung (2 lobes, cardiac
//              notch, lingula), pulmonary vessels and a recursively generated bronchial tree
//   bones      clavicles, sternum and ribs at low opacity (they lie in front of the lungs)
//
// Colour: pulmonary ARTERIES carry deoxygenated blood from the heart to the lungs → blue.
// Pulmonary VEINS carry oxygenated blood back to the heart → red. (The opposite of the rest of
// the body, where arteries are red.) Everything is coloured with CSS variables (css/landing.css).
//
// The bronchial and vessel trees are generated once, recursively, with a seeded random number
// generator (same drawing every load), and merged into ONE path per branching level, so the whole
// scene stays at roughly a hundred SVG elements.

export const SIZE = [600, 800];

// ---- outlines (art units)
export const LUNG = {
  // the person's right lung, on the viewer's left: apex above the clavicle, deep costophrenic angle
  right: "M236 232C262 232 280 256 284 290C288 330 290 380 288 430C287 480 284 520 278 548C262 552 242 544 222 546C196 550 170 566 146 596C136 540 134 450 146 360C158 290 196 234 236 232Z",
  // the person's left lung: narrower, with the cardiac notch and the lingula below it
  left: "M366 234C404 236 440 286 452 352C464 430 466 520 458 600C434 572 406 560 384 562C372 563 362 560 354 552C346 542 350 528 360 516C368 500 360 470 340 456C326 446 318 430 318 410C316 370 316 320 320 290C326 258 342 234 366 234Z",
};
// Fissures and the lobe regions they cut (regions are clipped to their lung).
const FISSURE = {
  horizontal: "M152 432C195 412 245 404 288 395",     // right lung: upper | middle
  obliqueR: "M150 440C180 470 214 510 240 551",        // right lung: middle/upper | lower
  obliqueL: "M454 372C430 430 402 500 376 562",        // left lung: upper (+ lingula) | lower
};
export const LOBES = {
  rul: { side: "right", name: "Right upper lobe", d: "M100 180H300V395C245 404 195 412 152 432L100 438Z" },
  rml: { side: "right", name: "Right middle lobe", d: "M300 395C245 404 195 412 152 432C180 470 214 510 240 551L300 620Z" },
  rll: { side: "right", name: "Right lower lobe", d: "M152 432C180 470 214 510 240 551L240 660H100V438Z" },
  lul: { side: "left", name: "Left upper lobe", d: "M300 180H520V372H454C430 430 402 500 376 562L300 620Z" },
  lll: { side: "left", name: "Left lower lobe", d: "M454 372H520V660H376V562C402 500 430 430 454 372Z" },
};
// Centre of each lobe, for labels and the story connectors.
export const LOBE_AT = { rul: [214, 320], rml: [252, 470], rll: [176, 520], lul: [392, 330], lll: [428, 520] };

export const TRACHEA = { top: 186, carina: [300, 362] };
// A terminal bronchiole the camera dives into on the alveoli frame (right lower lobe).
export const BRONCHIOLE_AT = [184, 532];

// ---- seeded randomness, so the generated trees are identical on every load
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Point-in-lung tests, using the same outlines.
function insideTest() {
  const ctx = document.createElement("canvas").getContext("2d");
  const paths = { right: new Path2D(LUNG.right), left: new Path2D(LUNG.left) };
  return (side, x, y) => ctx.isPointInPath(paths[side], x, y);
}

const f = (v) => Math.round(v * 10) / 10;
const rad = (deg) => (deg * Math.PI) / 180;

// Grows a branching tree from each root and returns one path string per generation.
// Each split makes a longer "main" child that keeps closer to the parent's direction and a shorter,
// more angled side child, which is how airways and vessels branch. Branches stop at the lung edge.
// `beside` (optional) also emits a parallel track offset to one side: the artery that runs with
// each bronchus.
function growTree(roots, { seed, depth, inside, spread = [22, 36], shrink = [0.82, 0.7], beside }) {
  const rand = rng(seed);
  const levels = Array.from({ length: depth + 1 }, () => []);
  const besideLevels = beside ? Array.from({ length: depth + 1 }, () => []) : null;
  const tips = [];

  function grow(side, x, y, ang, len, w, level) {
    let x2 = x + Math.cos(rad(ang)) * len;
    let y2 = y + Math.sin(rad(ang)) * len;
    if (!inside(side, x2, y2)) {
      len *= 0.5;
      x2 = x + Math.cos(rad(ang)) * len;
      y2 = y + Math.sin(rad(ang)) * len;
      if (!inside(side, x2, y2) || len < 3) { tips.push([x, y, side]); return; }
    }
    // a gentle bend: control point pushed sideways from the segment's midpoint
    const bend = (rand() - 0.5) * len * 0.35;
    const nx = -Math.sin(rad(ang));
    const ny = Math.cos(rad(ang));
    const cx = (x + x2) / 2 + nx * bend;
    const cy = (y + y2) / 2 + ny * bend;
    levels[level].push(`M${f(x)} ${f(y)}Q${f(cx)} ${f(cy)} ${f(x2)} ${f(y2)}`);
    if (beside) {
      const o = w * 0.75 + beside.gap;
      besideLevels[level].push(`M${f(x + nx * o)} ${f(y + ny * o)}Q${f(cx + nx * o)} ${f(cy + ny * o)} ${f(x2 + nx * o)} ${f(y2 + ny * o)}`);
    }
    if (level === depth) { tips.push([x2, y2, side]); return; }
    const s = spread[0] + rand() * (spread[1] - spread[0]);
    const flip = rand() < 0.5 ? 1 : -1;
    grow(side, x2, y2, ang + flip * s * 0.45, len * shrink[0], w * 0.74, level + 1);    // main
    grow(side, x2, y2, ang - flip * s * 1.1, len * shrink[1], w * 0.66, level + 1);     // side
  }
  for (const r of roots) grow(r.side, r.x, r.y, r.ang, r.len, r.w, 0);
  return { levels: levels.map((l) => l.join("")), beside: besideLevels?.map((l) => l.join("")), tips };
}

// Lobar bronchi (angles in degrees, 0 = viewer's right, 90 = down).
const BRONCHUS_ROOTS = [
  { side: "right", x: 268, y: 400, ang: 222, len: 30, w: 7 },    // right upper lobe
  { side: "right", x: 262, y: 428, ang: 168, len: 26, w: 6 },    // right middle lobe
  { side: "right", x: 262, y: 428, ang: 108, len: 36, w: 7.5 },  // right lower lobe
  { side: "left", x: 338, y: 394, ang: 318, len: 30, w: 6.5 },   // left upper lobe
  { side: "left", x: 342, y: 404, ang: 96, len: 24, w: 5 },      // lingula
  { side: "left", x: 344, y: 404, ang: 52, len: 38, w: 7.5 },    // left lower lobe
];
// Pulmonary veins leave each lung low at the hilum and drain to the left atrium.
const VEIN_ROOTS = [
  { side: "right", x: 280, y: 436, ang: 200, len: 28, w: 4 },
  { side: "right", x: 280, y: 452, ang: 140, len: 32, w: 4.5 },
  { side: "left", x: 326, y: 430, ang: 335, len: 26, w: 4 },
  { side: "left", x: 330, y: 446, ang: 40, len: 30, w: 4.5 },
];
const WIDTHS = [6.2, 4.6, 3.4, 2.5, 1.8, 1.25, 0.9, 0.6];   // airway stroke width per generation

const gradient = (id, stops, attrs) =>
  `<${attrs.r ? "radialGradient" : "linearGradient"} id="${id}" ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}>` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" style="stop-color:${c};stop-opacity:${a}"/>`).join("") +
  `</${attrs.r ? "radialGradient" : "linearGradient"}>`;

const svg = (cls, defs, body) =>
  `<svg class="layer-svg" viewBox="0 0 ${SIZE[0]} ${SIZE[1]}" width="${SIZE[0]}" height="${SIZE[1]}" aria-hidden="true" focusable="false"><defs>${defs}</defs><g class="${cls}">${body}</g></svg>`;

// Returns { layers: {name: svgMarkup}, tips } ; tips are the bronchial tree's end points.
export function buildAnatomy() {
  const inside = insideTest();
  const airways = growTree(BRONCHUS_ROOTS, { seed: 7, depth: 7, inside, beside: { gap: 1.2 } });
  const veins = growTree(VEIN_ROOTS, { seed: 31, depth: 7, inside, spread: [26, 44], shrink: [0.8, 0.72] });
  const layers = {};

  // ---- body: clay-white, lit from the upper left; the torso fades out at the bottom edge
  layers.body = svg("body",
    gradient("an-skin", [[0, "#ffffff"], [0.55, "#f6f2ef"], [1, "#e3dcd7"]], { r: "0.75", cx: "0.38", cy: "0.3", fx: "0.34", fy: "0.24" }) +
    gradient("an-torso", [[0, "#fdfbfa"], [0.6, "#f1ece8"], [1, "#e2dad4"]], { r: "0.8", cx: "0.42", cy: "0.18" }) +
    gradient("an-fade", [[0, "#fff", 1], [0.78, "#fff", 1], [1, "#fff", 0]], { x1: "0", y1: "0", x2: "0", y2: "1" }) +
    `<mask id="an-fade-mask"><rect width="600" height="800" fill="url(#an-fade)"/></mask>`,
    `<g mask="url(#an-fade-mask)">
      <path class="torso" fill="url(#an-torso)" d="M262 244C230 262 190 270 150 280C112 290 92 318 88 360C84 410 96 470 112 540C124 600 132 680 136 800H464C468 680 476 600 488 540C504 470 516 410 512 360C508 318 488 290 450 280C410 270 370 262 338 244Z"/>
      <path class="contour" d="M300 300V560M176 300C210 330 262 338 296 326M424 300C390 330 338 338 304 326M150 300C140 360 142 440 156 520M450 300C460 360 458 440 444 520"/>
      <path class="neck" fill="url(#an-skin)" d="M272 178C272 215 268 236 252 250C282 258 318 258 348 250C332 236 328 215 328 178Z"/>
      <path class="contour" d="M282 214C286 232 292 244 300 250M318 214C314 232 308 244 300 250"/>
    </g>
    <ellipse class="ear" cx="238" cy="118" rx="7" ry="16"/><ellipse class="ear" cx="362" cy="118" rx="7" ry="16"/>
    <path class="head" fill="url(#an-skin)" d="M300 40C338 40 362 70 362 112C362 140 356 160 346 176C334 194 318 204 300 204C282 204 266 194 254 176C244 160 238 140 238 112C238 70 262 40 300 40Z"/>
    <path class="contour" d="M276 196C286 202 314 202 324 196"/>`);

  // ---- diaphragm: muscle dome, higher on the right (viewer's left) over the liver
  layers.diaphragm = svg("diaphragm",
    gradient("an-dia", [[0, "var(--tissue-300)", 0.5], [0.3, "var(--tissue-200)", 0.18], [0.6, "var(--tissue-100)", 0]], { x1: "0", y1: "0", x2: "0", y2: "1" }),
    `<path class="dia-fill" fill="url(#an-dia)" d="M128 612C160 566 206 540 248 546C276 550 290 566 300 566C312 566 326 554 356 552C400 548 440 570 472 616L472 660H128Z"/>
     <path class="dia-edge" d="M128 612C160 566 206 540 248 546C276 550 290 566 300 566C312 566 326 554 356 552C400 548 440 570 472 616"/>`);

  // ---- trachea: C-shaped cartilage rings (open at the back, so drawn as arcs), splitting at the carina
  const rings = [];
  for (let y = TRACHEA.top + 8; y < TRACHEA.carina[1] - 6; y += 8.5) rings.push(`M289 ${f(y)}Q300 ${f(y + 3.5)} 311 ${f(y)}`);
  layers.trachea = svg("trachea",
    gradient("an-airway", [[0, "#f3dcd6"], [0.5, "#fff7f4"], [1, "#e6c3bb"]], { x1: "0", y1: "0", x2: "1", y2: "0" }),
    `<path class="tube" fill="url(#an-airway)" d="M288 ${TRACHEA.top}H312V352C316 360 326 372 340 388L334 398C320 384 308 372 300 368C292 374 282 388 274 402L264 394C276 376 284 362 288 352Z"/>
     <path class="rings" d="${rings.join("")}M291 354Q298 362 296 368M309 354Q302 362 304 368"/>
     <path class="tube-edge" d="M288 ${TRACHEA.top}V352C284 362 276 376 264 394M312 ${TRACHEA.top}V352C316 360 326 372 340 388"/>`);

  // ---- heart and great vessels. Blue = deoxygenated (venae cavae, pulmonary trunk/arteries),
  //      red = oxygenated (aorta, pulmonary veins).
  layers.heart = svg("heart",
    gradient("an-heart", [[0, "#e0727a"], [0.45, "#c23a46"], [1, "#7e1622"]], { r: "0.8", cx: "0.35", cy: "0.3" }) +
    gradient("an-oxy", [[0, "var(--artery-300)"], [1, "var(--artery)"]], { x1: "0", y1: "0", x2: "1", y2: "0" }) +
    gradient("an-deoxy", [[0, "var(--vein-400)"], [1, "var(--vein)"]], { x1: "0", y1: "0", x2: "1", y2: "0" }),
    `<path class="vessel deoxy" d="M282 404V336" stroke-width="15"/>
     <path class="vessel oxy" d="M310 412C308 380 304 350 312 338C324 320 346 322 352 340C356 356 352 380 350 420" stroke-width="17"/>
     <path class="vessel deoxy" d="M330 424C326 404 322 392 318 386M318 386C300 386 286 392 274 400M318 386C330 382 338 386 342 394" stroke-width="11"/>
     <path class="vessel oxy thin" d="M278 436C288 438 296 442 302 446M278 452C288 452 296 452 302 452M330 430C320 434 314 440 310 446M332 446C322 448 316 450 310 452" stroke-width="5"/>
     <path class="heart-shape" fill="url(#an-heart)" d="M296 404C330 394 374 412 392 452C404 482 404 520 390 542C362 554 320 550 290 534C270 522 262 492 266 462C268 432 278 410 296 404Z"/>
     <path class="heart-detail" d="M330 410C346 440 362 480 376 538M300 420C292 450 290 490 298 530"/>
     <ellipse class="sheen" cx="314" cy="432" rx="18" ry="8" transform="rotate(-24 314 432)"/>`);

  // ---- lungs
  const lungDefs =
    gradient("an-lung-r", [[0, "var(--tissue-50)"], [0.35, "var(--tissue-100)"], [0.7, "var(--tissue-200)"], [1, "var(--tissue-300)"]], { r: "0.85", cx: "0.42", cy: "0.32", fx: "0.36", fy: "0.26" }) +
    gradient("an-lung-l", [[0, "var(--tissue-50)"], [0.35, "var(--tissue-100)"], [0.7, "var(--tissue-200)"], [1, "var(--tissue-300)"]], { r: "0.85", cx: "0.58", cy: "0.32", fx: "0.62", fy: "0.26" }) +
    gradient("an-depth", [[0, "var(--tissue-600)", 0], [0.65, "var(--tissue-600)", 0.05], [1, "var(--tissue-600)", 0.38]], { r: "0.62", cx: "0.5", cy: "0.45" }) +
    gradient("an-gloss", [[0, "#fff", 0.85], [1, "#fff", 0]], { r: "0.5", cx: "0.5", cy: "0.5" }) +
    `<clipPath id="an-clip-r"><path d="${LUNG.right}"/></clipPath><clipPath id="an-clip-l"><path d="${LUNG.left}"/></clipPath>` +
    // inner shadow: a blurred dark rim kept inside each lung (static, so the blur is computed once)
    `<filter id="an-inner" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>`;
  const lungBody = (side, clip, grad) => `
    <g class="lung lung-${side}">
      <path class="lung-fill" fill="url(#${grad})" d="${LUNG[side]}"/>
      <path class="lung-depth" fill="url(#an-depth)" d="${LUNG[side]}"/>
      <g clip-path="url(#${clip})">
        <path class="lung-rim" d="${LUNG[side]}" filter="url(#an-inner)"/>
        ${Object.entries(LOBES).filter(([, l]) => l.side === side).map(([k, l]) => `<path class="lobe" data-lobe="${k}" d="${l.d}"/>`).join("")}
      </g>
      <path class="lung-edge" d="${LUNG[side]}"/>
    </g>`;
  const levelPaths = (cls, list, widths) => list.map((d, i) => d && `<path class="${cls} g${i}" d="${d}" stroke-width="${widths[i]}"/>`).join("");
  layers.lungs = svg("lungs", lungDefs, `
    ${lungBody("right", "an-clip-r", "an-lung-r")}
    ${lungBody("left", "an-clip-l", "an-lung-l")}
    <g class="fissures">
      <path d="${FISSURE.horizontal}" clip-path="url(#an-clip-r)"/>
      <path d="${FISSURE.obliqueR}" clip-path="url(#an-clip-r)"/>
      <path d="${FISSURE.obliqueL}" clip-path="url(#an-clip-l)"/>
    </g>
    <g class="vessels veins">${levelPaths("v", veins.levels, WIDTHS.map((w) => w * 0.62))}</g>
    <g class="vessels arteries">${levelPaths("a", airways.beside, WIDTHS.map((w) => w * 0.55))}</g>
    <g class="airways">
      ${levelPaths("aw-out", airways.levels, WIDTHS.map((w) => w + 1.1))}
      ${levelPaths("aw-in", airways.levels, WIDTHS.map((w) => w * 0.55))}
    </g>
    <g class="flow">
      <path class="flow-a" d="${airways.beside.slice(0, 4).join("")}"/>
      <path class="flow-v" d="${veins.levels.slice(0, 4).join("")}"/>
    </g>
    <g class="gloss">
      <ellipse cx="206" cy="300" rx="30" ry="62" fill="url(#an-gloss)" transform="rotate(14 206 300)"/>
      <ellipse cx="396" cy="300" rx="26" ry="58" fill="url(#an-gloss)" transform="rotate(-14 396 300)"/>
      <ellipse cx="170" cy="470" rx="10" ry="34" fill="url(#an-gloss)" transform="rotate(8 170 470)"/>
      <ellipse cx="438" cy="470" rx="9" ry="30" fill="url(#an-gloss)" transform="rotate(-8 438 470)"/>
    </g>`);

  // ---- bones: clavicles, sternum, ribs (and their costal cartilage) at low opacity
  const RIB_W = [96, 118, 136, 150, 160, 166, 168, 166, 160, 150];
  const ribs = [];
  const cart = [];
  for (let i = 0; i < 10; i++) {
    const ys = 286 + i * 24;
    const hw = RIB_W[i];
    const yl = ys + 26 + i * 3;
    for (const dir of [-1, 1]) {
      // lower ribs join the costal margin further from the sternum
      const sx = 300 + dir * (i < 6 ? 12 : 12 + (i - 5) * 22);
      const sy = i < 6 ? ys : ys + (i - 5) * 6;
      const cx = 300 + dir * (hw * 0.45);
      cart.push(`M${sx} ${sy}Q${f(300 + dir * hw * 0.28)} ${f(sy + 2)} ${f(cx)} ${f(ys + 8)}`);
      ribs.push(`M${f(cx)} ${f(ys + 8)}C${f(300 + dir * hw * 0.8)} ${f(ys + 12)} ${f(300 + dir * hw)} ${f(yl - 10)} ${f(300 + dir * hw)} ${f(yl + 4)}C${f(300 + dir * (hw - 2))} ${f(yl + 18)} ${f(300 + dir * (hw - 12))} ${f(yl + 30)} ${f(300 + dir * (hw - 22))} ${f(yl + 36)}`);
    }
  }
  layers.bones = svg("bones", "",
    `<path class="rib" d="${ribs.join("")}"/>
     <path class="cartilage" d="${cart.join("")}"/>
     <path class="sternum" d="M288 266H312L315 300L309 305V470L300 498L291 470V305L285 300Z"/>
     <path class="clavicle" d="M290 262C262 256 238 270 212 268C190 266 170 256 148 262M310 262C338 256 362 270 388 268C410 266 430 256 452 262"/>`);

  return { layers, tips: airways.tips };
}
