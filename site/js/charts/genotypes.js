// The chart: 100 people drawn as their two CFTR copies, a genotype square that shows
// why two copies widen eligibility, an all-ancestry comparison, and a worldwide view.
// One instance runs the scrollytelling; a second one is the free explorer.
import { showTooltip, hideTooltip, onResize, prefersReducedMotion } from "../lib.js";

const DURATION = prefersReducedMotion() ? 0 : 750;
const STAGGER = prefersReducedMotion() ? 0 : 5;
const pct0 = (v) => `${Math.round(v * 100)}%`;
const pct1 = (v) => `${(v * 100).toFixed(1)}%`;
const COPY_NAMES = { F: "F508del", P: "another mutation (on the screening panel)", X: "another mutation (not on the 23-mutation panel)" };

let uid = 0;

export function genotypeChart(graphic, model) {
  const el = graphic.querySelector(".chart");
  const title = graphic.querySelector(".chart-title");
  const id = `g${uid++}`;

  const svg = d3.select(el).append("svg");
  const defs = svg.append("defs");
  defs.append("pattern").attr("id", `${id}-hatch`).attr("width", 6).attr("height", 6)
    .attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)")
    .append("line").attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 6)
    .attr("stroke", "var(--miss)").attr("stroke-width", 1.6);

  const gGrid = svg.append("g");
  const gBracket = svg.append("g").attr("opacity", 0);
  const bracketPath = gBracket.append("path").attr("fill", "none").attr("stroke", "var(--text-primary)").attr("stroke-width", 1.5);
  const bracketText = gBracket.append("text").attr("class", "lbl-strong").attr("text-anchor", "middle");
  const gSquare = svg.append("g").attr("opacity", 0);
  const gStats = svg.append("g");
  const gCompare = svg.append("g").attr("opacity", 0).style("pointer-events", "none");

  // ---- square scaffolding
  const sqCells = ["FF", "FO", "OF", "OO"].map((k) => gSquare.append("rect").attr("class", `cell-${k}`));
  const sqFrame = gSquare.append("rect").attr("fill", "none").attr("stroke", "var(--text-primary)").attr("stroke-width", 1.5);
  const sqTop = gSquare.append("text").attr("class", "lbl");
  const sqLeft = gSquare.append("text").attr("class", "lbl");
  const sqPTop = gSquare.append("text").attr("class", "lbl-strong").attr("text-anchor", "middle");
  const sqPLeft = gSquare.append("text").attr("class", "lbl-strong").attr("text-anchor", "end");
  const sqFF = gSquare.append("text").attr("class", "lbl").attr("text-anchor", "middle");
  const sqOO = gSquare.append("text").attr("class", "lbl-strong").attr("text-anchor", "middle").attr("fill", "var(--miss)");
  const sqFormula = gSquare.append("text").attr("class", "formula");

  let scene = null;
  let width = 0;
  let height = 0;
  let layout = null;

  function computeLayout(sq) {
    const narrow = width < 620;
    const L = { narrow };
    if (!narrow) {
      L.grid = Math.max(160, Math.min(height - 24, (width - 60) * (sq ? 0.52 : 0.6)));
      L.gx = 34;
      L.gy = Math.max(0, (height - L.grid) / 2);
      const sideX = L.gx + L.grid + 48;
      const sideW = width - sideX;
      L.sq = Math.max(80, Math.min(sideW - 30, height * 0.46));
      L.sqx = sideX + 22;
      L.sqy = L.gy + 34;
      L.statX = sideX;
      L.statY = sq ? L.sqy + L.sq + 84 : L.gy + L.grid * 0.3;
    } else {
      L.grid = Math.max(140, Math.min(width - 30, height * 0.58));
      L.gx = 26;
      L.gy = 4;
      const below = L.gy + L.grid + 18;
      L.sq = Math.max(60, Math.min(height - below - 46, width * 0.42));
      L.sqx = 22;
      L.sqy = below + 22;
      L.statX = sq ? L.sqx + L.sq + 24 : L.gx;
      L.statY = sq ? L.sqy + 20 : below + 30;
    }
    L.cell = L.grid / 10;
    return L;
  }

  // ---- one person = two capsules, a bridge + dot when Trikafta can bind, and a halo cell.
  function glyphState(d, s) {
    if (s.mode === "world") {
      const st = d.status;
      return {
        a: st === "treated" ? "var(--ink)" : "var(--surface)",
        stroke: st === "undiagnosed" ? "var(--text-muted)" : "var(--ink)",
        dash: st === "undiagnosed" ? "2 2.5" : null,
        opacity: st === "undiagnosed" ? 0.75 : 1,
        drug: st === "treated", halo: st === "treated",
        b: st === "treated" ? "var(--ink)" : "var(--surface)",
      };
    }
    const fill = (c) => (!s.alleles ? "var(--other)" : c === "F" ? "var(--ink)" : c === "X" && s.panel ? "var(--off)" : "var(--other)");
    const xStroke = (c) => (s.alleles && s.panel && c === "X");
    return {
      a: fill(d.a), b: fill(d.b),
      strokeA: xStroke(d.a), strokeB: xStroke(d.b),
      drug: s.drug && d.eligible, halo: s.drug && d.eligible, opacity: 1,
    };
  }

  function tipHtml(d) {
    if (scene.mode === "world") {
      const text = { treated: "Taking Trikafta (end of 2020)", diagnosed: "Diagnosed, not on Trikafta", undiagnosed: "Never diagnosed (estimated)" }[d.status];
      return `<strong>Person ${d.i + 1} of 100</strong><br>${text}<br><span class="muted">Worldwide, 2020 · Guo et al. 2022</span>`;
    }
    const g = model.groups[scene.group];
    if (!scene.alleles) return `<strong>Person ${d.i + 1} of 100</strong><br>Two CFTR copies with disease-causing mutations`;
    return `<strong>Person ${d.i + 1} of 100</strong> · ${g.label}<br>Copy 1: ${COPY_NAMES[d.a]}<br>Copy 2: ${COPY_NAMES[d.b]}` +
      (scene.drug ? `<br><strong style="color:${d.eligible ? "var(--drug)" : "var(--miss)"}">${d.eligible ? "Trikafta eligible" : "Not eligible: no F508del copy"}</strong>` : "");
  }

  function drawGrid(t) {
    const L = layout;
    const s = scene;
    const people = s.mode === "world" ? model.world.people : model.groups[s.group].people;
    const c = L.cell;
    const capW = c * 0.2;
    const capH = c * 0.6;
    const gap = c * 0.1;

    const sel = gGrid.selectAll("g.person").data(people, (d) => d.i).join((enter) => {
      const g = enter.append("g").attr("class", "person").attr("tabindex", 0).attr("role", "img");
      g.append("rect").attr("class", "halo").attr("rx", 4);
      g.append("rect").attr("class", "copy-a");
      g.append("rect").attr("class", "copy-b");
      g.append("line").attr("class", "bridge").attr("stroke", "var(--drug)").attr("stroke-linecap", "round");
      g.append("circle").attr("class", "dot").attr("fill", "var(--drug)");
      g.on("pointerenter pointermove", (event, d) => showTooltip(event, tipHtml(d)))
        .on("pointerleave blur", hideTooltip)
        .on("click", (event, d) => { event.stopPropagation(); showTooltip(event, tipHtml(d)); })
        .on("focus", function (event, d) { const r = this.getBoundingClientRect(); showTooltip({ clientX: r.right, clientY: r.bottom }, tipHtml(d)); });
      return g;
    });

    sel.attr("transform", (d) => `translate(${L.gx + (d.i % 10) * c},${L.gy + Math.floor(d.i / 10) * c})`)
      .attr("aria-label", (d) => tipHtml(d).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());

    sel.each(function (d) {
      const st = glyphState(d, s);
      const g = d3.select(this);
      const delay = t.duration() ? d.i * STAGGER : 0;
      const cx = c / 2;
      const y0 = (c - capH) / 2 + c * 0.04;
      g.select(".halo").attr("x", 1).attr("y", 1).attr("width", c - 2).attr("height", c - 2)
        .attr("fill", "var(--drug-soft)").attr("stroke", "none")
        .transition(t).delay(delay).attr("opacity", st.halo ? 1 : 0);
      for (const [cls, x, fill, stroked] of [["copy-a", cx - gap / 2 - capW, st.a, st.strokeA], ["copy-b", cx + gap / 2, st.b, st.strokeB]]) {
        const r = g.select(`.${cls}`).attr("x", x).attr("y", y0).attr("width", capW).attr("height", capH).attr("rx", capW / 2);
        const worldStroke = s.mode === "world";
        r.attr("stroke-dasharray", worldStroke ? st.dash : stroked ? "2 2" : null)
          .attr("stroke-width", worldStroke || stroked ? 1.2 : 0)
          .attr("stroke", worldStroke ? st.stroke : "var(--text-muted)")
          .transition(t).delay(delay).attr("fill", fill).attr("opacity", st.opacity);
      }
      g.select(".bridge").attr("x1", cx - gap / 2 - 1).attr("x2", cx + gap / 2 + 1)
        .attr("y1", y0 + capH / 2).attr("y2", y0 + capH / 2).attr("stroke-width", Math.max(2, c * 0.06))
        .transition(t).delay(delay).attr("opacity", st.drug ? 1 : 0);
      g.select(".dot").attr("cx", cx).attr("cy", y0 - c * 0.07).attr("r", Math.max(1.5, c * 0.045))
        .transition(t).delay(delay).attr("opacity", st.drug ? 1 : 0);
    });

    // Bracket down the left edge covering the highlighted rows.
    const n = s.mode === "world" ? model.world.nTrk : model.groups[s.group].nEligible;
    const show = s.mode === "world" || s.drug;
    const rows = Math.ceil(n / 10);
    const top = L.gy + 2;
    const bot = L.gy + rows * c - 2;
    const bx = L.gx - 10;
    bracketPath.transition(t).attr("d", `M${bx + 6},${top}H${bx}V${bot}H${bx + 6}`);
    bracketText.text(rows < 4 ? `${n}` : s.mode === "world" ? `${n} ON TRIKAFTA` : `${n} ELIGIBLE`)
      .style("font-size", L.narrow ? "10px" : null)
      .transition(t).attr("transform", `translate(${bx - 8},${(top + bot) / 2}) rotate(-90)`);
    gBracket.transition(t).attr("opacity", show && s.mode !== "compare" ? 1 : 0);
  }

  function drawSquare(t) {
    const L = layout;
    const g = model.groups[scene.group];
    const S = L.sq;
    const a = g.p * S;
    const [FF, FO, OF, OO] = sqCells;
    gSquare.attr("transform", `translate(${L.sqx},${L.sqy})`);
    FF.transition(t).attr("x", 0).attr("y", 0).attr("width", a).attr("height", a).attr("fill", "var(--drug)").attr("opacity", 0.55);
    FO.transition(t).attr("x", 0).attr("y", a).attr("width", a).attr("height", S - a).attr("fill", "var(--drug-soft)").attr("opacity", 1);
    OF.transition(t).attr("x", a).attr("y", 0).attr("width", S - a).attr("height", a).attr("fill", "var(--drug-soft)").attr("opacity", 1);
    OO.transition(t).attr("x", a).attr("y", a).attr("width", S - a).attr("height", S - a).attr("fill", `url(#${id}-hatch)`).attr("opacity", 1);
    for (const cell of sqCells) cell.attr("stroke", "var(--surface)").attr("stroke-width", 1.5);
    sqFrame.attr("width", S).attr("height", S);
    sqTop.attr("x", S).attr("y", -8).attr("text-anchor", "end").text("copy 1 →")
      .transition(t).attr("opacity", a / 2 + 48 < S - 62 ? 1 : 0);
    sqLeft.attr("transform", `translate(-10,${S}) rotate(-90)`).text("copy 2 →");
    sqPTop.text(`F508del ${pct0(g.p)}`).transition(t).attr("x", a / 2).attr("y", -8);
    sqPLeft.text(pct0(g.p)).transition(t).attr("x", -4).attr("y", a / 2 + 4).attr("opacity", a > 24 ? 1 : 0);
    sqFF.text(a > 60 ? "both F508del" : "").transition(t).attr("x", a / 2).attr("y", a / 2 + 4);
    sqOO.text(`${pct1((1 - g.p) ** 2)} miss`).style("font-size", S < 140 ? "10px" : null)
      .transition(t).attr("x", a + (S - a) / 2).attr("y", a + (S - a) / 2 + 4);
    sqFormula.text(`1 − (1 − ${g.p.toFixed(2)})² = ${pct1(g.eligible)}`)
      .style("font-size", S < 160 ? "11px" : null)
      .attr("x", 0).attr("y", S + 24);
    gSquare.transition(t).attr("opacity", scene.square && scene.mode === "grid" ? 1 : 0);
  }

  function drawStats(t) {
    const L = layout;
    const s = scene;
    let lines;
    if (s.mode === "world") {
      const w = model.world;
      lines = [
        { big: w.nTrk, cls: "drug", text: "on Trikafta", sub: `${d3.format(",")(w.treated)} people, end of 2020` },
        { big: w.nDiag, text: "diagnosed, not on it", sub: `${d3.format(",")(w.diagnosed - w.treated)} people` },
        { big: w.nUnd, text: "never diagnosed", sub: `≈${d3.format(",")(w.total - w.diagnosed)} people (estimate)`, ghost: true },
      ];
    } else {
      const g = model.groups[s.group];
      if (!s.alleles) lines = [{ big: 100, text: "people with CF", sub: "200 CFTR copies, all mutated" }];
      else if (!s.drug) lines = [
        { big: g.fCopies, text: "of 200 copies are F508del", sub: `${pct1(g.p)} of CF copies · Brennan 2016` },
      ];
      else lines = [
        { big: g.nEligible, cls: "drug", text: "eligible for Trikafta", short: "eligible", sub: `at least one F508del copy (${pct1(g.eligible)})` },
        { big: g.nNone, cls: "miss", text: "left out", short: "left out", sub: "no F508del copy" },
      ];
    }
    const lineH = L.narrow ? 46 : 64;
    // In a narrow layout with the square, stats sit beside it; one or two lines fit.
    const shown = L.narrow && s.square ? lines.slice(0, 2) : lines;
    const rows = gStats.selectAll("g.stat").data(shown, (_, i) => i).join((enter) => {
      const g = enter.append("g").attr("class", "stat").attr("opacity", 0);
      g.append("text").attr("class", "big");
      g.append("text").attr("class", "lbl-strong stat-text");
      g.append("text").attr("class", "lbl stat-sub");
      return g;
    });
    const bigW = L.narrow ? 46 : 72;
    rows.attr("transform", (_, i) => `translate(${L.statX},${L.statY + i * lineH})`)
      .transition(t).attr("opacity", s.mode === "compare" ? 0 : 1);
    rows.select(".big").attr("class", (d) => `big ${d.cls ?? ""}`)
      .style("font-size", L.narrow ? "22px" : null)
      .style("fill", (d) => (d.cls === "miss" ? "var(--miss)" : null))
      .attr("opacity", (d) => (d.ghost ? 0.55 : 1))
      .text((d) => d.big);
    const tight = L.narrow && s.square;
    rows.select(".stat-text").attr("x", bigW).attr("y", tight ? -4 : -12).text((d) => (tight ? d.short ?? d.text : d.text))
      .style("font-size", L.narrow ? "11px" : null);
    rows.select(".stat-sub").attr("x", bigW).attr("y", 4).text((d) => (tight ? "" : d.sub))
      .style("font-size", L.narrow ? "10px" : null);
  }

  function drawCompare(t) {
    const on = scene.mode === "compare";
    gCompare.transition(t).attr("opacity", on ? 1 : 0);
    gCompare.style("pointer-events", on ? null : "none");
    if (on && gGrid.attr("opacity") == null) gGrid.attr("opacity", 0);  // a compare-only chart never shows the grid
    gGrid.transition(t).attr("opacity", on ? 0 : 1);
    gGrid.style("pointer-events", on ? "none" : null);

    const narrow = width < 620;
    const groups = Object.values(model.groups).sort((a, b) => b.eligible - a.eligible);
    const m = { top: 40, right: narrow ? 16 : 150, bottom: 40, left: narrow ? 8 : 170 };
    const x = d3.scaleLinear().domain([0, 1]).range([m.left, width - m.right]);
    const y = d3.scalePoint().domain(groups.map((g) => g.key)).range([m.top + 20, height - m.bottom]).padding(0.5);

    gCompare.selectAll("g.axis").data([0]).join("g").attr("class", "axis")
      .attr("transform", `translate(0,${height - m.bottom})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat(d3.format(".0%")).tickSize(-(height - m.bottom - m.top)))
      .call((g) => g.select(".domain").remove());

    const ref = gCompare.selectAll("g.ref").data([0.9]).join((e) => {
      const g = e.append("g").attr("class", "ref");
      g.append("line").attr("stroke", "var(--text-primary)").attr("stroke-dasharray", "3 4");
      g.append("text").attr("class", "lbl-strong").attr("text-anchor", "middle");
      return g;
    });
    ref.select("line").attr("x1", x(0.9)).attr("x2", x(0.9)).attr("y1", m.top - 4).attr("y2", height - m.bottom);
    ref.select("text").attr("x", x(0.9)).attr("y", m.top - 10)
      .attr("text-anchor", narrow ? "end" : "middle").text(narrow ? "published “90%”" : "published: “up to 90%”");

    const rows = gCompare.selectAll("g.crow").data(groups, (g) => g.key).join((e) => {
      const g = e.append("g").attr("class", "crow");
      g.append("rect").attr("class", "hit").attr("fill", "transparent");
      g.append("text").attr("class", "lbl-strong name");
      g.append("line").attr("class", "span").attr("stroke", "var(--drug)").attr("stroke-width", 3).attr("stroke-linecap", "round");
      g.append("rect").attr("class", "missbar").attr("fill", `url(#${id}-hatch)`);
      g.append("circle").attr("class", "allele").attr("r", 6).attr("fill", "var(--surface)").attr("stroke", "var(--ink)").attr("stroke-width", 2);
      g.append("circle").attr("class", "elig").attr("r", 7).attr("fill", "var(--drug)");
      g.append("text").attr("class", "lbl-strong val");
      g.append("text").attr("class", "lbl side");
      return g;
    });
    rows.attr("transform", (g) => `translate(0,${y(g.key)})`);
    rows.select(".name").attr("x", narrow ? m.left : m.left - 14).attr("y", narrow ? -14 : 4)
      .attr("text-anchor", narrow ? "start" : "end").text((g) => g.label);
    // New rows start with both dots on the allele share, then the filled dot slides out to eligibility.
    const fresh = rows.filter(function () { return !this.__drawn; }).each(function () { this.__drawn = true; });
    fresh.select(".span").attr("x2", (g) => x(g.p));
    fresh.select(".elig").attr("cx", (g) => x(g.p));
    rows.select(".span").attr("x1", (g) => x(g.p));
    rows.select(".span").transition(t).delay((_, i) => (t.duration() ? 300 + i * 90 : 0)).attr("x2", (g) => x(g.eligible));
    rows.select(".missbar").attr("x", (g) => x(g.eligible) + 9).attr("y", -3).attr("height", 6)
      .attr("width", (g) => Math.max(0, x(1) - x(g.eligible) - 9)).attr("opacity", 0.8);
    rows.select(".allele").attr("cx", (g) => x(g.p));
    rows.select(".elig")
      .transition(t).delay((_, i) => (t.duration() ? 300 + i * 90 : 0)).attr("cx", (g) => x(g.eligible));
    rows.select(".val").attr("x", (g) => x(g.eligible)).attr("y", -12).attr("text-anchor", "middle").text((g) => pct0(g.eligible));
    rows.select(".side").attr("x", width - m.right + 14).attr("y", 4)
      .text((g) => (narrow || !g.birthOneIn ? "" : `1 in ${d3.format(",")(g.birthOneIn)} births`));
    rows.select(".hit").attr("x", 0).attr("y", -24).attr("width", width).attr("height", 40)
      .on("pointerenter pointermove", (event, g) => showTooltip(event,
        `<strong>${g.label}</strong><br>F508del: ${pct1(g.p)} of CF copies<br>Eligible (≥1 F508del): <strong>${pct1(g.eligible)}</strong><br>Left out: ${pct1(1 - g.eligible)}` +
        (g.birthOneIn ? `<br><span class="muted">CF in 1 in ${d3.format(",")(g.birthOneIn)} births</span>` : "")))
      .on("pointerleave", hideTooltip);

    gCompare.selectAll("g.clegend").data([0]).join((e) => {
      const g = e.append("g").attr("class", "clegend");
      g.append("circle").attr("r", 5).attr("fill", "var(--surface)").attr("stroke", "var(--ink)").attr("stroke-width", 2);
      g.append("text").attr("class", "lbl").attr("x", 10).attr("y", 4).text("F508del share of copies");
      g.append("circle").attr("r", 6).attr("cx", 190).attr("fill", "var(--drug)");
      g.append("text").attr("class", "lbl").attr("x", 201).attr("y", 4).text("people eligible");
      return g;
    }).attr("transform", `translate(${m.left + 6},${m.top - 26})`).attr("opacity", narrow ? 0 : 1);
  }

  function titleFor(s) {
    if (s.mode === "world") return `100 people with CF, worldwide (2020)<span class="sub">Estimated ${d3.format(",")(model.world.total)} people, scaled to 100 · Guo et al. 2022</span>`;
    if (s.mode === "compare") return `F508del share vs Trikafta eligibility, by ancestry<span class="sub">US ancestry groups · Brennan 2016 Table 2 · eligibility derived as 1 − (1 − p)²</span>`;
    const g = model.groups[s.group];
    return `100 people with CF · ${g.label}<span class="sub">Each person = their two CFTR copies · expected split from Brennan 2016</span>`;
  }

  function render(animate) {
    if (!width || !height || !scene) return;
    const t = svg.transition().duration(animate ? DURATION : 0).ease(d3.easeCubicInOut);
    layout = computeLayout(scene.square && scene.mode === "grid");
    title.innerHTML = titleFor(scene);
    drawGrid(t);
    drawSquare(t);
    drawStats(t);
    drawCompare(t);
  }

  document.addEventListener("click", (event) => { if (!el.contains(event.target)) hideTooltip(); });
  onResize(el, () => { width = el.clientWidth; height = el.clientHeight; render(false); });

  return {
    set(next, animate = true) {
      scene = { mode: "grid", group: "panethnic_us", alleles: true, drug: false, square: false, panel: false, ...next };
      hideTooltip();
      render(animate);
    },
  };
}
