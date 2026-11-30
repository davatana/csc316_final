// Landing page (top of the Storyboard tab). Four frames, one per scroll step:
//   0  the person (title)          1  the camera moves into the chest: lungs, heart, airways, vessels
//   2  it dives into a bronchiole: alveoli, healthy, then CF mucus builds up (on a short timer)
//   3  it pulls back to the lungs, with the four story bubbles around them
// landing/anatomy.js draws the chest as stacked SVG layers and landing/alveoli.js the close-up; this file
// moves a camera over them and works out where everything sits in each frame. css/landing.css holds the looks.
import { onResize, scrollSteps, prefersReducedMotion } from "./lib.js";
import { buildAnatomy, LOBE_AT, TRACHEA, BRONCHIOLE_AT } from "./landing/anatomy.js";
import { buildAlveoli, ALV_SIZE, ENTRY, PLUG_AT } from "./landing/alveoli.js";

// ---- the four story bubbles in the last frame, in reading order: top-left, top-right, bottom-left, bottom-right.
// Edit titles and subtitles here. `target` is the tab a bubble opens; `accent` is that story's colour token;
// `lobe` is the region of the lungs its connector runs to (and that lights up on hover).
export const STORIES = [
  { title: "Story 1", subtitle: "Longer lives", target: "survival", accent: "--story-1", lobe: "rul" },
  { title: "Story 2", subtitle: "Two copies, one drug", target: "genes", accent: "--story-2", lobe: "lul" },
  { title: "Story 3", subtitle: "Him & her", target: "gap", accent: "--story-3", lobe: "rll" },
  { title: "Story 4", subtitle: "Around the world", target: "world", accent: "--story-4", lobe: "lll" },
];
const LAST = 3;                     // index of the stories frame
const CF_DELAY = 1700;              // ms of healthy alveoli before the CF state starts

// ---- framing, in art units (anatomy.js draws the chest in a 600 × 800 space)
const LC = [300, 410];                    // centre of the pair of lungs; every frame is placed around this point
const LUNG_W = 330;                       // width of the pair of lungs
const LUNG_TOP = LC[1] - 232;             // lung apex above LC
const LUNG_DOWN = 600 - LC[1];            // lung bases below LC
const TRACHEA_UP = LC[1] - TRACHEA.top;   // top of the trachea above LC
const SIL = { top: 40, bottom: 800, width: 430 };   // head top to the bottom edge, shoulder width
const LAYERS = ["body", "diaphragm", "trachea", "heart", "lungs", "bones"];   // back to front
// Cursor parallax: how far each layer drifts (screen px at full pointer offset). Nearer layers move more.
const DEPTH = { body: -3, diaphragm: 1, trachea: 2, heart: 2.5, lungs: 4, bones: 6 };

// Small anatomy labels on the lungs frame: [text, art point, side the text sits on].
const LABELS = [
  ["Trachea", [300, 250], "right"],
  ["Right lung · 3 lobes", [176, 300], "left"],
  ["Left lung · 2 lobes", [440, 300], "right"],
  ["Heart, behind the cardiac notch", [356, 500], "right"],
];

// A frame places LC at (cx, cy) px and draws s px per art unit. project() says where an art point lands.
const project = (f, [x, y]) => [f.cx + f.s * (x - LC[0]), f.cy + f.s * (y - LC[1])];
const zoomTransform = (f) => `translate(${f.cx}px, ${f.cy}px) scale(${f.s}) translate(${-LC[0]}px, ${-LC[1]}px)`;
// The frame that puts art point p at screen point t with scale s.
const frameAt = (p, t, s) => ({ cx: t[0] - s * (p[0] - LC[0]), cy: t[1] - s * (p[1] - LC[1]), s });

const escape = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// onSelect(target) is called when a story bubble is chosen.
export function initLanding(root, { onSelect }) {
  const section = root.querySelector(".landing");
  const stage = section.querySelector(".landing-stage");
  const { layers } = buildAnatomy();
  stage.insertAdjacentHTML("afterbegin", `
    <div class="scene" aria-hidden="true">
      ${LAYERS.map((name) => `<div class="layer layer-${name}" style="--depth:${DEPTH[name]}">${layers[name]}</div>`).join("")}
    </div>
    <div class="alveoli" aria-hidden="true">${buildAlveoli()}</div>
    <div class="landing-labels" aria-hidden="true">
      ${LABELS.map(([text, , side]) => `<span class="a-label is-${side}">${escape(text)}</span>`).join("")}
    </div>
    <svg class="landing-links" aria-hidden="true" focusable="false">
      ${STORIES.map((st, i) => `<g class="conn-pair" style="--i:${i};--b-accent:var(${st.accent})"><path class="conn-glow" pathLength="1"/><path class="conn" pathLength="1"/></g>`).join("")}
      <path class="leader" pathLength="1"/>
      <circle class="leader-dot" r="4"/>
    </svg>`);
  stage.insertAdjacentHTML("beforeend", `
    <nav class="landing-stories" aria-label="Stories">
      ${STORIES.map((st, i) => `
        <a class="story-bubble" href="#${st.target}" data-target="${st.target}" data-lobe="${st.lobe}"
           style="--i:${i};--b-accent:var(${st.accent})" aria-label="${escape(`${st.title}: ${st.subtitle}`)}">
          <span class="b-title">${escape(st.title)}</span><span class="b-sub">${escape(st.subtitle)}</span>
        </a>`).join("")}
    </nav>`);

  const scene = stage.querySelector(".scene");
  const alveoli = stage.querySelector(".alveoli");
  const caps = [...stage.querySelectorAll(".landing-cap")];
  const labels = [...stage.querySelectorAll(".a-label")];
  const bubbles = [...stage.querySelectorAll(".story-bubble")];
  const conns = [...stage.querySelectorAll(".conn-pair")];
  const lobes = new Map([...stage.querySelectorAll(".lobe")].map((el) => [el.dataset.lobe, el]));
  const leader = stage.querySelector(".leader");
  const leaderDot = stage.querySelector(".leader-dot");
  bubbles.forEach((b, i) => {
    b.addEventListener("click", (event) => {
      event.preventDefault();
      onSelect(b.dataset.target);
    });
    // Hovering or focusing a bubble lights up its lobe (in the story's colour) and its connector.
    const lobe = lobes.get(b.dataset.lobe);
    const on = () => { lobe.style.fill = `var(${STORIES[i].accent})`; lobe.classList.add("is-hl"); conns[i].classList.add("is-hl"); };
    const off = () => { lobe.classList.remove("is-hl"); conns[i].classList.remove("is-hl"); };
    b.addEventListener("pointerenter", on);
    b.addEventListener("pointerleave", off);
    b.addEventListener("focus", on);
    b.addEventListener("blur", off);
  });

  let frames = [];
  let frame = 0;
  let cfTimer = 0;
  let focusStories = false;   // set by "Skip to the stories": focus the first bubble once the stories are up

  // Puts a caption at a box ({left, top | bottom, width}); `side` centres it vertically on `top`.
  function place(cap, box) {
    cap.style.left = `${box.left}px`;
    cap.style.width = `${box.width}px`;
    cap.style.top = box.top != null ? `${box.top}px` : "";
    cap.style.bottom = box.bottom != null ? `${box.bottom}px` : "";
    cap.classList.toggle("is-side", !!box.side);
    cap.classList.toggle("is-center", !!box.center);
  }
  const heightAt = (cap, width) => { cap.style.width = `${width}px`; return cap.offsetHeight; };

  // Works out every frame for the stage's current size. Wide screens put the text beside the art;
  // narrow or tall ones stack the text under it.
  function layout() {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    if (!W || !H) return;
    // A resize jumps straight to the new layout instead of animating to it.
    section.classList.add("is-instant");
    requestAnimationFrame(() => requestAnimationFrame(() => section.classList.remove("is-instant")));
    const pad = Math.max(16, Math.min(W * 0.06, 72));

    const u0 = Math.min((H * 0.96) / (SIL.bottom - SIL.top), (W * 0.46) / SIL.width);
    const wide0 = { cx: W * 0.66, cy: H - (SIL.bottom - LC[1]) * u0, s: u0 };
    const cap0W = Math.min(440, wide0.cx - (SIL.width / 2) * u0 - pad - 40);
    const portrait = W < 640 || cap0W < 280;
    section.classList.toggle("is-portrait", portrait);
    let alvBox;   // where the alveoli close-up sits: {left, top, width, height}

    if (!portrait) {
      // 0: the person rises from the bottom edge, title on the left
      frames[0] = wide0;
      place(caps[0], { left: pad, top: H / 2, width: cap0W, side: true });
      // 1: into the chest: the lungs fill the right of the screen, the explanation on the left
      const s1 = Math.min((H * 0.88) / (LUNG_TOP + LUNG_DOWN), (W * 0.44) / LUNG_W);
      frames[1] = { cx: W * 0.64, cy: H * 0.5 + ((LUNG_TOP - LUNG_DOWN) / 2) * s1, s: s1 };
      const cap1W = Math.min(400, frames[1].cx - (LUNG_W / 2) * s1 - pad - 56);
      place(caps[1], { left: pad, top: H / 2, width: cap1W, side: true });
      // 2: the close-up fills the right of the screen; the caption sits on the left
      const cap2W = Math.min(400, W * 0.34 - pad);
      alvBox = { left: pad + cap2W + 24, top: 0, width: W - (pad + cap2W + 24) - 8, height: H };
      place(caps[2], { left: pad, top: H / 2, width: cap2W, side: true });
      // 3: lungs a little smaller and centred under the heading, the stories at the four corners
      const cap3W = Math.min(380, W - 2 * pad);
      const h3 = heightAt(caps[3], cap3W);
      const d = Math.max(112, Math.min(H * 0.2, 168));
      let lw = Math.min(H * 0.4, W * 0.26);
      let cy;
      // Shrink the lungs until the heading (above the trachea) and the bottom bubbles both fit.
      for (let k = 0; k < 8; k++) {
        cy = Math.max(H * 0.58, 12 + h3 + 12 + TRACHEA_UP * (lw / LUNG_W));
        if (cy + lw * 0.3 + d / 2 <= H - 12) break;
        lw *= 0.9;
      }
      frames[3] = { cx: W / 2, cy, s: lw / LUNG_W };
      place(caps[3], { left: (W - cap3W) / 2, top: cy - TRACHEA_UP * frames[3].s - 12 - h3, width: cap3W, center: true });
      const dx = lw / 2 + d / 2 + Math.max(28, lw * 0.22);
      const dy = lw * 0.3;
      placeStories(d, (i) => [frames[3].cx + (i % 2 ? dx : -dx), frames[3].cy + (i < 2 ? -dy : dy)]);
    } else {
      const capW = W - 32;
      // 0: the person at the top (fading out at the waist), title underneath
      const h0 = heightAt(caps[0], capW);
      const shown = 560 - SIL.top;   // head to lower chest; the torso fades out below
      const u = Math.min((H - h0 - 40) / shown, (W - 32) / SIL.width);
      frames[0] = { cx: W / 2, cy: 12 + (LC[1] - SIL.top) * u, s: u };
      place(caps[0], { left: 16, top: 12 + shown * u + 8, width: capW });
      // 1: the lungs at the top, the explanation underneath
      const h1 = heightAt(caps[1], capW);
      const s1 = Math.min((W * 0.86) / LUNG_W, (H - h1 - 56) / (LUNG_TOP + LUNG_DOWN));
      frames[1] = { cx: W / 2, cy: 16 + LUNG_TOP * s1, s: s1 };
      place(caps[1], { left: 16, top: frames[1].cy + LUNG_DOWN * s1 + 24, width: capW });
      // 2: the close-up at the top, the caption underneath
      const h2 = heightAt(caps[2], capW);
      const alvH = Math.min(H - h2 - 32, W * 0.9);
      alvBox = { left: 0, top: 8, width: W, height: alvH };
      place(caps[2], { left: 16, top: alvH + 16, width: capW });
      // 3: heading at the top, lungs under it, the stories in a 2 × 2 grid below the lungs
      const h3 = heightAt(caps[3], capW);
      const top = 12 + h3 + 12;
      const room = H - top - 16;
      const tall = (TRACHEA_UP + LUNG_DOWN) / LUNG_W;      // trachea top to lung base, per unit of lung width
      let d = Math.min((W - 48) / 2, 150);
      let lw = Math.min(W * 0.42, (room - 2 * d - 28) / tall);
      if (lw < W * 0.24) { lw = W * 0.24; d = Math.max(84, (room - lw * tall - 28) / 2); }
      const s3 = lw / LUNG_W;
      frames[3] = { cx: W / 2, cy: top + TRACHEA_UP * s3, s: s3 };   // trachea clear of the heading
      place(caps[3], { left: 16, top: 12, width: capW, center: true });
      const row1 = frames[3].cy + LUNG_DOWN * s3 + 16 + d / 2;
      placeStories(d, (i) => [W / 2 + (i % 2 ? 1 : -1) * (d / 2 + 6), row1 + (i < 2 ? 0 : d + 12)]);
    }

    // 2: the camera dives into a bronchiole: it zooms the chest about 7× more, centred on the point
    // where the close-up's bronchiole enters, while the close-up grows out of that same point.
    const k = Math.min(alvBox.width / ALV_SIZE[0], alvBox.height / ALV_SIZE[1]);
    const ox = alvBox.left + (alvBox.width - ALV_SIZE[0] * k) / 2;
    const oy = alvBox.top + (alvBox.height - ALV_SIZE[1] * k) / 2;
    const toScreen = ([x, y]) => [ox + x * k, oy + y * k];
    const entry = toScreen(ENTRY);
    frames[2] = frameAt(BRONCHIOLE_AT, entry, frames[1].s * 7);
    Object.assign(alveoli.style, { left: `${alvBox.left}px`, top: `${alvBox.top}px`, width: `${alvBox.width}px`, height: `${alvBox.height}px` });
    alveoli.style.transformOrigin = `${entry[0] - alvBox.left}px ${entry[1] - alvBox.top}px`;

    // annotation line from the frame-2 caption to the mucus plug
    const [ex, ey] = toScreen(PLUG_AT);
    if (!portrait) {
      const sx = caps[2].offsetLeft + caps[2].offsetWidth + 14;
      drawLeader(`M${sx},${H / 2}C${(sx + ex) / 2},${H / 2} ${(sx + ex) / 2},${ey} ${ex},${ey}`, ex, ey);
    } else {
      drawLeader(`M${ex},${caps[2].offsetTop - 8}V${ey + 10}`, ex, ey);
    }

    // anatomy labels on the lungs frame; a label that would run off the stage flips to the other
    // side of its dot, or is left out if it fits on neither side
    const taken = [];   // [left, top, right, bottom] of labels already placed
    labels.forEach((el, i) => {
      const [x, y] = project(frames[1], LABELS[i][1]);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.remove("is-off");
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const box = (side) => (side === "right" ? [x + 14, y - h / 2, x + 14 + w, y + h / 2] : [x - 14 - w, y - h / 2, x - 14, y + h / 2]);
      const clear = (r) => r[0] >= 4 && r[2] <= W - 4 && !taken.some((t) => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
      const sides = LABELS[i][2] === "right" ? ["right", "left"] : ["left", "right"];
      const side = sides.find((sd) => clear(box(sd)));
      if (side) taken.push(box(side));
      el.classList.toggle("is-right", side === "right");
      el.classList.toggle("is-left", side === "left");
      el.classList.toggle("is-off", !side);
    });
    apply();
  }

  // Sizes and places the bubbles (centre(i) → [x, y]) and draws each one's line to its lobe.
  function placeStories(d, centre) {
    bubbles.forEach((b, i) => {
      const [x, y] = centre(i);
      Object.assign(b.style, { left: `${x - d / 2}px`, top: `${y - d / 2}px`, width: `${d}px`, height: `${d}px` });
      b.classList.toggle("is-small", d < 130);
      // from the lobe to the bubble's rim, leaving and arriving horizontally
      const [ax, ay] = project(frames[LAST], LOBE_AT[STORIES[i].lobe]);
      const len = Math.hypot(ax - x, ay - y) || 1;
      const ex = x + ((ax - x) / len) * (d / 2 + 3);
      const ey = y + ((ay - y) / len) * (d / 2 + 3);
      const mx = (ax + ex) / 2;
      for (const path of conns[i].children) path.setAttribute("d", `M${ax},${ay}C${mx},${ay} ${mx},${ey} ${ex},${ey}`);
    });
  }

  function drawLeader(d, x, y) {
    leader.setAttribute("d", d);
    leaderDot.setAttribute("cx", x);
    leaderDot.setAttribute("cy", y);
  }

  function apply() {
    if (!frames[frame]) return;
    section.dataset.frame = frame;
    scene.style.transform = zoomTransform(frames[frame]);
    // Healthy alveoli first, then the CF state. Leaving the frame puts them back to healthy.
    clearTimeout(cfTimer);
    if (frame === 2) cfTimer = setTimeout(() => section.classList.add("is-cf"), prefersReducedMotion() ? 600 : CF_DELAY);
    else section.classList.remove("is-cf");
    if (frame === LAST && focusStories) {
      focusStories = false;
      bubbles[0].focus({ preventScroll: true });
    }
  }

  // Jumps to a frame with no transitions (a reset, or the first frame on load).
  function instantly(fn) {
    section.classList.add("is-instant");
    fn();
    section.getBoundingClientRect();   // apply the new state before transitions come back
    requestAnimationFrame(() => requestAnimationFrame(() => section.classList.remove("is-instant")));
  }

  onResize(stage, layout);

  // ---- cursor parallax: a few px per layer, applied once per animation frame.
  // Offsets are divided by the camera scale so they stay a few screen px at any zoom.
  let pointer = null;
  let raf = 0;
  const motionOK = () => !prefersReducedMotion() && window.matchMedia("(hover: hover)").matches;
  stage.addEventListener("pointermove", (event) => {
    if (!motionOK()) return;
    const r = stage.getBoundingClientRect();
    pointer = [((event.clientX - r.left) / r.width) * 2 - 1, ((event.clientY - r.top) / r.height) * 2 - 1];
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      const s = frames[frame]?.s || 1;
      scene.style.setProperty("--px", (pointer[0] / s).toFixed(3));
      scene.style.setProperty("--py", (pointer[1] / s).toFixed(3));
    });
  });
  stage.addEventListener("pointerleave", () => { scene.style.setProperty("--px", 0); scene.style.setProperty("--py", 0); });

  // ---- pause the breathing and blood flow while the landing is off screen
  new IntersectionObserver(([e]) => section.classList.toggle("is-offscreen", !e.isIntersecting)).observe(section);

  // The empty .step spacers drive the frames, like the story tabs' steps drive their charts.
  const scroller = scrollSteps(section, (i, animate) => {
    frame = i;
    if (animate) apply();
    else instantly(apply);
  });

  // Keyboard and screen-reader users can jump past the animation straight to the stories.
  stage.querySelector(".landing-skip").addEventListener("click", () => {
    focusStories = true;
    scroller.goTo(LAST);
  });

  return { reset: scroller.reset, goTo: scroller.goTo };
}
