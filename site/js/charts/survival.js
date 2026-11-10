// Section 1: US median survival age, revealed era by era.
// Steps: 0 pre-modulator · 1 + first modulators · 2 + Trikafta · 3 rate per era · 4 + other countries
import { showTooltip, hideTooltip, renderTable, onResize, stepControls } from "../lib.js";

const ERA_LABELS = {
  pre_modulator: "Before modulators",
  iva_lum_tez: "First modulators",
  elx_tez_iva: "Trikafta",
};
const MARGIN = { top: 44, right: 44, bottom: 28, left: 36 };
const DURATION = 700;
const STEP_LABELS = ["Before modulators", "First modulators", "Trikafta", "Pace of change", "Other countries"];

export function survivalChart(graphic, { trend, eras, studies }) {
  const el = graphic.querySelector(".chart");
  const controls = stepControls(graphic, STEP_LABELS, (i) => setStep(i));

  // Other countries' published estimates: all-sex, non-censored rows, plotted at period end.
  const context = studies
    .filter((d) => d.country !== "United States" && d.sex === "all" && d.subgroup_note !== "censored_at_transplant")
    .map((d) => ({ ...d, year: d.period_end }));

  const legend = d3.select(graphic).insert("div", ".data-table").attr("class", "legend");
  renderTable(graphic.querySelector(".data-table"), [
    { key: "year", label: "Year" },
    { key: "median_survival_age_years", label: "Median survival (years)", format: (v) => v.toFixed(1) },
    { key: "era", label: "Era", format: (v) => ERA_LABELS[v] },
  ], trend);

  const svg = d3.select(el).append("svg");
  const gx = svg.append("g").attr("class", "axis x");
  const gy = svg.append("g").attr("class", "axis y");
  const gBands = svg.append("g");
  const gRates = svg.append("g");
  const overlay = svg.append("rect").attr("fill", "transparent");
  const crosshair = svg.append("line").attr("stroke", "var(--axis)").attr("stroke-width", 1).style("display", "none");
  const gContext = svg.append("g");
  const path = svg.append("path")
    .attr("fill", "none").attr("stroke", "var(--series-1)")
    .attr("stroke-width", 2).attr("stroke-linejoin", "round").attr("stroke-linecap", "round");
  const gDots = svg.append("g");
  const endLabel = svg.append("text").attr("class", "value-label");

  const x = d3.scaleLinear();
  const y = d3.scaleLinear().domain([0, 75]);
  let step = 0;
  let width = 0;
  let height = 0;

  const visibleTrend = () => trend.filter((d) =>
    step >= 2 || (step === 1 ? d.year <= 2018 : d.year <= 2011));

  function render(animate) {
    const t = svg.transition().duration(animate ? DURATION : 0);
    const shown = visibleTrend();
    const last = shown[shown.length - 1];

    x.domain(step >= 4 ? [1966, 2025] : [1988, 2025]).range([MARGIN.left, width - MARGIN.right]);
    y.range([height - MARGIN.bottom, MARGIN.top]);

    gx.attr("transform", `translate(0,${height - MARGIN.bottom})`)
      .transition(t).call(d3.axisBottom(x).ticks(width < 500 ? 5 : 8).tickFormat(d3.format("d")).tickSizeOuter(0));
    gy.attr("transform", `translate(${MARGIN.left},0)`)
      .transition(t).call(d3.axisLeft(y).ticks(5).tickSize(-(width - MARGIN.left - MARGIN.right)))
      .call((g) => g.select(".domain").remove());

    // Era bands (shaded from the year each era starts)
    const bands = eras.filter((e) => e.era !== "pre_modulator" && (step >= 2 || (step === 1 && e.era === "iva_lum_tez")));
    const bandGeometry = (sel) => sel
      .attr("x", (d) => x(d.year_start))
      .attr("width", (d) => Math.max(0, x(d.year_end + 1) - x(d.year_start)))
      .attr("y", MARGIN.top)
      .attr("height", Math.max(0, height - MARGIN.top - MARGIN.bottom));
    gBands.selectAll("g.band").data(bands, (d) => d.era).join(
      (enter) => {
        // New bands start at their final size and fade in.
        const g = enter.append("g").attr("class", "band").attr("opacity", 0);
        g.append("rect").attr("fill", "var(--band)").call(bandGeometry);
        g.append("text").attr("class", "annotation");
        return g;
      },
    ).call((g) => g.transition(t).attr("opacity", 1))
      .call((g) => g.select("rect").transition(t).call(bandGeometry))
      // Two label rows so the narrow bands never collide: first modulators above, Trikafta below.
      .call((g) => g.select("text").text((d) => ERA_LABELS[d.era])
        .attr("text-anchor", (d) => (d.era === "elx_tez_iva" ? "end" : "start"))
        .transition(t)
        .attr("x", (d) => (d.era === "elx_tez_iva" ? x(d.year_end + 1) : x(d.year_start)))
        .attr("y", (d) => (d.era === "elx_tez_iva" ? MARGIN.top - 6 : MARGIN.top - 24)));

    // Rate per era (step 3 only; the zoomed-out step 4 has no room for it)
    gRates.selectAll("text").data(step === 3 ? eras : [], (d) => d.era).join(
      (enter) => enter.append("text").attr("class", "value-label").attr("text-anchor", "middle").attr("opacity", 0),
      (update) => update,
      (exit) => exit.transition(t).attr("opacity", 0).remove(),
    ).text((d) => `+${d.slope_years_per_year} yr/yr`)
      .transition(t).attr("opacity", 1)
      .attr("x", (d) => x((d.year_start + d.year_end + 1) / 2))
      .attr("y", MARGIN.top + 20);

    // Other-country context dots (step 4)
    gContext.selectAll("circle").data(step >= 4 ? context : [], (d) => `${d.cited_study}|${d.country}|${d.year}`).join(
      (enter) => enter.append("circle").attr("r", 0)
        .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years))
        .attr("fill", "var(--context)").attr("stroke", "var(--surface)").attr("stroke-width", 2)
        .on("mouseenter mousemove", (event, d) => showTooltip(event,
          `<strong>${d.country}</strong> · ${d.median_survival_age_years.toFixed(1)} years<br>` +
          `<span class="muted">${d.cited_study}, ${d.period_start === d.period_end ? d.period_start : `${d.period_start}–${d.period_end}`}</span>`))
        .on("mouseleave", hideTooltip),
      (update) => update,
      (exit) => exit.transition(t).attr("r", 0).remove(),
    ).transition(t).attr("r", 5)
      .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years));

    // US line, dots and end label
    path.datum(shown).transition(t)
      .attr("d", d3.line().x((d) => x(d.year)).y((d) => y(d.median_survival_age_years)));
    gDots.selectAll("circle").data(shown, (d) => d.year).join(
      (enter) => enter.append("circle").attr("r", 0)
        .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years))
        .attr("fill", "var(--series-1)").attr("stroke", "var(--surface)").attr("stroke-width", 2),
      (update) => update,
      (exit) => exit.transition(t).attr("r", 0).remove(),
    ).transition(t).attr("r", 5)
      .attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years));
    endLabel.text(last.median_survival_age_years.toFixed(1))
      .transition(t).attr("x", x(last.year) + 8).attr("y", y(last.median_survival_age_years) + 4);

    legend.html(step >= 4
      ? `<span><i style="background:var(--series-1)"></i>United States (CF Foundation registry)</span>
         <span><i style="background:var(--context)"></i>Other countries (published studies)</span>`
      : "");

    // Hover layer: crosshair snaps to the nearest visible US year
    overlay.attr("x", MARGIN.left).attr("y", MARGIN.top)
      .attr("width", Math.max(0, width - MARGIN.left - MARGIN.right))
      .attr("height", Math.max(0, height - MARGIN.top - MARGIN.bottom))
      .on("mousemove", (event) => {
        const year = x.invert(d3.pointer(event)[0]);
        const d = d3.least(shown, (p) => Math.abs(p.year - year));
        crosshair.style("display", null)
          .attr("x1", x(d.year)).attr("x2", x(d.year)).attr("y1", MARGIN.top).attr("y2", height - MARGIN.bottom);
        showTooltip(event, `<strong>${d.year}</strong> · ${d.median_survival_age_years.toFixed(1)} years<br><span class="muted">${ERA_LABELS[d.era]}</span>`);
      })
      .on("mouseleave", () => { crosshair.style("display", "none"); hideTooltip(); });
  }

  function resize() {
    width = el.clientWidth;
    height = el.clientHeight;
    render(false);
  }
  onResize(el, resize);

  // Views are picked with the buttons above the chart.
  function setStep(next) {
    controls.set(next);
    if (next === step) return;
    step = next;
    render(true);
  }
}
