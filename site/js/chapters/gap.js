// Tab 3: the CF survival gap between the sexes, 1984–2024, told year by year.
// A man and a woman stand on the timeline; each figure's height is that sex's median survival age that year.
// They walk forward through the years while the male and female lines grow behind them, through their heads.
import { showTooltip, hideTooltip, onResize, renderTables, prefersReducedMotion } from "../lib.js";

export async function init(root, DATA) {
  const [rows, modulators] = await Promise.all([
    d3.csv(DATA + "us_median_survival_by_sex_digitized.csv", d3.autoType),
    d3.csv(DATA + "cftr_modulators.csv", d3.autoType),
  ]);

  const DURATION = prefersReducedMotion() ? 0 : 1000;
  const f1 = (v) => v.toFixed(1);
  const years = rows.map((d) => ({ year: d.year, male: d.male_median_survival_years, female: d.female_median_survival_years, exact: d.value_type === "labelled" }))
    .map((d) => ({ ...d, gap: d.male - d.female }))
    .sort((a, b) => a.year - b.year);
  const byYear = new Map(years.map((d) => [d.year, d]));
  const first = years[0];
  const last = years.at(-1);
  const peak = d3.greatest(years, (d) => d.gap);
  const AVG = [2009, 2021];
  const avgGap = d3.mean(years.filter((d) => d.year >= AVG[0] && d.year <= AVG[1]), (d) => d.gap);
  const lateYears = years.filter((d) => d.year >= 2022);
  const trikafta = modulators.find((d) => d.brand_name === "Trikafta").us_approval_year;

  // One change per step: the year the figures stand at. `all` shows the whole chart with its annotations.
  const STEPS = [
    { year: 1984, intro: true },
    { year: 1984 },
    { year: 1989 },
    { year: 1994 },
    { year: 2005 },
    { year: 2009 },
    { year: peak.year },
    { year: 2022 },
    { year: 2023 },
    { year: 2024 },
    { all: true },
  ];
  for (const s of STEPS) if (s.year && !byYear.has(s.year)) console.warn("No data for", s.year);

  // ---- numbers in the text: m:YEAR, f:YEAR, g:YEAR, plus a few named ones
  root.querySelectorAll("[data-v]").forEach((n) => {
    const [kind, arg] = n.dataset.v.split(":");
    const d = byYear.get(+arg);
    n.textContent = {
      m: () => f1(d.male), f: () => f1(d.female), g: () => f1(d.gap),
      avg: () => f1(avgGap), peak: () => f1(peak.gap), peakYear: () => peak.year,
      trikafta: () => trikafta, first: () => first.year, last: () => last.year,
      late: () => lateYears.map((x) => f1(x.gap)).join(" · "),
      rise: () => `${f1(last.male - first.male)} and ${f1(last.female - first.female)}`,
    }[kind]();
  });

  renderTables(root.querySelector(".data-table"), [{
    caption: "US median survival with CF by sex, 1984–2024 (years). Most values read off a chart; see the footer.",
    columns: [
      { key: "year", label: "Year" },
      { key: "male", label: "Male", format: f1 },
      { key: "female", label: "Female", format: f1 },
      { key: "gap", label: "Gap", format: (v) => `+${f1(v)}` },
      { key: "exact", label: "Value", format: (v) => (v ? "labelled" : "digitized") },
    ],
    rows: years,
  }]);

  // ---- the figures, drawn in a 100-unit-tall box: feet at y = 0, head at y = -100, centred on x = 0
  const FIG = {
    male: {
      half: 13,
      shapes: [
        ["circle", { cx: 0, cy: -92.6, r: 7.4 }],
        ["rect", { x: -8.2, y: -83, width: 16.4, height: 37, rx: 4 }],
        ["rect", { x: -12.6, y: -82, width: 3.6, height: 31, rx: 1.8, transform: "rotate(6 -10.8 -82)" }],
        ["rect", { x: 9, y: -82, width: 3.6, height: 31, rx: 1.8, transform: "rotate(-6 10.8 -82)" }],
        ["rect", { x: -7.8, y: -49, width: 7.2, height: 49, rx: 2.8 }],
        ["rect", { x: 0.6, y: -49, width: 7.2, height: 49, rx: 2.8 }],
      ],
    },
    female: {
      half: 14,
      shapes: [
        ["path", { d: "M -7.8,-92.2 A 7.8,7.8 0 0 1 7.8,-92.2 L 7.8,-87.5 Q 7.8,-84.6 5,-84.6 L -5,-84.6 Q -7.8,-84.6 -7.8,-87.5 Z" }],
        ["path", { d: "M -6,-82.5 L 6,-82.5 Q 8.6,-82.5 9.2,-79.5 L 13.2,-44 Q 13.5,-41.5 11.3,-41.5 L -11.3,-41.5 Q -13.5,-41.5 -13.2,-44 L -9.2,-79.5 Q -8.6,-82.5 -6,-82.5 Z" }],
        ["rect", { x: -12.8, y: -81, width: 3.4, height: 26, rx: 1.7, transform: "rotate(9 -11.1 -81)" }],
        ["rect", { x: 9.4, y: -81, width: 3.4, height: 26, rx: 1.7, transform: "rotate(-9 11.1 -81)" }],
        ["rect", { x: -5.8, y: -42.5, width: 4.6, height: 42.5, rx: 2.3 }],
        ["rect", { x: 1.2, y: -42.5, width: 4.6, height: 42.5, rx: 2.3 }],
      ],
    },
  };
  const SEXES = ["male", "female"];
  const drawFig = (g, sex) => { for (const [tag, attrs] of FIG[sex].shapes) { const e = g.append(tag); for (const [k, v] of Object.entries(attrs)) e.attr(k, v); } };

  root.querySelectorAll("svg[data-fig]").forEach((node) => {
    drawFig(d3.select(node).attr("viewBox", "-16 -102 32 104").append("g").attr("fill", `var(--${node.dataset.fig})`), node.dataset.fig);
  });

  // ---- chart scaffolding (back to front)
  const graphic = root.querySelector(".graphic");
  const el = graphic.querySelector(".chart");
  const caption = graphic.querySelector(".chart-title");
  const svg = d3.select(el).append("svg");
  const defs = svg.append("defs");
  for (const sex of SEXES) {   // body fades toward the feet; units are the 100-unit figure box
    const lg = defs.append("linearGradient").attr("id", `grad-${sex}`).attr("gradientUnits", "userSpaceOnUse")
      .attr("x1", 0).attr("x2", 0).attr("y1", -100).attr("y2", 0);
    lg.append("stop").attr("offset", 0).style("stop-color", `var(--${sex})`).style("stop-opacity", 0.95);
    lg.append("stop").attr("offset", 0.55).style("stop-color", `var(--${sex})`).style("stop-opacity", 0.7);
    lg.append("stop").attr("offset", 1).style("stop-color", `var(--${sex})`).style("stop-opacity", 0.22);
  }
  const clip = defs.append("clipPath").attr("id", "reveal").append("rect");

  const gy = svg.append("g").attr("class", "axis y");
  const yTitle = svg.append("text").attr("class", "axis-title");
  const gMarker = svg.append("g").attr("opacity", 0);
  const markerLine = gMarker.append("line").attr("class", "marker");
  const markerText = gMarker.append("text").attr("class", "marker-label").attr("text-anchor", "end");
  const cursor = svg.append("line").attr("class", "cursor").attr("opacity", 0);
  const gFigures = svg.append("g").attr("class", "figures");
  const ground = svg.append("line").attr("class", "ground");
  const gx = svg.append("g").attr("class", "axis x");
  const gData = svg.append("g").attr("clip-path", "url(#reveal)");
  const gBars = gData.append("g");
  for (const sex of SEXES) { gData.append("path").attr("class", `halo ${sex}`); gData.append("path").attr("class", `line ${sex}`); }
  const gDots = gData.append("g");
  const gMarks = svg.append("g");
  const gNotes = svg.append("g").attr("class", "notes").attr("opacity", 0);
  const gFocus = svg.append("g").attr("class", "focus-marks");
  const cursorLabel = svg.append("text").attr("class", "cursor-label").attr("text-anchor", "middle");
  const gHit = svg.append("g");

  const figs = gFigures.selectAll("g.fig").data(SEXES).join("g").attr("class", (d) => `fig ${d}`).attr("opacity", 0);
  figs.each(function (sex) { drawFig(d3.select(this).append("g").attr("class", "body"), sex); });
  figs.selectAll(".body *").attr("fill", function () { return `url(#grad-${d3.select(this.parentNode.parentNode).datum()})`; });
  const figLabel = gFocus.selectAll("text.fig-val").data(SEXES).join("text").attr("class", (d) => `fig-val ${d}`).attr("text-anchor", "middle").attr("opacity", 0);
  const figMark = gMarks.selectAll("line.mark").data(SEXES).join("line").attr("class", (d) => `mark ${d}`).attr("opacity", 0);
  const gapBar = gFocus.append("rect").attr("class", "gap-bar").attr("rx", 2).attr("opacity", 0);
  const gapLabel = gFocus.append("text").attr("class", "gap-label").attr("opacity", 0);

  // Annotations for the last step (after the reference chart this story is built from)
  const endLabels = gNotes.selectAll("text.end-label").data(SEXES).join("text").attr("class", (d) => `end-label ${d}`);
  const peakLine = gNotes.append("line").attr("class", "callout");
  const peakText = gNotes.append("text").attr("class", "callout-label").attr("text-anchor", "end");
  const avgBracket = gNotes.append("path").attr("class", "bracket");
  const avgText = gNotes.append("text").attr("class", "bracket-label").attr("text-anchor", "middle");
  const lateBracket = gNotes.append("path").attr("class", "bracket");
  const lateText = gNotes.append("text").attr("class", "bracket-label strong").attr("text-anchor", "end");

  let step = 0;
  let width = 0;
  let height = 0;

  const tip = (d) =>
    `<strong>${d.year}</strong><br>` +
    `<span style="color:var(--male)">■</span> Male: <strong>${f1(d.male)}</strong> · <span style="color:var(--female)">■</span> Female: <strong>${f1(d.female)}</strong><br>` +
    `<strong style="color:var(--gap)">Gap: ${f1(d.gap)} years</strong><br>` +
    `<span class="muted">${d.exact ? "labelled on the source chart" : "read off the source chart, about ±0.3 yr"}</span>`;
  const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/■/g, "").replace(/\s+/g, " ").trim();

  function setCaption(s) {
    const d = s.year && byYear.get(s.year);
    if (s.intro) caption.innerHTML = `<span class="readout"><b>height = age</b><span>the taller figure lives longer</span></span>`;
    else if (d) caption.innerHTML = `<span class="readout"><b>+${f1(d.gap)} yrs</b><span>male − female · ${d.year} · ${f1(d.male)} vs ${f1(d.female)}</span></span>`;
    else caption.innerHTML = `<span class="readout"><b>${f1(last.male)} · ${f1(last.female)}</b><span>male · female median survival, ${last.year}</span></span>`;
  }

  function render(animate) {
    if (!width || !height) return;
    const s = STEPS[step];
    const t = svg.transition().duration(animate ? DURATION : 0).ease(d3.easeCubicInOut);
    const narrow = width < 600;
    const m = { top: 30, right: s.all ? (narrow ? 58 : 112) : narrow ? 14 : 24, bottom: s.all ? 84 : 30, left: narrow ? 30 : 40 };
    const x = d3.scaleLinear().domain([first.year - 1, last.year + 1]).range([m.left, width - m.right]);
    const y = d3.scaleLinear().domain([0, 75]).range([height - m.bottom, m.top]);
    const y0 = y(0);
    const plotW = width - m.left - m.right;

    gx.attr("transform", `translate(0,${y0 + 4})`)
      .transition(t).call(d3.axisBottom(x).ticks(narrow ? 5 : 9).tickFormat(d3.format("d")).tickSizeOuter(0))
      .call((a) => a.select(".domain").remove());
    gy.attr("transform", `translate(${m.left},0)`)
      .transition(t).call(d3.axisLeft(y).ticks(narrow ? 4 : 8).tickSize(-plotW))
      .call((a) => a.select(".domain").remove());
    yTitle.attr("x", 0).attr("y", 12).text(narrow ? "median survival (yrs)" : "median survival age (years) · height of each figure");
    ground.transition(t).attr("x1", m.left).attr("x2", width - m.right).attr("y1", y0).attr("y2", y0);

    // Lines, bars and dots grow up to the year the figures stand at.
    const focus = s.year ? byYear.get(s.year) : null;
    const revealX = s.all ? width : s.intro ? x(focus.year) - 1 : x(focus.year) + 4;
    clip.transition(t).attr("x", 0).attr("y", 0).attr("height", height).attr("width", Math.max(0, revealX));
    for (const sex of SEXES) {
      const lf = d3.line().x((d) => x(d.year)).y((d) => y(d[sex]));
      gData.selectAll(`path.${sex}`).transition(t).attr("d", lf(years));
    }
    const bw = Math.max(2, Math.min(5, (plotW / years.length) * 0.3));
    gBars.selectAll("rect").data(years, (d) => d.year).join("rect").attr("class", "year-gap")
      .classed("hl", (d) => s.all && (d.year === peak.year || d.year >= 2022))
      .transition(t).attr("x", (d) => x(d.year) - bw / 2).attr("width", bw).attr("y", (d) => y(d.male)).attr("height", (d) => y(d.female) - y(d.male));
    const r = narrow ? 2.4 : 3.2;
    gDots.selectAll("circle.dot.female").data(years, (d) => d.year).join("circle").attr("class", "dot female").attr("r", r)
      .transition(t).attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.female));
    gDots.selectAll("circle.dot.male").data(years, (d) => d.year).join("circle").attr("class", "dot male").attr("r", r)
      .transition(t).attr("cx", (d) => x(d.year)).attr("cy", (d) => y(d.male));

    // Hover/focus targets: one column per revealed year
    const colW = plotW / years.length;
    gHit.selectAll("rect").data(years, (d) => d.year).join((e) => e.append("rect").attr("fill", "transparent").attr("class", "hit")
      .on("pointerenter pointermove", (event, d) => showTooltip(event, tip(d)))
      .on("pointerleave blur", hideTooltip)
      .on("click", (event, d) => { event.stopPropagation(); showTooltip(event, tip(d)); })
      .on("focus", function (event, d) { const b = this.getBoundingClientRect(); showTooltip({ clientX: b.right, clientY: b.top }, tip(d)); }))
      .attr("x", (d) => x(d.year) - colW / 2).attr("width", colW).attr("y", (d) => y(d.male) - 14).attr("height", (d) => y(d.female) - y(d.male) + 28)
      .attr("aria-label", (d) => plain(tip(d)))
      .each(function (d) {
        const on = s.all || (focus && !s.intro && d.year <= focus.year);
        d3.select(this).attr("tabindex", on ? 0 : -1).style("pointer-events", on ? null : "none");
      });

    // Trikafta marker, once the story reaches it
    const showMarker = s.all || (focus && focus.year >= trikafta);
    markerLine.transition(t).attr("x1", x(trikafta)).attr("x2", x(trikafta)).attr("y1", m.top + 4).attr("y2", y0);
    markerText.transition(t).attr("x", x(trikafta) - 6).attr("y", m.top + 14).text(`Trikafta ${trikafta}`);
    gMarker.transition(t).attr("opacity", showMarker ? 1 : 0);

    // The figures: height = value; they flank the year line, or both stand on whichever side has room.
    if (focus) {
      const sy = { male: (y0 - y(focus.male)) / 100, female: (y0 - y(focus.female)) / 100 };
      let aspect = 1;
      const widthAt = (a) => 2 * FIG.male.half * sy.male * a + 2 * FIG.female.half * sy.female * a;
      if (widthAt(aspect) > plotW * 0.42) aspect *= (plotW * 0.42) / widthAt(aspect);
      const w = { male: 2 * FIG.male.half * sy.male * aspect, female: 2 * FIG.female.half * sy.female * aspect };
      const pad = narrow ? 16 : 24;
      const xc = x(focus.year);
      const leftRoom = xc - m.left;
      const rightRoom = width - m.right - xc;
      let cxM, cxF, labelX, labelAnchor;
      if (leftRoom >= w.male + pad && rightRoom >= w.female + pad) {
        cxM = xc - pad - w.male / 2; cxF = xc + pad + w.female / 2; labelX = xc; labelAnchor = "middle";
      } else if (rightRoom >= leftRoom) {
        cxM = xc + pad + w.male / 2; cxF = cxM + w.male / 2 + 6 + w.female / 2; labelX = xc - 8; labelAnchor = "end";
      } else {
        cxF = xc - pad - w.female / 2; cxM = cxF - w.female / 2 - 6 - w.male / 2; labelX = xc + 8; labelAnchor = "start";
      }
      const cx = { male: cxM, female: cxF };

      figs.attr("tabindex", 0).style("pointer-events", null).attr("aria-label", plain(tip(focus)))
        .on("pointerenter pointermove", (event) => showTooltip(event, tip(focus)))
        .on("pointerleave blur", hideTooltip)
        .on("click", (event) => { event.stopPropagation(); showTooltip(event, tip(focus)); });
      figs.each(function (sex) {
        const body = d3.select(this).select(".body");
        if (!body.attr("transform")) body.attr("transform", `translate(${cx[sex]},${y0}) scale(${sy[sex] * aspect},0.001)`);
        body.transition(t).attr("transform", `translate(${cx[sex]},${y0}) scale(${sy[sex] * aspect},${sy[sex]})`);
      });
      figs.transition(t).attr("opacity", 1);

      figMark.transition(t).attr("x1", (sex) => cx[sex]).attr("x2", xc).attr("y1", (sex) => y(focus[sex])).attr("y2", (sex) => y(focus[sex])).attr("opacity", 1);
      figLabel.text((sex) => (s.intro ? sex : f1(focus[sex])))
        .transition(t).attr("x", (sex) => cx[sex]).attr("y", (sex) => y(focus[sex]) - 10).attr("opacity", 1);
      const yM = y(focus.male);
      const yF = y(focus.female);
      gapBar.transition(t).attr("x", xc - 3).attr("width", 6).attr("y", yM).attr("height", Math.max(0, yF - yM)).attr("opacity", s.intro ? 0 : 1);
      gapLabel.text(`+${f1(focus.gap)}`).attr("text-anchor", labelAnchor)
        .transition(t).attr("x", labelX).attr("y", labelAnchor === "middle" ? yM - 22 : (yM + yF) / 2 + 5).attr("opacity", s.intro ? 0 : 1);
    } else {
      figs.transition(t).attr("opacity", 0);
      figs.attr("tabindex", -1).style("pointer-events", "none");
      for (const sel of [figMark, figLabel, gapBar, gapLabel]) sel.transition(t).attr("opacity", 0);
    }

    // Year line under the figures
    cursor.transition(t).attr("x1", x(focus?.year ?? last.year)).attr("x2", x(focus?.year ?? last.year))
      .attr("y1", m.top).attr("y2", y0 + 4).attr("opacity", focus ? 0.9 : 0);
    cursorLabel.text(focus ? focus.year : "").transition(t)
      .attr("x", x(focus?.year ?? last.year)).attr("y", y0 + 24).attr("opacity", focus && !narrow ? 1 : 0);
    gx.selectAll(".tick text").style("visibility", (yr) => (focus && !narrow && Math.abs(x(yr) - x(focus.year)) < 40 ? "hidden" : null));

    // Last-step annotations
    endLabels.text((sex) => `${narrow ? (sex === "male" ? "M" : "F") : sex.toUpperCase()} ${f1(last[sex])}`)
      .attr("x", x(last.year) + 10).attr("y", (sex) => y(last[sex]) + (sex === "male" ? -2 : 12));
    const px = x(peak.year);
    const py = y(peak.female);
    peakLine.attr("x1", px).attr("y1", py + 8).attr("x2", px).attr("y2", py + 44);
    peakText.attr("text-anchor", "middle").attr("x", px).attr("y", py + 58).text(`${f1(peak.gap)} yrs (${peak.year})`);
    const by = y0 + 34;
    const bracket = (a, b) => `M${x(a) - 4},${by - 6}V${by}H${x(b) + 4}V${by - 6}`;
    avgBracket.attr("d", bracket(AVG[0], AVG[1]));
    avgText.attr("x", (x(AVG[0]) + x(AVG[1])) / 2).attr("y", by + 16).text(narrow ? `avg gap ${f1(avgGap)}` : `${AVG[0]}–${String(AVG[1]).slice(2)} avg gap ${f1(avgGap)} yrs`);
    lateBracket.attr("d", bracket(lateYears[0].year, last.year));
    lateText.attr("x", width - 4).attr("y", by + 34)
      .text(narrow ? lateYears.map((d) => f1(d.gap)).join("·") : `gap ${lateYears[0].year}–${String(last.year).slice(2)}: ${lateYears.map((d) => f1(d.gap)).join(" · ")}`);
    gNotes.transition(t).attr("opacity", s.all ? 1 : 0);

    setCaption(s);
  }

  document.addEventListener("click", (e) => { if (!el.contains(e.target)) hideTooltip(); });
  onResize(el, () => { width = el.clientWidth; height = el.clientHeight; render(false); });

  return {
    onStep(i, animate) {
      step = i;
      hideTooltip();
      render(animate);
    },
  };
}
