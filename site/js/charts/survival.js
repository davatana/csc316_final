// Section 1: US median survival age, told as a scrollytelling sequence.
// STEPS lists the single change each step makes; the scene for step N is every change up to N.
// The axes stay fixed throughout so nothing else moves between steps.
import { showTooltip, hideTooltip, renderTables, onResize, prefersReducedMotion } from "../lib.js";

const ERA_LABELS = {
  pre_modulator: "Before modulators",
  iva_lum_tez: "First modulators",
  elx_tez_iva: "Trikafta",
};
const MARGIN = { top: 44, right: 44, bottom: 48, left: 60 };
const DURATION = prefersReducedMotion() ? 0 : 800;
const X_DOMAIN = [1984, 2025];   // wide enough for the other-country estimates (earliest 1986)
const Y_DOMAIN = [0, 85];        // room for general US life expectancy (~79)

const STEPS = [
  { lineEnd: 1990 },            // 0  the 1990 point
  { lineEnd: 2011 },            // 1  line to 2011
  { band: "iva_lum_tez", markers: true }, // 2  first-modulator era, shaded with its later approvals marked
  { lineEnd: 2018 },            // 3  line to 2018
  { band: "elx_tez_iva" },      // 4  Trikafta era shading
  { lineEnd: 2023 },            // 5  line to 2023
  { rates: true },              // 6  yearly gain per era
  { context: true },            // 7  other countries' estimates
  { general: true },            // 8  whole-US life expectancy line
  { gap: true },                // 9  the remaining gap, bracketed
];
function sceneAt(step) {
  const scene = { lineEnd: 1990, bands: [], markers: false, rates: false, context: false, general: false, gap: false };
  for (const change of STEPS.slice(0, step + 1)) {
    const { band, ...rest } = change;
    if (band) scene.bands = [...scene.bands, band];
    Object.assign(scene, rest);
  }
  return scene;
}

const fmt1 = (v) => v.toFixed(1);
const period = (d) => (d.period_start === d.period_end ? `${d.period_start}` : `${d.period_start}–${d.period_end}`);

export function survivalChart(graphic, { trend, eras, studies, life, modulators }) {
  const el = graphic.querySelector(".chart");

  // Other countries' published estimates: all-sex, non-censored rows, plotted at period end.
  const context = studies
    .filter((d) => d.country !== "United States" && d.sex === "all" && d.subgroup_note !== "censored_at_transplant")
    .map((d) => ({ ...d, year: d.period_end }));

  // General US life expectancy, over the same years as the CF series so the two line up.
  const general = life.filter((d) => d.year >= trend[0].year && d.year <= trend[trend.length - 1].year);
  const generalByYear = new Map(general.map((d) => [d.year, d.life_expectancy_at_birth_years]));

  // Approvals inside the first-modulator era that the band itself doesn't mark (Orkambi 2015, Symdeko 2018).
  const markers = modulators.filter((d) => d.brand_name && d.us_approval_year > 2012 && d.us_approval_year <= 2018);

  // Segments of the US line: solid between consecutive years, dashed across gaps with no plotted data.
  const segments = d3.pairs(trend).map(([a, b]) => ({ a, b, gap: b.year - a.year > 1 }));

  const legend = d3.select(graphic).insert("div", ".data-table").attr("class", "legend");
  renderTables(graphic.querySelector(".data-table"), [
    {
      caption: "People with CF, US: median predicted survival age (years). Only the years quoted in Rubin et al. 2025.",
      columns: [
        { key: "year", label: "Year" },
        { key: "median_survival_age_years", label: "Median survival (years)", format: fmt1 },
        { key: "year", label: "Whole US life expectancy (years)", format: (v) => fmt1(generalByYear.get(v)) },
        { key: "era", label: "Era", format: (v) => ERA_LABELS[v] },
      ],
      rows: trend,
    },
    {
      caption: "Yearly gain in US median survival age, by era (years per year)",
      columns: [
        { key: "era", label: "Era", format: (v) => ERA_LABELS[v] },
        { key: "year_start", label: "Years", format: (v, d) => `${v}–${d.year_end}` },
        { key: "slope_years_per_year", label: "Gain per year" },
        { key: "ci95_low", label: "95% CI", format: (v, d) => `${v}–${d.ci95_high}` },
      ],
      rows: eras,
    },
    {
      caption: "People with CF, other countries: median survival age (years), published studies",
      columns: [
        { key: "country", label: "Country" },
        { key: "period_start", label: "Period", format: (_, d) => period(d) },
        { key: "median_survival_age_years", label: "Median survival (years)", format: fmt1 },
        { key: "cited_study", label: "Study" },
      ],
      rows: context,
    },
  ]);

  const clipId = "survival-clip";
  const svg = d3.select(el).append("svg");
  const clipRect = svg.append("defs").append("clipPath").attr("id", clipId).append("rect");
  const gx = svg.append("g").attr("class", "axis x");
  const gy = svg.append("g").attr("class", "axis y");
  const xTitle = svg.append("text").attr("class", "axis-title").attr("text-anchor", "middle").text("Year");
  const yTitle = svg.append("text").attr("class", "axis-title").attr("text-anchor", "middle").text("Age (years)");
  const gBands = svg.append("g");
  const gMarkers = svg.append("g");
  const gRates = svg.append("g");
  const overlay = svg.append("rect").attr("fill", "transparent");
  const crosshair = svg.append("line").attr("stroke", "var(--axis)").attr("stroke-width", 1).style("display", "none");
  const generalPath = svg.append("path")
    .attr("fill", "none").attr("stroke", "var(--series-2)").attr("opacity", 0)
    .attr("stroke-width", 2).attr("stroke-linejoin", "round").attr("stroke-linecap", "round");
  const generalLabel = svg.append("text").attr("class", "value-label").attr("opacity", 0);
  const covidLabel = svg.append("text").attr("class", "annotation").attr("text-anchor", "middle").attr("opacity", 0).text("COVID-19 years");
  const gGap = svg.append("g").attr("class", "gap").attr("opacity", 0);
  gGap.append("path").attr("fill", "none").attr("stroke", "var(--text-primary)").attr("stroke-width", 1.5);
  const gapText = gGap.append("text").attr("class", "value-label").attr("text-anchor", "end").attr("dy", "0.35em");
  const gLine = svg.append("g").attr("clip-path", `url(#${clipId})`);
  const gContext = svg.append("g");
  const gDots = svg.append("g");
  const endLabel = svg.append("text").attr("class", "value-label");

  const x = d3.scaleLinear().domain(X_DOMAIN);
  const y = d3.scaleLinear().domain(Y_DOMAIN);
  let step = 0;
  let width = 0;
  let height = 0;

  // Tooltips work by hover, tap and keyboard focus.
  function bindTooltip(sel, html) {
    sel.attr("tabindex", 0)
      .attr("aria-label", (d) => html(d).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
      .on("pointerenter pointermove", (event, d) => showTooltip(event, html(d)))
      .on("pointerleave blur", hideTooltip)
      .on("click", (event, d) => { event.stopPropagation(); showTooltip(event, html(d)); })
      .on("focus", function (event, d) {
        const r = this.getBoundingClientRect();
        showTooltip({ clientX: r.right, clientY: r.bottom }, html(d));
      });
  }
  document.addEventListener("click", (event) => {
    if (!el.contains(event.target)) { hideTooltip(); crosshair.style("display", "none"); }
  });

  const contextHtml = (d) =>
    `<strong>${d.country}</strong> · median survival ${fmt1(d.median_survival_age_years)} years<br>` +
    `<span class="muted">${d.cited_study}, ${period(d)}</span>`;
  const usHtml = (d, showGeneral) => {
    const gen = showGeneral ? generalByYear.get(d.year) : undefined;
    return `<strong>${d.year}</strong> · CF median survival ${fmt1(d.median_survival_age_years)} years` +
      (gen != null ? `<br>Whole US life expectancy ${fmt1(gen)} years` : "") +
      `<br><span class="muted">${ERA_LABELS[d.era]}</span>`;
  };

  function render(animate) {
    if (!width || !height) return;
    const scene = sceneAt(step);
    const t = svg.transition().duration(animate ? DURATION : 0).ease(d3.easeCubicInOut);
    const shown = trend.filter((d) => d.year <= scene.lineEnd);
    const last = shown[shown.length - 1];
    const narrow = width < 600;
    const plotBottom = height - MARGIN.bottom;

    x.range([MARGIN.left, width - MARGIN.right]);
    y.range([plotBottom, MARGIN.top]);

    gx.attr("transform", `translate(0,${plotBottom})`)
      .call(d3.axisBottom(x).ticks(width < 500 ? 5 : 8).tickFormat(d3.format("d")).tickSizeOuter(0));
    gy.attr("transform", `translate(${MARGIN.left},0)`)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(width - MARGIN.left - MARGIN.right)))
      .call((g) => g.select(".domain").remove());
    xTitle.attr("x", (MARGIN.left + width - MARGIN.right) / 2).attr("y", height - 8);
    yTitle.attr("transform", `translate(16,${(MARGIN.top + plotBottom) / 2}) rotate(-90)`);

    // Era bands. Points sit on whole years, so each band runs half a year either side of its first and last year.
    const bands = eras.filter((e) => scene.bands.includes(e.era));
    gBands.selectAll("g.band").data(bands, (d) => d.era).join(
      (enter) => {
        const g = enter.append("g").attr("class", "band").attr("opacity", 0);
        g.append("rect").attr("fill", "var(--band)");
        g.append("line").attr("stroke", "var(--axis)").attr("stroke-dasharray", "3 3");
        g.append("text").attr("class", "annotation");
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr("opacity", 0).remove(),
    ).call((g) => g.transition(t).attr("opacity", 1))
      .call((g) => g.select("rect")
        .attr("x", (d) => x(d.year_start - 0.5))
        .attr("width", (d) => Math.max(0, x(d.year_end + 0.5) - x(d.year_start - 0.5)))
        .attr("y", MARGIN.top)
        .attr("height", Math.max(0, plotBottom - MARGIN.top)))
      // Dashed rule where the era starts, so neighbouring bands read as separate eras.
      .call((g) => g.select("line")
        .attr("x1", (d) => x(d.year_start - 0.5)).attr("x2", (d) => x(d.year_start - 0.5))
        .attr("y1", MARGIN.top).attr("y2", plotBottom))
      // Two label rows so the narrow bands never collide: first modulators above, Trikafta below.
      .call((g) => g.select("text").text((d) => ERA_LABELS[d.era])
        .attr("text-anchor", (d) => (d.era === "elx_tez_iva" ? "end" : "start"))
        .attr("x", (d) => (d.era === "elx_tez_iva" ? x(d.year_end + 0.5) : x(d.year_start - 0.5)))
        .attr("y", (d) => (d.era === "elx_tez_iva" ? MARGIN.top - 6 : MARGIN.top - 24)));

    // Approval markers: a short tick on the x-axis, labels pointing away from each other.
    gMarkers.selectAll("g.marker").data(scene.markers ? markers : [], (d) => d.brand_name).join(
      (enter) => {
        const g = enter.append("g").attr("class", "marker").attr("opacity", 0);
        g.append("line").attr("stroke", "var(--text-secondary)").attr("stroke-width", 1.5);
        g.append("text").attr("class", "annotation");
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr("opacity", 0).remove(),
    ).attr("transform", (d) => `translate(${x(d.us_approval_year)},${plotBottom})`)
      .call((g) => g.select("line").attr("y1", 0).attr("y2", -22))
      .call((g, i) => g.select("text").text((d) => d.brand_name)
        .attr("text-anchor", (d) => (d === markers[0] ? "end" : "start"))
        .attr("x", (d) => (d === markers[0] ? -5 : 5)).attr("y", -6))
      .transition(t).attr("opacity", 1);

    // Yearly gain per era, low in each era where the plot is empty. Kept clear of the approval markers.
    const rateY = Math.min(y(8), plotBottom - 48);
    gRates.selectAll("g.rate").data(scene.rates ? eras : [], (d) => d.era).join(
      (enter) => {
        const g = enter.append("g").attr("class", "rate").attr("opacity", 0);
        g.append("text").attr("class", "value-label rate-value").attr("text-anchor", "middle");
        g.append("text").attr("class", "annotation rate-unit").attr("text-anchor", "middle").attr("dy", 16);
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr("opacity", 0).remove(),
    ).attr("transform", (d) => `translate(${x((d.year_start + d.year_end) / 2)},${rateY})`)
      .call((g) => g.select(".rate-value").text((d) => `+${d.slope_years_per_year.toFixed(2)}`))
      // Phones drop the unit line (the legend note gives it) so the two narrow modulator eras' labels fit side by side.
      .call((g) => g.select(".rate-value").style("font-size", narrow ? "11px" : null))
      .call((g) => g.select(".rate-unit").text(narrow ? "" : "yrs / yr"))
      .transition(t).attr("opacity", 1);

    // Other-country context dots
    gContext.selectAll("circle").data(scene.context ? context : [], (d) => `${d.cited_study}|${d.country}|${d.year}`).join(
      (enter) => enter.append("circle").attr("r", 0)
        .attr("fill", "var(--context)").attr("stroke", "var(--surface)").attr("stroke-width", 2)
        .call(bindTooltip, contextHtml),
      (update) => update,
      (exit) => exit.transition(t).attr("r", 0).remove(),
    ).attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years))
      .transition(t).attr("r", 5);

    // US line: every segment is always drawn; a clip rectangle reveals it up to this step's year.
    gLine.selectAll("line").data(segments).join("line")
      .attr("stroke", "var(--series-1)").attr("stroke-width", 2).attr("stroke-linecap", "round")
      .attr("stroke-dasharray", (d) => (d.gap ? "5 5" : null))
      .attr("x1", (d) => x(d.a.year)).attr("y1", (d) => y(d.a.median_survival_age_years))
      .attr("x2", (d) => x(d.b.year)).attr("y2", (d) => y(d.b.median_survival_age_years));
    clipRect.attr("y", 0).attr("height", height).attr("x", 0)
      .transition(t).attr("width", x(scene.lineEnd) + 1);

    // Whole-US life expectancy: drawn left to right, removed with a fade.
    generalPath.datum(general).attr("d", d3.line().x((d) => x(d.year)).y((d) => y(d.life_expectancy_at_birth_years)));
    const lastGeneral = general[general.length - 1];
    generalLabel.text(fmt1(lastGeneral.life_expectancy_at_birth_years))
      .attr("x", x(lastGeneral.year) + 8).attr("y", y(lastGeneral.life_expectancy_at_birth_years) + 4);
    covidLabel.attr("x", x(2020.5)).attr("y", y(81.5));
    if (scene.general && animate && DURATION && +generalPath.attr("opacity") === 0) {
      const len = generalPath.node().getTotalLength();
      generalPath.attr("opacity", 1).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len)
        .transition(t).duration(DURATION * 1.5).attr("stroke-dashoffset", 0)
        .on("end", () => generalPath.attr("stroke-dasharray", null));
      generalLabel.transition(t).delay(DURATION).attr("opacity", 1);
      covidLabel.transition(t).delay(DURATION).attr("opacity", 1);
    } else {
      generalPath.attr("stroke-dasharray", null).attr("stroke-dashoffset", null)
        .transition(t).attr("opacity", scene.general ? 1 : 0);
      generalLabel.transition(t).attr("opacity", scene.general ? 1 : 0);
      covidLabel.transition(t).attr("opacity", scene.general ? 1 : 0);
    }

    // The remaining gap in the last year: a bracket between the two lines, labelled on its left.
    const cfLast = trend[trend.length - 1];
    const genLast = generalByYear.get(cfLast.year);
    const bx = x(cfLast.year) - 10;
    const [yLow, yHigh] = [y(cfLast.median_survival_age_years), y(genLast)];
    gGap.select("path").attr("d", `M${bx + 5},${yHigh}H${bx}V${yLow}H${bx + 5}`);
    gapText.attr("x", bx - 6).attr("y", (yLow + yHigh) / 2)
      .text(`${fmt1(genLast - cfLast.median_survival_age_years)}${narrow ? " yrs" : "-year gap"}`);
    gGap.transition(t).attr("opacity", scene.gap ? 1 : 0);

    // Dots appear once the line has reached them.
    gDots.selectAll("circle").data(shown, (d) => d.year).join(
      (enter) => enter.append("circle").attr("r", 0)
        .attr("fill", "var(--series-1)").attr("stroke", "var(--surface)").attr("stroke-width", 2)
        .call((c) => c.transition(t).delay(animate ? DURATION * 0.6 : 0).attr("r", 5)),
      (update) => update.call((c) => c.transition(t).attr("r", 5)),
      (exit) => exit.transition(t).duration(animate ? DURATION / 3 : 0).attr("r", 0).remove(),
    ).attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.median_survival_age_years))
      .call(bindTooltip, (d) => usHtml(d, scene.general));

    endLabel.text(fmt1(last.median_survival_age_years))
      .transition(t).attr("x", x(last.year) + 8).attr("y", y(last.median_survival_age_years) + 4);

    // Legend: names each series once it is on screen, and says which measure the numbers are.
    // Phones get short labels so the plot keeps its height.
    const item = (color, long, short) =>
      `<span>${color ? `<i style="background:var(${color})"></i>` : ""}${narrow ? short : long}</span>`;
    const items = [];
    if (scene.context) {
      items.push(item("--series-1", "People with CF, US: median survival age (CF Foundation registry; dashes join years with no data plotted)", "CF, US (median survival; dashes = no data between)"));
      items.push(item("--context", "People with CF, other countries: median survival age (published studies, placed at the end of each study period)", "CF, other countries (median survival)"));
    }
    if (scene.general) items.push(item("--series-2", "Whole US population: life expectancy at birth (CDC)", "Whole US population (life expectancy)"));
    if (scene.rates) items.push(item(null, "Numbers along the bottom are yearly gains in median survival (years per year), not ages.", "Bottom numbers: yearly gains, not ages").replace("<span>", '<span class="legend-note">'));
    legend.html(items.join(""));

    // Hover/tap layer: crosshair snaps to the nearest visible US year
    overlay.attr("x", MARGIN.left).attr("y", MARGIN.top)
      .attr("width", Math.max(0, width - MARGIN.left - MARGIN.right))
      .attr("height", Math.max(0, plotBottom - MARGIN.top))
      .on("pointermove click", (event) => {
        const year = x.invert(d3.pointer(event)[0]);
        const d = d3.least(shown, (p) => Math.abs(p.year - year));
        crosshair.style("display", null)
          .attr("x1", x(d.year)).attr("x2", x(d.year)).attr("y1", MARGIN.top).attr("y2", plotBottom);
        showTooltip(event, usHtml(d, scene.general));
      })
      .on("pointerleave", (event) => {
        if (event.pointerType === "mouse") { crosshair.style("display", "none"); hideTooltip(); }
      });
  }

  onResize(el, () => {
    width = el.clientWidth;
    height = el.clientHeight;
    render(false);
  });

  // Called by the scroll observer whenever a new step becomes active.
  return {
    setStep(next, animate = true) {
      if (next === step) return;
      step = next;
      hideTooltip();
      render(animate);
    },
  };
}
