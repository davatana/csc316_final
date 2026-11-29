// Small shared helpers: view buttons, tooltip, data table.

// A row of buttons that picks a chart view, so the chart works without scrolling.
// Inserted above the chart area; returns set(i) to mark the active button.
export function stepControls(graphic, labels, onSelect) {
  const bar = document.createElement("div");
  bar.className = "controls";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Chart view");
  const buttons = labels.map((label, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => onSelect(i));
    bar.append(b);
    return b;
  });
  graphic.querySelector(".chart").before(bar);
  function set(i) {
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
  }
  set(0);
  return { set };
}

const tip = document.querySelector(".tooltip");

export function showTooltip(event, html) {
  tip.innerHTML = html;
  tip.hidden = false;
  const pad = 14;
  const { width, height } = tip.getBoundingClientRect();
  let x = event.clientX + pad;
  let y = event.clientY + pad;
  if (x + width > window.innerWidth - 8) x = event.clientX - width - pad;
  if (y + height > window.innerHeight - 8) y = event.clientY - height - pad;
  tip.style.left = `${Math.max(8, x)}px`;
  tip.style.top = `${Math.max(8, y)}px`;
}

export function hideTooltip() {
  tip.hidden = true;
}

// Fills a <details> element with a plain table (the accessible view of a chart).
export function renderTable(details, columns, rows) {
  details.querySelector("table")?.remove();
  const table = document.createElement("table");
  table.innerHTML =
    `<thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead>` +
    `<tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td>${c.format ? c.format(r[c.key]) : r[c.key] ?? ""}</td>`).join("")}</tr>`).join("")}</tbody>`;
  details.append(table);
}

// Redraws a chart when its container changes size.
export function onResize(el, fn) {
  let frame;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(fn);
  }).observe(el);
}

// Scrollytelling: calls onStep(i, animate) whenever a different `.step` (with data-step="i") crosses
// the trigger line, and marks it `.is-active`. The line sits mid-screen on wide layouts and lower on
// phones, where the pinned chart covers the top of the screen. Returns goTo(i), which scrolls the
// page so step i sits on the trigger line (the observer then updates the chart as usual), and
// reset(), which puts the section back on step 0 without animating.
const PHONE = "(max-width: 767px)";
const triggerLine = () => (window.matchMedia(PHONE).matches ? 0.8 : 0.5);

export function scrollSteps(container, onStep) {
  const steps = [...container.querySelectorAll(".step")];
  steps.forEach((s) => (s.tabIndex = -1));  // so navigation can move keyboard focus to the step's text
  let active = -1;
  function activate(i, animate = true) {
    if (i === active) return;
    active = i;
    steps.forEach((s, j) => s.classList.toggle("is-active", j === i));
    onStep(i, animate);
  }

  let observer;
  function observe() {
    observer?.disconnect();
    const line = triggerLine() * 100;  // % from the top of the viewport
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) activate(+e.target.dataset.step);
    }, { rootMargin: `-${line}% 0px -${100 - line}% 0px` });
    steps.forEach((s) => observer.observe(s));
  }
  observe();
  window.matchMedia(PHONE).addEventListener("change", observe);
  activate(0, false);

  // When a tab is entered again the page is back at the top, but no step crosses the trigger line
  // there, so the observer never fires and the chart would keep whatever step it was left on.
  function reset() {
    active = -1;
    activate(0, false);
  }

  function goTo(i) {
    const step = steps[Math.max(0, Math.min(steps.length - 1, i))];
    const r = step.getBoundingClientRect();
    const line = window.innerHeight * triggerLine();
    // Wide: centre the card on the line. Phone: put the card's top just above the line so it's readable below the chart.
    const offset = window.matchMedia(PHONE).matches ? r.top - line + 24 : r.top + r.height / 2 - line;
    window.scrollTo({ top: window.scrollY + offset, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    step.focus({ preventScroll: true });
  }
  return { goTo, reset, count: steps.length };
}

// Step navigation: replay, one dot per step, a counter and skip-to-end. Each control scrolls to its
// text step via goTo. Returns set(i) to mark the current step. Shown only while the section is on screen.
export function stepNav(container, { goTo, count }) {
  const titles = [...container.querySelectorAll(".step h2")].map((h) => h.textContent);
  const nav = document.createElement("nav");
  nav.className = "step-nav";
  nav.setAttribute("aria-label", "Story steps");
  nav.innerHTML =
    `<button type="button" class="nav-action" data-go="0" title="Replay from the start" aria-label="Replay from the start">↺<span>Replay</span></button>` +
    `<ol>${titles.map((t, i) =>
      `<li><button type="button" class="nav-dot" data-go="${i}" aria-label="Step ${i + 1} of ${count}: ${t}" title="${i + 1}. ${t}"></button></li>`).join("")}</ol>` +
    `<span class="nav-count" aria-hidden="true"></span>` +
    `<button type="button" class="nav-action" data-go="${count - 1}" title="Skip to the end" aria-label="Skip to the end">⤓<span>Skip to end</span></button>`;
  nav.addEventListener("click", (event) => {
    const b = event.target.closest("[data-go]");
    if (b) goTo(+b.dataset.go);
  });
  container.append(nav);

  new IntersectionObserver(([e]) => nav.classList.toggle("is-visible", e.isIntersecting))
    .observe(container);

  const dots = [...nav.querySelectorAll(".nav-dot")];
  const counter = nav.querySelector(".nav-count");
  return {
    set(i) {
      dots.forEach((d, j) => (j === i ? d.setAttribute("aria-current", "step") : d.removeAttribute("aria-current")));
      counter.textContent = `${i + 1} / ${count}`;
    },
  };
}

// Like renderTable, but several captioned tables in one <details>. format(value, row) gets the whole row.
export function renderTables(details, tables) {
  details.querySelectorAll("table").forEach((t) => t.remove());
  for (const { caption, columns, rows } of tables) {
    const table = document.createElement("table");
    table.innerHTML =
      `<caption>${caption}</caption>` +
      `<thead><tr>${columns.map((c) => `<th>${c.label}</th>`).join("")}</tr></thead>` +
      `<tbody>${rows.map((r) => `<tr>${columns.map((c) => `<td>${c.format ? c.format(r[c.key], r) : r[c.key] ?? ""}</td>`).join("")}</tr>`).join("")}</tbody>`;
    details.append(table);
  }
}

// Animations are skipped for readers who ask for reduced motion.
export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
