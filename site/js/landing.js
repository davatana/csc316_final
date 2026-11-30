// Landing page (top of the Storyboard tab): a person, then their lungs, then the four stories.
// The stage stays pinned while the page scrolls past it. This file draws the art and works out
// where everything sits in each of the three frames; css/landing.css holds the looks.
import { onResize, scrollSteps } from "./lib.js";

// ---- the four story bubbles in frame 3, in reading order: top-left, top-right, bottom-left, bottom-right.
// Edit titles and subtitles here. `target` is the tab a bubble opens; `accent` is that story's colour token.
export const STORIES = [
  { title: "Story 1", subtitle: "Longer lives", target: "survival", accent: "--story-1" },
  { title: "Story 2", subtitle: "Two copies, one drug", target: "genes", accent: "--story-2" },
  { title: "Story 3", subtitle: "Him & her", target: "gap", accent: "--story-3" },
  { title: "Story 4", subtitle: "Around the world", target: "world", accent: "--story-4" },
];
// Where each bubble's connector meets the lungs (art units), in the same order.
const STORY_ANCHORS = [[147, 238], [253, 238], [145, 300], [255, 300]];

// ---- the art, drawn in a 400 × 400 box (flat and stylised, not anatomy)
const LC = [200, 262];       // centre of the pair of lungs; every frame is placed around this point
const LUNG_W = 110;          // width of the pair of lungs
const TRACHEA_UP = 96;       // the trachea's top is this far above LC
const SIL = { top: 40, bottom: 400, width: 280 };   // the person's silhouette

const TORSO = "M60 400C60 300 80 196 140 172C160 164 180 160 200 160C220 160 240 164 260 172C320 196 340 300 340 400Z";
const LOBES = {
  left: "M194 222C188 208 168 206 158 224C146 246 140 280 144 306C146 318 160 321 174 315C186 310 194 300 195 288Z",
  right: "M206 222C212 208 232 206 242 224C254 246 260 280 256 306C254 318 240 321 226 315C216 311 210 305 208 298C214 291 214 282 206 276Z",
};
const TRACHEA = "M200 166V236";
const BRONCHI = {
  left: ["M200 236Q188 243 178 254", "M186 247Q174 240 162 236", "M178 254Q166 268 160 288", "M178 254Q181 276 177 300"],
  right: ["M200 236Q212 243 222 254", "M214 247Q226 240 238 236", "M222 254Q234 268 240 288", "M222 254Q219 276 223 300"],
};
// Mucus plugs: [x, y, r] along the left airways; the right side mirrors them.
const BLOBS_LEFT = [[180, 255, 3.2], [171, 244, 2.4], [162, 236, 3], [167.5, 269.5, 2.6], [160, 288, 3.4], [177, 300, 3]];
const BLOBS = {
  left: BLOBS_LEFT,
  right: BLOBS_LEFT.map(([x, y, r]) => [400 - x, y, r]),
  trachea: [[200, 222, 2.6], [200, 198, 2.2]],
};

function artMarkup() {
  const airway = (d, i) => `<path class="wall" d="${d}"/><path class="lumen" d="${d}"/><path class="mucus" d="${d}" style="--i:${i}"/>`;
  const blob = ([x, y, r], i) => `<circle class="blob" cx="${x}" cy="${y}" r="${r}" style="--i:${i}"/>`;
  const lung = (side) => `
      <g class="lung lung-${side}">
        <path class="lobe" d="${LOBES[side]}"/>
        <g class="airways">${BRONCHI[side].map(airway).join("")}</g>
        <g class="blobs">${BLOBS[side].map(blob).join("")}</g>
      </g>`;
  return `
    <svg class="landing-art" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="landing-fade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style="stop-color:var(--body)"/>
          <stop offset="0.7" style="stop-color:var(--body)"/>
          <stop offset="1" style="stop-color:var(--body);stop-opacity:0"/>
        </linearGradient>
      </defs>
      <g class="zoom">
        <g class="silhouette">
          <path class="torso" d="${TORSO}"/>
          <rect class="neck" x="184" y="110" width="32" height="60" rx="10"/>
          <circle class="head" cx="200" cy="80" r="40"/>
        </g>
        <g class="trachea">${airway(TRACHEA, 0)}${BLOBS.trachea.map(blob).join("")}</g>
        ${lung("left")}
        ${lung("right")}
      </g>
      <g class="links">
        ${STORIES.map((st, i) => `<path class="conn" pathLength="1" style="--i:${i};--b-accent:var(${st.accent})"/>`).join("")}
        <path class="leader" pathLength="1"/>
        <circle class="leader-dot" r="4"/>
      </g>
    </svg>`;
}

// A frame places the lungs' centre at (cx, cy) px and draws s px per art unit.
// Where an art point lands on screen in a frame.
const project = (f, [x, y]) => [f.cx + f.s * (x - LC[0]), f.cy + f.s * (y - LC[1])];
const LEADER_AT = [167.5, 269.5];   // the frame-2 annotation points at this mucus plug

const zoomTransform = (f) => `translate(${f.cx}px, ${f.cy}px) scale(${f.s}) translate(${-LC[0]}px, ${-LC[1]}px)`;

const escape = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// onSelect(target) is called when a story bubble is chosen.
export function initLanding(root, { onSelect }) {
  const section = root.querySelector(".landing");
  const stage = section.querySelector(".landing-stage");
  stage.insertAdjacentHTML("afterbegin", artMarkup());
  stage.insertAdjacentHTML("beforeend", `
    <nav class="landing-stories" aria-label="Stories">
      ${STORIES.map((st, i) => `
        <a class="story-bubble" href="#${st.target}" data-target="${st.target}"
           style="--i:${i};--b-accent:var(${st.accent})" aria-label="${escape(`${st.title}: ${st.subtitle}`)}">
          <span class="b-title">${escape(st.title)}</span><span class="b-sub">${escape(st.subtitle)}</span>
        </a>`).join("")}
    </nav>`);
  const bubbles = [...stage.querySelectorAll(".story-bubble")];
  const conns = [...stage.querySelectorAll(".conn")];
  bubbles.forEach((b) => b.addEventListener("click", (event) => {
    event.preventDefault();
    onSelect(b.dataset.target);
  }));
  const zoom = stage.querySelector(".zoom");
  const caps = [...stage.querySelectorAll(".landing-cap")];
  const leader = stage.querySelector(".leader");
  const leaderDot = stage.querySelector(".leader-dot");
  let frames = [];
  let frame = 0;
  let focusStories = false;   // set by "Skip to the stories": focus the first bubble once frame 3 is up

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

    const u0 = Math.min((H * 0.9) / (SIL.bottom - SIL.top), (W * 0.48) / SIL.width);
    const wide0 = { cx: W * 0.66, cy: H - (SIL.bottom - LC[1]) * u0, s: u0 };
    const cap0W = Math.min(440, wide0.cx - (SIL.width / 2) * u0 - pad - 40);
    const portrait = W < 640 || cap0W < 280;
    section.classList.toggle("is-portrait", portrait);

    if (!portrait) {
      // 0: the person rises from the bottom edge, title on the left
      frames[0] = wide0;
      place(caps[0], { left: pad, top: H / 2, width: cap0W, side: true });
      // 1: zoomed into the lungs on the right, the explanation on the left
      const lw1 = Math.min(H * 0.68, W * 0.42);
      frames[1] = { cx: W * 0.66, cy: H * 0.5, s: lw1 / LUNG_W };
      const cap1W = Math.min(400, frames[1].cx - lw1 / 2 - pad - 56);
      place(caps[1], { left: pad, top: H / 2, width: cap1W, side: true });
      const [ex, ey] = project(frames[1], LEADER_AT);
      const sx = pad + cap1W + 16;
      drawLeader(`M${sx},${H / 2}C${(sx + ex) / 2},${H / 2} ${(sx + ex) / 2},${ey} ${ex},${ey}`, ex, ey);
      // 2: lungs a little smaller and centred under the heading, the stories at the four corners
      const cap2W = Math.min(380, W - 2 * pad);
      const h2 = heightAt(caps[2], cap2W);
      const d = Math.max(112, Math.min(H * 0.2, 168));
      let lw2 = Math.min(H * 0.4, W * 0.26);
      let cy;
      // Shrink the lungs until the heading (above the trachea) and the bottom bubbles both fit.
      for (let k = 0; k < 8; k++) {
        cy = Math.max(H * 0.58, 12 + h2 + 12 + TRACHEA_UP * (lw2 / LUNG_W));
        if (cy + lw2 * 0.36 + d / 2 <= H - 12) break;
        lw2 *= 0.9;
      }
      frames[2] = { cx: W / 2, cy, s: lw2 / LUNG_W };
      place(caps[2], { left: (W - cap2W) / 2, top: cy - TRACHEA_UP * frames[2].s - 12 - h2, width: cap2W, center: true });
      const dx = lw2 / 2 + d / 2 + Math.max(28, lw2 * 0.22);
      const dy = lw2 * 0.36;
      placeStories(d, (i) => [frames[2].cx + (i % 2 ? dx : -dx), frames[2].cy + (i < 2 ? -dy : dy)]);
    } else {
      const capW = W - 32;
      // 0: the person at the top (fading out at the waist), title underneath
      const h0 = heightAt(caps[0], capW);
      const u = Math.min((H - h0 - 40) / ((SIL.bottom - SIL.top) * 0.82), (W - 48) / SIL.width, (H * 0.62) / (SIL.bottom - SIL.top));
      frames[0] = { cx: W / 2, cy: 12 + (LC[1] - SIL.top) * u, s: u };
      place(caps[0], { left: 16, top: 12 + (SIL.bottom - SIL.top) * 0.82 * u + 16, width: capW });
      // 1: the lungs at the top, the explanation underneath
      const h1 = heightAt(caps[1], capW);
      const lw1 = Math.min(W * 0.72, (H - h1 - 56) / 1.05);
      frames[1] = { cx: W / 2, cy: 16 + lw1 * 0.5, s: lw1 / LUNG_W };
      const top1 = frames[1].cy + lw1 * 0.55 + 28;
      place(caps[1], { left: 16, top: top1, width: capW });
      const [ex, ey] = project(frames[1], LEADER_AT);
      drawLeader(`M${ex},${top1 - 8}V${ey}`, ex, ey);
      // 2: heading at the top, lungs under it, the stories in a 2 × 2 grid below the lungs
      const h2 = heightAt(caps[2], capW);
      const top = 12 + h2 + 12;
      const room = H - top - 16;
      const tall = (TRACHEA_UP + 58) / LUNG_W;      // trachea top to lung base, per unit of lung width
      let d = Math.min((W - 48) / 2, 150);
      let lw2 = Math.min(W * 0.42, (room - 2 * d - 28) / tall);
      if (lw2 < W * 0.24) { lw2 = W * 0.24; d = Math.max(84, (room - lw2 * tall - 28) / 2); }
      const s2 = lw2 / LUNG_W;
      frames[2] = { cx: W / 2, cy: top + TRACHEA_UP * s2, s: s2 };   // trachea clear of the heading
      place(caps[2], { left: 16, top: 12, width: capW, center: true });
      const row1 = frames[2].cy + 58 * s2 + 16 + d / 2;
      placeStories(d, (i) => [W / 2 + (i % 2 ? 1 : -1) * (d / 2 + 6), row1 + (i < 2 ? 0 : d + 12)]);
    }
    apply();
  }

  // Sizes and places the bubbles (centre(i) → [x, y]) and draws each one's line to the lungs.
  function placeStories(d, centre) {
    bubbles.forEach((b, i) => {
      const [x, y] = centre(i);
      Object.assign(b.style, { left: `${x - d / 2}px`, top: `${y - d / 2}px`, width: `${d}px`, height: `${d}px` });
      b.classList.toggle("is-small", d < 130);
      // from the lungs to the bubble's rim, leaving and arriving horizontally
      const [ax, ay] = project(frames[2], STORY_ANCHORS[i]);
      const len = Math.hypot(ax - x, ay - y) || 1;
      const ex = x + ((ax - x) / len) * (d / 2 + 3);
      const ey = y + ((ay - y) / len) * (d / 2 + 3);
      const mx = (ax + ex) / 2;
      conns[i].setAttribute("d", `M${ax},${ay}C${mx},${ay} ${mx},${ey} ${ex},${ey}`);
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
    zoom.style.transform = zoomTransform(frames[frame]);
    if (frame === 2 && focusStories) {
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

  // The three empty .step spacers drive the frames, like the story tabs' steps drive their charts.
  const scroller = scrollSteps(section, (i, animate) => {
    frame = i;
    if (animate) apply();
    else instantly(apply);
  });

  // Keyboard and screen-reader users can jump past the animation straight to the stories.
  stage.querySelector(".landing-skip").addEventListener("click", () => {
    focusStories = true;
    scroller.goTo(2);
  });

  return { reset: scroller.reset, goTo: scroller.goTo };
}
