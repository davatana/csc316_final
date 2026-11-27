// Turns the Brennan 2016 allele frequencies into 100 people with two CFTR copies each.
// Every number here is derived from data/ files; nothing is read off a chart.
//
// Copy types: "F" = F508del, "P" = another mutation on the 23-mutation ACMG panel,
// "X" = a mutation not on that panel. Trikafta rule (cftr_modulators.csv): at least one F.

export const GROUP_LABELS = {
  panethnic_us: "All US (pan-ethnic)",
  non_hispanic_white: "Non-Hispanic white",
  hispanic_white: "Hispanic white",
  african_american: "African American",
  asian_american: "Asian American",
  ashkenazi_jewish: "Ashkenazi Jewish",
};
export const GROUPS = Object.keys(GROUP_LABELS);

// Largest-remainder rounding: integer counts that add up to exactly n.
function apportion(shares, n) {
  const total = d3.sum(shares);
  const raw = shares.map((s) => (s / total) * n);
  const out = raw.map(Math.floor);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  const deficit = n - d3.sum(out);
  for (let k = 0; k < deficit; k++) out[order[k][1]]++;
  return out;
}

export function buildModel({ mutations, carrier, modulators, cascade }) {
  const groups = {};
  for (const g of GROUPS) {
    const rows = mutations.filter((d) => d.population === g);
    const pct = (name) => rows.find((d) => d.legacy_name === name)?.pct_of_cf_alleles ?? 0;
    const p = pct("DelF508") / 100;                        // F508del share of CF copies
    const panel = d3.sum(rows, (d) => d.pct_of_cf_alleles) / 100;  // share of copies on the 23-mutation panel
    const r = (panel - p) / (1 - p);                       // of the non-F508del copies, share on the panel
    const eligible = 1 - (1 - p) ** 2;                     // P(at least one F508del copy)

    // 100 people, in sorted order: both F, one F, none.
    const [nFF, nF, nNone] = apportion([p * p, 2 * p * (1 - p), (1 - p) ** 2], 100);
    const [nFP, nFX] = apportion([r, 1 - r], nF);
    const [nPP, nPX, nXX] = apportion([r * r, 2 * r * (1 - r), (1 - r) ** 2], nNone);
    const people = [
      ...Array(nFF).fill(["F", "F"]), ...Array(nFP).fill(["F", "P"]), ...Array(nFX).fill(["F", "X"]),
      ...Array(nPP).fill(["P", "P"]), ...Array(nPX).fill(["P", "X"]), ...Array(nXX).fill(["X", "X"]),
    ].map(([a, b], i) => ({ i, a, b, eligible: a === "F" || b === "F" }));

    const c = carrier.find((d) => d.ancestry === g);
    groups[g] = {
      key: g, label: GROUP_LABELS[g], p, panel, r, eligible, people,
      nEligible: nFF + nF, nBoth: nFF, nNone,
      fCopies: 2 * nFF + nF,
      w1282x: pct("W1282X") / 100,
      birthOneIn: c?.birth_prevalence_one_in,
      detection: c ? [c.carrier_detection_rate_pct_low, c.carrier_detection_rate_pct_high] : null,
    };
  }

  const trikafta = modulators.find((d) => d.brand_name === "Trikafta");
  const get = (metric) => cascade.find((d) => d.metric === metric && d.scope === "world").value;
  const total = get("people_with_cf_estimated");
  const diagnosed = get("people_with_cf_diagnosed");
  const treated = get("people_on_elx_tez_iva");
  const [nTrk, nDiag, nUnd] = apportion([treated, diagnosed - treated, total - diagnosed], 100);
  const world = {
    total, diagnosed, treated, nTrk, nDiag, nUnd,
    people: d3.range(100).map((i) => ({ i, status: i < nTrk ? "treated" : i < nTrk + nDiag ? "diagnosed" : "undiagnosed" })),
  };

  return { groups, world, trikafta };
}
