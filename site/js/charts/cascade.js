// Section 2: who benefits. Horizontal bars that change dataset per step.
// Steps: 0 global cascade · 1 diagnosed by region · 2 diagnosed prevalence by region
import { showTooltip, hideTooltip, renderTable, onResize, stepControls, prefersReducedMotion } from "../lib.js";

const MARGIN = { top: 8, right: 72, bottom: 8, left: 4 };
const BAR = 24;          // max bar thickness
const DURATION = prefersReducedMotion() ? 0 : 700;
const STEP_LABELS = ["Worldwide", "Diagnosed by region", "Prevalence by region"];
const REGION_LABELS = {
  africa: "Africa", asia: "Asia", australasia: "Australasia",
  europe: "Europe", north_america: "North America", south_america: "South America",
};
const fmtInt = d3.format(",");

export function cascadeChart(graphic, { cascade, regions }) {
  const el = graphic.querySelector(".chart");
  const controls = stepControls(graphic, STEP_LABELS, (i) => setStep(i));
  const title = graphic.querySelector(".chart-title");
  const table = graphic.querySelector(".data-table");
  const get = (metric) => cascade.find((d) => d.metric === metric && d.scope === "world");

  const total = get("people_with_cf_estimated");
  const views = [
    {
      title: "People with CF worldwide, 2020",
      unit: "people",
      format: fmtInt,
      rows: [
        { key: "total", label: "Estimated living with CF", value: total.value, low: total.low, high: total.high },
        { key: "diagnosed", label: "Diagnosed", value: get("people_with_cf_diagnosed").value },
        { key: "treated", label: "Taking Trikafta (end of 2020)", value: get("people_on_elx_tez_iva").value },
      ],
    },
    {
      title: "Diagnosed patients by region, 2020",
      unit: "diagnosed patients",
      format: fmtInt,
      rows: regions.map((r) => ({ key: r.region, label: REGION_LABELS[r.region], value: r.diagnosed_patients, note: `${r.n_countries} countries with data` }))
        .sort((a, b) => b.value - a.value),
    },
    {
      title: "Diagnosed prevalence by region (per 10,000 people)",
      unit: "per 10,000 people (mean of countries)",
      format: d3.format(".2f"),
      rows: regions.map((r) => ({ key: r.region, label: REGION_LABELS[r.region], value: r.mean_prevalence, note: `SD ${r.sd_prevalence}` }))
        .sort((a, b) => b.value - a.value),
    },
  ];

  const svg = d3.select(el).append("svg");
  const gBars = svg.append("g");
  const x = d3.scaleLinear();
  const y = d3.scaleBand().paddingInner(0.55).paddingOuter(0.3);
  let step = 0;
  let width = 0;
  let height = 0;

  // Horizontal bar: square at the baseline, 4px rounded data-end.
  function barPath(w, h) {
    const r = Math.min(4, w / 2, h / 2);
    if (w <= 0) return "";
    return `M0,0H${w - r}a${r},${r} 0 0 1 ${r},${r}V${h - r}a${r},${r} 0 0 1 ${-r},${r}H0Z`;
  }

  function render(animate) {
    const view = views[step];
    const t = svg.transition().duration(animate ? DURATION : 0);
    title.textContent = view.title;
    renderTable(table, [
      { key: "label", label: "" },
      { key: "value", label: view.unit, format: view.format },
    ], view.rows);

    const max = d3.max(view.rows, (d) => d.high ?? d.value);
    x.domain([0, max]).range([MARGIN.left, width - MARGIN.right]);
    y.domain(view.rows.map((d) => d.key)).range([MARGIN.top, height - MARGIN.bottom]);
    const thick = Math.min(BAR, y.bandwidth());

    gBars.selectAll("g.row").data(view.rows, (d) => d.key).join(
      (enter) => {
        const g = enter.append("g").attr("class", "row").attr("opacity", 0)
          .attr("transform", (d) => `translate(0,${y(d.key) + y.bandwidth() - thick})`);
        g.append("text").attr("class", "annotation").attr("x", MARGIN.left).attr("y", -8);
        g.append("path").attr("class", "bar").attr("fill", "var(--series-1)").attr("transform", `translate(${MARGIN.left},0)`);
        g.append("g").attr("class", "range");
        g.append("text").attr("class", "value-label").attr("dy", "0.35em");
        g.append("rect").attr("class", "hit").attr("fill", "transparent");
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr("opacity", 0).remove(),
    ).each(function (d) {
      const g = d3.select(this);
      const w = x(d.value) - MARGIN.left;
      g.transition(t).attr("opacity", 1)
        .attr("transform", `translate(0,${y(d.key) + y.bandwidth() - thick})`);
      g.select("text.annotation").text(d.label);
      g.select("path.bar").transition(t).attr("d", barPath(w, thick));
      const labelX = (d.high != null ? x(d.high) : x(d.value)) + 8;
      g.select("text.value-label").text(view.format(d.value))
        .transition(t).attr("x", labelX).attr("y", thick / 2);

      // Uncertainty range (only the total estimate has one)
      const range = g.select("g.range").selectAll("line").data(d.low != null ? [d] : []).join("line")
        .attr("stroke", "var(--text-secondary)").attr("stroke-width", 1.5);
      range.attr("x1", x(d.low)).attr("x2", x(d.high)).attr("y1", thick / 2).attr("y2", thick / 2);

      g.select("rect.hit")
        .attr("x", MARGIN.left).attr("y", -24).attr("width", Math.max(0, width - MARGIN.left - MARGIN.right)).attr("height", thick + 28)
        .on("mouseenter mousemove", (event) => showTooltip(event,
          `<strong>${d.label}</strong><br>${view.format(d.value)} ${view.unit}` +
          (d.low != null ? `<br><span class="muted">Range ${fmtInt(d.low)}–${fmtInt(d.high)}</span>` : "") +
          (d.note ? `<br><span class="muted">${d.note}</span>` : "")))
        .on("mouseleave", hideTooltip);
    });
  }

  onResize(el, () => {
    width = el.clientWidth;
    height = el.clientHeight;
    render(false);
  });

  // Views are picked with the buttons above the chart.
  function setStep(next) {
    controls.set(next);
    if (next === step) return;
    step = next;
    render(true);
  }
}
