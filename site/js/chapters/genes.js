// Tab 2: Two copies, one drug. The scrollytelling story, then the pick-an-ancestry explorer,
// then the all-ancestry comparison, drawn when it scrolls into view.
import { genotypeChart } from "../charts/genotypes.js";
import { buildModel, GROUPS, GROUP_LABELS } from "../charts/model.js";
import { stepControls, renderTables } from "../lib.js";

const STEPS = [
  { alleles: false },
  { alleles: true },
  { drug: true },
  { drug: true, square: true },
  { drug: true, square: true, group: "non_hispanic_white" },
  { drug: true, square: true, group: "african_american" },
  { drug: true, square: true, group: "asian_american", panel: true },
  { drug: true, square: true, group: "ashkenazi_jewish", panel: true },
  { mode: "world" },
];

export async function init(root, DATA) {
  const [mutations, carrier, modulators, cascade] = await Promise.all([
    d3.csv(DATA + "cftr_mutation_frequency.csv", d3.autoType),
    d3.csv(DATA + "carrier_risk_by_ancestry.csv", d3.autoType),
    d3.csv(DATA + "cftr_modulators.csv", d3.autoType),
    d3.csv(DATA + "global_cascade_2020.csv", d3.autoType),
  ]);
  const model = buildModel({ mutations, carrier, modulators, cascade });

  // Numbers in the text come from the model, so text and chart never disagree.
  const pct0 = (v) => `${Math.round(v * 100)}%`;
  const fmt = d3.format(",");
  const fillers = {
    p: (g) => pct0(g.p),
    pd: (g) => g.p.toFixed(2),
    e: (g) => `${g.nEligible}`,
    ep: (g) => `${(g.eligible * 100).toFixed(1)}%`,
    n: (g) => `${g.nNone}`,
    bp: (g) => fmt(g.birthOneIn),
    panel: (g) => pct0(g.panel),
    det: (g) => (g.detection[0] === g.detection[1] ? `${g.detection[0]}%` : `${g.detection[0]}–${g.detection[1]}%`),
    w: (g) => pct0(g.w1282x),
    oneIn: (g) => `${Math.round(1 / (1 - g.eligible))}`,
  };
  const w = model.world;
  root.querySelectorAll("[data-v]").forEach((node) => {
    const [kind, group] = node.dataset.v.split(":");
    if (kind === "world") node.textContent = { total: `${fmt(Math.round(w.total / 1000) * 1000)}`, und: w.nUnd, trk: w.nTrk }[group];
    else if (kind === "price") node.textContent = `$${fmt(model.trikafta.us_list_price_one_year_usd)}`;
    else node.textContent = fillers[kind](model.groups[group]);
  });

  // ---- the scrollytelling story
  const storyGraphic = root.querySelector(".scrolly .graphic");
  const story = genotypeChart(storyGraphic, model);
  renderTables(storyGraphic.querySelector(".data-table"), [
    {
      caption: "F508del share and derived Trikafta eligibility by ancestry (Brennan 2016 Table 2, Table 3)",
      columns: [
        { key: "label", label: "Ancestry" },
        { key: "p", label: "F508del % of CF copies", format: (v) => (v * 100).toFixed(2) },
        { key: "eligible", label: "Eligible % (1−(1−p)²)", format: (v) => (v * 100).toFixed(1) },
        { key: "nEligible", label: "Eligible of 100" },
        { key: "panel", label: "Copies on 23-mutation panel %", format: (v) => (v * 100).toFixed(1) },
        { key: "birthOneIn", label: "Birth prevalence 1 in", format: (v) => (v ? fmt(v) : "") },
      ],
      rows: GROUPS.map((g) => model.groups[g]),
    },
    {
      caption: "People with CF worldwide, 2020 (Guo et al. 2022)",
      columns: [{ key: "k", label: "" }, { key: "v", label: "People", format: fmt }, { key: "n", label: "Of 100" }],
      rows: [
        { k: "Estimated living with CF", v: w.total, n: 100 },
        { k: "Diagnosed", v: w.diagnosed, n: w.nTrk + w.nDiag },
        { k: "Taking Trikafta (end of 2020)", v: w.treated, n: w.nTrk },
      ],
    },
  ]);

  // ---- explorer: same chart, picked with buttons instead of scrolling
  const exploreGraphic = root.querySelector(".explore:not(.compare-section) .graphic");
  const explorer = genotypeChart(exploreGraphic, model);
  const pick = (i) => { controls.set(i); explorer.set({ group: GROUPS[i], drug: true, square: true, panel: true }); };
  const controls = stepControls(exploreGraphic, GROUPS.map((g) => GROUP_LABELS[g]), pick);
  explorer.set({ group: GROUPS[0], drug: true, square: true, panel: true }, false);

  // ---- bottom: the all-ancestry comparison, drawn when it scrolls into view
  const compareGraphic = root.querySelector(".compare-section .graphic");
  const compare = genotypeChart(compareGraphic, model);
  new IntersectionObserver(([e], obs) => {
    if (!e.isIntersecting) return;
    compare.set({ mode: "compare" });
    obs.disconnect();
  }, { threshold: 0.35 }).observe(compareGraphic);

  return { onStep: (i, animate) => story.set(STEPS[i], animate) };
}
