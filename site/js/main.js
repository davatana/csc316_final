// The world of CF: one page, three story tabs. Each tab is one of the original sites with its own
// scrollytelling (chart pinned, steps scroll past). Home is a storyboard of the three.
// A tab loads its data the first time it is opened.
import { scrollSteps, stepNav, hideTooltip } from "./lib.js";
import * as survival from "./chapters/survival.js";
import * as genes from "./chapters/genes.js";
import * as world from "./chapters/world.js";
import { initLanding } from "./landing.js";
import { initThemeToggle } from "./theme.js";

const DATA = "../data/";
// Him & her (chapters/gap.js) is unlinked: its markup and code stay, but no route reaches it.
const CHAPTERS = { survival, genes, world };
// "sources" is a plain page (no data to load), reached from the button at the bottom right.
const IDS = ["home", ...Object.keys(CHAPTERS), "sources"];

// Visited tabs are a per-browser convenience; the page works without them.
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`cf-world:${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`cf-world:${key}`, JSON.stringify(value)); } catch { /* private mode */ } },
};
const visited = new Set(store.get("visited", []));
const tabs = [...document.querySelectorAll(".tab")];
const pages = new Map(IDS.map((id) => [id, document.getElementById(id)]));
const loaded = new Set();
const resets = new Map();   // tab id → puts its scroll-driven story back on step 0

function refreshVisited() {
  tabs.forEach((t) => t.classList.toggle("visited", visited.has(t.dataset.tab)));
  document.querySelectorAll(".panel-card").forEach((card) => {
    const seen = visited.has(card.dataset.chapter);
    card.classList.toggle("visited", seen);
    card.querySelector(".seen").textContent = seen ? "Visited" : "Not started";
    card.querySelector(".go").textContent = seen ? "Revisit →" : "Start →";
  });
}

// Loads a tab's data and charts, then hooks its scrollytelling section (if it has one) to the chart.
async function load(id) {
  if (loaded.has(id)) return;
  loaded.add(id);
  const root = pages.get(id);
  root.classList.add("loading");
  try {
    const api = await CHAPTERS[id].init(root, DATA);
    const section = root.querySelector(".scrolly");
    if (section && api.onStep) {
      let nav;
      const scroller = scrollSteps(section, (i, animate) => {
        hideTooltip();
        api.onStep(i, animate);
        nav?.set(i);
      });
      nav = stepNav(section, scroller);
      nav.set(0);
      resets.set(id, scroller.reset);
    }
  } catch (err) {
    console.error(err);
    root.querySelector(".chart").textContent = "Couldn't load this tab's data.";
  } finally {
    root.classList.remove("loading");
  }
}

function go(id) {
  if (!IDS.includes(id)) id = "home";
  hideTooltip();
  tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === id)));
  pages.forEach((p, pid) => (p.hidden = pid !== id));
  document.body.classList.toggle("on-sources", id === "sources");
  if (CHAPTERS[id]) {
    visited.add(id);
    store.set("visited", [...visited]);
    load(id);
  }
  refreshVisited();
  const label = id === "sources" ? "Our sources" : tabs.find((t) => t.dataset.tab === id)?.querySelector(".label").textContent;
  document.title = id === "home" ? "The world of CF" : `The world of CF · ${label}`;
  if (location.hash.slice(1) !== id) history.replaceState(null, "", `#${id}`);
  // Every tab starts at its top, with the story's first step (not the step it was left on).
  window.scrollTo(0, 0);
  requestAnimationFrame(() => window.scrollTo(0, 0));
  resets.get(id)?.();
}

initThemeToggle(document.querySelector(".theme-toggle"));
const landing = initLanding(pages.get("home"), { onSelect: go });
resets.set("home", landing.reset);

tabs.forEach((t) => t.addEventListener("click", () => go(t.dataset.tab)));
document.querySelectorAll("[data-go]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); go(a.dataset.go); }));
window.addEventListener("hashchange", () => go(location.hash.slice(1)));
go(location.hash.slice(1) || "home");
