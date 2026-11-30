// The close-up the camera dives into on the landing's third frame: a terminal bronchiole branching
// into alveolar ducts that end in grape-like clusters of alveoli, each wrapped in capillaries that
// run from blue (deoxygenated, arriving) to red (oxygenated, leaving).
//
// Healthy first; then the section gets `.is-cf` and CSS animates the CF state: thick yellow-green
// mucus fills the bronchiole, its passage narrows, plugs block the ducts and the alveoli dim.
// Drawn in an 800 × 600 box; the bronchiole enters at ENTRY.

export const ALV_SIZE = [800, 600];
export const ENTRY = [0, 300];          // where the bronchiole enters (matches the dive point in the chest)
export const PLUG_AT = [196, 300];      // the mucus plug the annotation points at

// Ducts from the end of the bronchiole to each cluster, and each cluster's centre.
const SPLIT = [330, 300];
const DUCTS = [
  { d: "M330 300C392 292 440 222 498 188", c: [540, 168] },
  { d: "M330 300C420 300 500 312 566 318", c: [612, 322] },
  { d: "M330 300C392 312 440 388 498 428", c: [540, 456] },
];
// A grape cluster: [dx, dy, r] around the cluster centre (the duct arrives from the left).
const GRAPES = [[0, 0, 38], [60, -20, 34], [52, 44, 35], [4, 66, 31], [-6, -64, 32], [104, 14, 29], [96, -58, 27], [92, 74, 26], [46, -96, 24], [44, 108, 24]];

const f = (v) => Math.round(v * 10) / 10;

// seeded randomness so the capillary network is the same on every load
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildAlveoli() {
  const rand = rng(11);
  const clusters = DUCTS.map((duct, k) => {
    const [cx, cy] = duct.c;
    const scale = k === 1 ? 1 : 0.92;
    const sacs = GRAPES.map(([dx, dy, r]) => [cx + dx * scale, cy + dy * scale, r * scale]);
    // capillaries: an irregular mesh of wavy strands across each sac, each a chord at a random angle
    const caps = sacs.map(([x, y, r]) => {
      let d = "";
      for (let n = 0; n < 6; n++) {
        const a = rand() * Math.PI;
        const off = (rand() - 0.5) * 1.3 * r;               // distance of the chord from the centre
        const half = Math.sqrt(Math.max(0, r * r - off * off)) * 0.96;
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        const [px, py] = [-uy * off, ux * off];
        const p0 = [x + px - ux * half, y + py - uy * half];
        const p1 = [x + px + ux * half, y + py + uy * half];
        const j = () => (rand() - 0.5) * r * 0.55;
        d += `M${f(p0[0])} ${f(p0[1])}C${f(p0[0] + ux * half * 0.7 + j())} ${f(p0[1] + uy * half * 0.7 + j())} ${f(p1[0] - ux * half * 0.7 + j())} ${f(p1[1] - uy * half * 0.7 + j())} ${f(p1[0])} ${f(p1[1])}`;
      }
      return d;
    }).join("");
    // biggest sacs drawn last so they sit in front
    const order = [...sacs].sort((a, b) => a[2] - b[2]);
    return `
      <g class="cluster" style="--k:${k}">
        ${order.map(([x, y, r]) => `<circle class="sac" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`).join("")}
        <path class="capillaries" d="${caps}"/>
        ${order.map(([x, y, r]) => `<ellipse class="sac-gloss" cx="${f(x - r * 0.32)}" cy="${f(y - r * 0.36)}" rx="${f(r * 0.34)}" ry="${f(r * 0.22)}" transform="rotate(-28 ${f(x - r * 0.32)} ${f(y - r * 0.36)})"/>`).join("")}
        <g class="sac-dim">${order.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`).join("")}</g>
      </g>`;
  });

  const tube = "M10 300C100 294 210 306 330 300";
  return `
    <svg class="alveoli-svg" viewBox="0 0 ${ALV_SIZE[0]} ${ALV_SIZE[1]}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="al-sac" cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" style="stop-color:var(--tissue-50)"/><stop offset="0.45" style="stop-color:var(--tissue-100)"/>
          <stop offset="0.8" style="stop-color:var(--tissue-200)"/><stop offset="1" style="stop-color:var(--tissue-300)"/>
        </radialGradient>
        <linearGradient id="al-cap" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style="stop-color:var(--vein)"/><stop offset="0.5" style="stop-color:var(--vein-400)"/>
          <stop offset="0.62" style="stop-color:var(--artery-300)"/><stop offset="1" style="stop-color:var(--artery)"/>
        </linearGradient>
        <linearGradient id="al-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style="stop-color:var(--tissue-300)"/><stop offset="0.5" style="stop-color:var(--tissue-200)"/><stop offset="1" style="stop-color:var(--tissue-400)"/>
        </linearGradient>
        <radialGradient id="al-mucus" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" style="stop-color:#d9d98a"/><stop offset="0.55" style="stop-color:var(--mucus)"/><stop offset="1" style="stop-color:var(--mucus-deep)"/>
        </radialGradient>
        <radialGradient id="al-gloss" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color:#fff;stop-opacity:.9"/><stop offset="1" style="stop-color:#fff;stop-opacity:0"/></radialGradient>
        <!-- the bronchiole emerges from the left instead of ending in a rounded cap -->
        <linearGradient id="al-fade-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style="stop-color:#fff;stop-opacity:0"/><stop offset="0.16" style="stop-color:#fff;stop-opacity:1"/>
        </linearGradient>
        <mask id="al-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${ALV_SIZE[0]}" height="${ALV_SIZE[1]}">
          <rect width="${ALV_SIZE[0]}" height="${ALV_SIZE[1]}" fill="url(#al-fade-g)"/>
        </mask>
      </defs>
      <g class="airway" mask="url(#al-fade)">
        <path class="wall-edge" d="${tube}"/>${DUCTS.map((d) => `<path class="wall-edge duct" d="${d.d}"/>`).join("")}
        <path class="wall" d="${tube}"/>${DUCTS.map((d) => `<path class="wall duct" d="${d.d}"/>`).join("")}
        <path class="muscle" d="${tube}"/>
        <path class="lumen" d="${tube}"/>${DUCTS.map((d) => `<path class="lumen duct" d="${d.d}"/>`).join("")}
      </g>
      ${clusters.join("")}
      <g class="mucus">
        <path class="plug" d="M40 300C40 284 70 280 96 284C130 288 150 278 182 282C214 286 240 280 266 286C296 292 312 292 318 300C312 308 296 310 266 314C240 320 214 314 182 318C150 322 130 312 96 316C70 320 40 316 40 300Z"/>
        <circle class="blob" cx="${SPLIT[0] + 22}" cy="292" r="12" style="--i:0"/>
        <circle class="blob" cx="440" cy="236" r="9" style="--i:1"/>
        <circle class="blob" cx="470" cy="310" r="10" style="--i:2"/>
        <circle class="blob" cx="438" cy="384" r="9" style="--i:3"/>
      </g>
      <g class="notes">
        <g class="note note-healthy">
          <path d="M520 46H330M520 46L536 96"/>
          <text x="334" y="36">Alveoli: air sacs wrapped in capillaries</text>
        </g>
        <g class="note note-cf">
          <path d="M${PLUG_AT[0]} ${PLUG_AT[1] + 22}V470H260"/>
          <text x="268" y="476">Mucus narrows the airway</text>
        </g>
      </g>
    </svg>`;
}
