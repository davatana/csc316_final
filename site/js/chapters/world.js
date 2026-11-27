// Tab 4: one interactive world map of CF in 2020 (Guo et al. 2022 + supplement).
// Color = diagnosed patients per 10,000 people · hatch = no data · red bubble = estimated undiagnosed people.
// Click a country (or search for it) to see every field we have for it in the side panel.
import { showTooltip, hideTooltip, onResize, prefersReducedMotion } from "../lib.js";

const WORLD = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";

export async function init(root, DATA) {
  const [diagnosed, totals, cascade, access, regions, world] = await Promise.all([
    d3.csv(DATA + "diagnosed_by_country.csv", d3.autoType),
    d3.csv(DATA + "total_estimate_by_country.csv", d3.autoType),
    d3.csv(DATA + "global_cascade_2020.csv", d3.autoType),
    d3.csv(DATA + "elx_tez_iva_access_calc_2020.csv", d3.autoType),
    d3.csv(DATA + "diagnosed_by_region_2020.csv", d3.autoType),
    d3.json(WORLD),
  ]);

  // Our country names → the names used in world-atlas (everything else matches exactly).
  const MAP_NAME = {
    "Central African Republic": "Central African Rep.", "Cote d'Ivoire": "Côte d'Ivoire",
    "Democratic Republic of the Congo": "Dem. Rep. Congo", "Equatorial Guinea": "Eq. Guinea",
    "Eswatini": "eSwatini", "Republic of the Congo": "Congo", "South Sudan": "S. Sudan",
    "Bosnia and Herzegovina": "Bosnia and Herz.", "North Macedonia": "Macedonia",
    "Dominican Republic": "Dominican Rep.", "United States": "United States of America",
  };
  const REGION_LABELS = {
    africa: "Africa", asia: "Asia", australasia: "Australasia",
    europe: "Europe", north_america: "North America", south_america: "South America",
  };
  const SOURCE_LABELS = { registry: "National registry", literature: "Published study", cf_expert: "CF expert estimate", no_data: "No data" };
  const fmt = d3.format(",");
  const fmt2 = d3.format(".2f");
  const fmt3 = (v) => (v < 0.01 ? v.toFixed(3) : v.toFixed(2));
  const DURATION = prefersReducedMotion() ? 0 : 750;

  // ---------- join the two country tables
  const totalByIso = new Map(totals.map((d) => [d.iso3, d]));
  const countries = diagnosed.map((d) => {
    const t = totalByIso.get(d.iso3);
    const undiagnosed = t && d.diagnosed_patients != null ? t.total_estimate - d.diagnosed_patients : null;
    return { ...d, total: t, undiagnosed, mapName: MAP_NAME[d.country] ?? d.country };
  });
  const byMapName = new Map(countries.map((d) => [d.mapName, d]));
  const withPrev = countries.filter((d) => d.diagnosed_prevalence_per_10k != null)
    .sort((a, b) => b.diagnosed_prevalence_per_10k - a.diagnosed_prevalence_per_10k);
  withPrev.forEach((d, i) => (d.rank = i + 1));

  const get = (metric, scope = "world") => cascade.find((d) => d.metric === metric && d.scope === scope);
  const W = {
    total: get("people_with_cf_estimated"),
    diagnosed: get("people_with_cf_diagnosed").value,
    undiagnosed: get("people_with_cf_undiagnosed_estimated").value,
    trikafta: get("people_on_elx_tez_iva").value,
    trikaftaUS: get("people_on_elx_tez_iva", "united_states").value,
    trikaftaEU: get("people_on_elx_tez_iva", "europe").value,
    noData: countries.filter((d) => d.diagnosed_source === "no_data").length,
  };
  const otherShare = access.find((d) => d.metric === "vertex_revenue_share" && d.region === "other_ex_us" && d.year === 2020)?.value;



  // ---------- scales
  const BINS = [0.05, 0.2, 0.5, 1];
  const color = d3.scaleThreshold().domain(BINS).range(["var(--seq-1)", "var(--seq-2)", "var(--seq-3)", "var(--seq-4)", "var(--seq-5)"]);
  const maxUnd = d3.max(countries, (d) => d.undiagnosed ?? 0);
  const radius = d3.scaleSqrt().domain([0, maxUnd]);

  // ---------- map
  const graphic = root.querySelector(".map-graphic");
  const el = graphic.querySelector(".chart");
  const panel = root.querySelector(".panel");
  const features = topojson.feature(world, world.objects.countries).features
    .filter((f) => f.properties.name !== "Antarctica");
  features.forEach((f) => (f.data = byMapName.get(f.properties.name)));
  const featureByIso = new Map(features.filter((f) => f.data).map((f) => [f.data.iso3, f]));

  const svg = d3.select(el).append("svg").attr("role", "img");
  const defs = svg.append("defs");
  defs.append("pattern").attr("id", "nodata").attr("width", 5).attr("height", 5)
    .attr("patternUnits", "userSpaceOnUse").attr("patternTransform", "rotate(45)")
    .call((p) => p.append("rect").attr("width", 5).attr("height", 5).attr("fill", "var(--land-empty)"))
    .append("line").attr("y2", 5).attr("stroke", "var(--text-muted)").attr("stroke-width", 1).attr("opacity", 0.55);
  const gZoom = svg.append("g");
  const spherePath = gZoom.append("path").attr("class", "sphere");
  const gratPath = gZoom.append("path").attr("class", "graticule");
  const gCountries = gZoom.append("g");
  const gBubbles = gZoom.append("g");
  const gLabels = gZoom.append("g");

  const projection = d3.geoEqualEarth();
  const path = d3.geoPath(projection);
  let width = 0;
  let height = 0;
  let selected = null;
  let k = 1;

  const fillFor = (f) => {
    const d = f.data;
    if (!d) return "var(--land-empty)";                 // territory not in the study
    if (d.diagnosed_prevalence_per_10k == null) return "url(#nodata)";
    return color(d.diagnosed_prevalence_per_10k);
  };

  function tipHtml(d) {
    if (!d) return "";
    const lines = [`<strong>${d.country}</strong>`];
    if (d.diagnosed_prevalence_per_10k != null) {
      lines.push(`${fmt(d.diagnosed_patients)} diagnosed · ${fmt3(d.diagnosed_prevalence_per_10k)} per 10,000`);
    } else lines.push(`<span class="muted">No diagnosed count found</span>`);
    if (d.undiagnosed != null) lines.push(`<span style="color:var(--miss)">≈${fmt(d.undiagnosed)} undiagnosed (est.)</span>`);
    if (d.total?.pct_diagnosed != null) lines.push(`${d.total.pct_diagnosed}% of cases diagnosed`);
    lines.push(`<span class="muted">${SOURCE_LABELS[d.diagnosed_source]} · click for details</span>`);
    return lines.join("<br>");
  }

  function hoverOn(event, f) {
    gCountries.selectAll(".country").classed("is-hover", (g) => g === f);
    if (f.data) showTooltip(event, tipHtml(f.data));
  }
  function hoverOff() {
    gCountries.selectAll(".country").classed("is-hover", false);
    hideTooltip();
  }

  function draw() {
    if (!width || !height) return;
    projection.fitExtent([[4, 4], [width - 4, height - 4]], { type: "Sphere" });
    spherePath.attr("d", path({ type: "Sphere" }));
    gratPath.attr("d", path(d3.geoGraticule10()));
    radius.range([0, Math.max(18, Math.min(width, height) * 0.075)]);

    gCountries.selectAll("path.country").data(features, (f) => f.id + f.properties.name)
      .join((enter) => enter.append("path").attr("class", "country")
        .attr("tabindex", (f) => (f.data ? 0 : null))
        .attr("aria-label", (f) => (f.data ? tipHtml(f.data).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : null))
        .on("pointerenter pointermove", hoverOn)
        .on("pointerleave", hoverOff)
        .on("click", (event, f) => { event.stopPropagation(); if (f.data) select(f.data.iso3); })
        .on("keydown", (event, f) => { if ((event.key === "Enter" || event.key === " ") && f.data) { event.preventDefault(); select(f.data.iso3); } }))
      .attr("d", path)
      .attr("fill", fillFor)
      .classed("is-selected", (f) => f.data && f.data.iso3 === selected);

    // Undiagnosed bubbles, biggest first so small ones stay clickable on top.
    const bubbles = countries.filter((d) => d.undiagnosed > 0 && featureByIso.has(d.iso3))
      .map((d) => ({ d, c: path.centroid(featureByIso.get(d.iso3)) }))
      .sort((a, b) => b.d.undiagnosed - a.d.undiagnosed);
    gBubbles.selectAll("circle").data(bubbles, (b) => b.d.iso3)
      .join((enter) => enter.append("circle").attr("class", "bubble")
        .on("pointerenter pointermove", (event, b) => showTooltip(event, tipHtml(b.d)))
        .on("pointerleave", hideTooltip)
        .on("click", (event, b) => { event.stopPropagation(); select(b.d.iso3); }))
      .attr("cx", (b) => b.c[0]).attr("cy", (b) => b.c[1])
      .attr("r", (b) => radius(b.d.undiagnosed) / Math.sqrt(k));

    // Label only the bubbles big enough to carry one.
    gLabels.selectAll("text").data(bubbles.filter((b) => b.d.undiagnosed >= 3000), (b) => b.d.iso3)
      .join("text").attr("class", "bubble-label").attr("text-anchor", "middle")
      .attr("x", (b) => b.c[0]).attr("y", (b) => b.c[1] + 4)
      .style("font-size", `${11 / k}px`).style("stroke-width", `${3 / k}px`)
      .text((b) => `${b.d.country === "United States" ? "US" : b.d.country} ≈${fmt(Math.round(b.d.undiagnosed / 100) * 100)}`);
  }

  // ---------- zoom & pan
  const zoom = d3.zoom().scaleExtent([1, 14]).on("zoom", (event) => {
    k = event.transform.k;
    gZoom.attr("transform", event.transform);
    gBubbles.selectAll("circle").attr("r", (b) => radius(b.d.undiagnosed) / Math.sqrt(k));
    gLabels.selectAll("text").style("font-size", `${11 / k}px`).style("stroke-width", `${3 / k}px`)
      .attr("opacity", k > 5 ? 0 : 1);
    hideTooltip();
  });
  svg.call(zoom).on("dblclick.zoom", null);
  svg.on("click", () => select(null));

  function zoomTo(f) {
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    const scale = Math.min(10, 0.6 / Math.max((x1 - x0) / width, (y1 - y0) / height));
    const t = d3.zoomIdentity.translate(width / 2, height / 2).scale(Math.max(1.5, scale)).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    svg.transition().duration(DURATION).call(zoom.transform, t);
  }
  root.querySelector(".zoom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-zoom]");
    if (!b) return;
    const t = svg.transition().duration(DURATION / 2);
    if (b.dataset.zoom === "in") zoom.scaleBy(t, 1.6);
    else if (b.dataset.zoom === "out") zoom.scaleBy(t, 1 / 1.6);
    else { svg.transition().duration(DURATION).call(zoom.transform, d3.zoomIdentity); select(null); }
  });

  // ---------- search
  const input = root.querySelector(".search input");
  root.querySelector("#country-list").innerHTML =
    countries.map((d) => `<option value="${d.country}">`).sort().join("");
  input.addEventListener("change", () => {
    const d = countries.find((c) => c.country.toLowerCase() === input.value.trim().toLowerCase());
    if (d) { select(d.iso3, true); input.blur(); }
  });

  // ---------- side panel
  function bar(parts) {
    return `<div class="bar">${parts.map((p) => `<i style="width:${p.share * 100}%;background:${p.color}"></i>`).join("")}</div>`;
  }

  function worldPanel() {
    const maxReg = d3.max(regions, (r) => r.diagnosed_patients);
    const dShare = W.diagnosed / W.total.value;
    const tShare = W.trikafta / W.total.value;
    return `
      <h2>The world</h2>
      <p class="where">2020 · 158 countries studied</p>
      <dl>
        <dt>Estimated living with CF</dt><dd>${fmt(W.total.value)}</dd>
        <dt>Range</dt><dd>${fmt(W.total.low)}–${fmt(W.total.high)}</dd>
        <dt>Diagnosed</dt><dd>${fmt(W.diagnosed)}</dd>
        <dt>Never diagnosed (est.)</dt><dd style="color:var(--miss)">${fmt(W.undiagnosed)}</dd>
        <dt>On Trikafta, end of 2020</dt><dd style="color:var(--drug)">${fmt(W.trikafta)}</dd>
      </dl>
      ${bar([{ share: tShare, color: "var(--drug)" }, { share: dShare - tShare, color: "var(--seq-3)" }, { share: 1 - dShare, color: "var(--bubble)" }])}
      <div class="bar-key"><span>on Trikafta ${Math.round(tShare * 100)}%</span><span>diagnosed ${Math.round(dShare * 100)}%</span><span>undiagnosed ${Math.round((1 - dShare) * 100)}%</span></div>
      <p class="section">Diagnosed patients by region</p>
      <div class="regions">${[...regions].sort((a, b) => b.diagnosed_patients - a.diagnosed_patients).map((r) => `
        <div class="region-row"><span>${REGION_LABELS[r.region]}</span><span class="track"><i style="width:${(r.diagnosed_patients / maxReg) * 100}%"></i></span><b>${fmt(r.diagnosed_patients)}</b></div>`).join("")}
      </div>
      <p class="section">Where the numbers come from</p>
      <dl>
        ${["registry", "literature", "cf_expert", "no_data"].map((s) => `<dt>${SOURCE_LABELS[s]}</dt><dd>${countries.filter((d) => d.diagnosed_source === s).length} countries</dd>`).join("")}
      </dl>
      <p class="note">Click a country or a bubble, or search above, to see its numbers.</p>`;
  }

  function countryPanel(d) {
    const t = d.total;
    const rows = [];
    rows.push(["Diagnosed patients", d.diagnosed_patients != null ? fmt(d.diagnosed_patients) : "—"]);
    rows.push(["Population (2018)", d.population_2018_thousands != null ? `${fmt(Math.round(d.population_2018_thousands / 100) / 10)}M` : "—"]);
    rows.push(["Diagnosed per 10,000", d.diagnosed_prevalence_per_10k != null ? fmt3(d.diagnosed_prevalence_per_10k) : "—"]);
    if (d.rank) rows.push(["Rank (of " + withPrev.length + " with data)", `#${d.rank}`]);
    let estimate = "";
    if (t) {
      const est = [
        ["Total estimate (incl. undiagnosed)", fmt(t.total_estimate)],
        t.total_low != null ? ["Range", `${fmt(t.total_low)}–${fmt(t.total_high)}`] : null,
        d.undiagnosed != null ? ["Never diagnosed (est.)", `<span style="color:var(--miss)">${fmt(d.undiagnosed)}</span>`] : null,
        t.pct_diagnosed != null ? ["Share diagnosed", `${t.pct_diagnosed}%`] : null,
        t.registry_coverage_pct != null ? ["Registry coverage", `${t.registry_coverage_pct}%`] : null,
      ].filter(Boolean);
      const share = t.pct_diagnosed != null ? t.pct_diagnosed / 100 : null;
      estimate = `<p class="section">Including the undiagnosed</p>
        <dl>${est.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>
        ${share != null ? bar([{ share, color: "var(--seq-4)" }, { share: 1 - share, color: "var(--bubble)" }]) +
          `<div class="bar-key"><span>diagnosed</span><span>undiagnosed</span></div>` : ""}
        <p class="note">Estimate source: ${SOURCE_LABELS[t.estimate_source] ?? t.estimate_source}.</p>`;
    } else if (d.diagnosed_source !== "no_data") {
      estimate = `<p class="note">No estimate of undiagnosed people was available for ${d.country}.</p>`;
    }

    let trikafta;
    if (d.iso3 === "USA") trikafta = `<strong style="color:var(--drug)">${fmt(W.trikaftaUS)}</strong> people were on Trikafta at the end of 2020, about ${Math.round((W.trikaftaUS / d.diagnosed_patients) * 100)}% of diagnosed patients.`;
    else if (d.region === "europe") trikafta = `Europe as a whole had about <strong style="color:var(--drug)">${fmt(W.trikaftaEU)}</strong> people on Trikafta at the end of 2020. There's no per-country split.`;
    else trikafta = `Guo et al. only estimate treated patients for the US and Europe. ${otherShare != null ? `Just ${otherShare}% of the maker's 2020 CF revenue came from anywhere else.` : ""}`;

    return `
      <button type="button" class="back">← World totals</button>
      <h2>${d.country}</h2>
      <p class="where">${REGION_LABELS[d.region]} · <span class="src">${SOURCE_LABELS[d.diagnosed_source]}</span></p>
      ${d.diagnosed_source === "no_data"
        ? `<p class="note">Guo et al. found no registry, published study or CF expert reporting a diagnosed count for ${d.country}. That doesn't mean there's no CF here, only that nobody has counted it.</p>`
        : `<dl>${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`}
      ${estimate}
      <p class="section">Trikafta</p>
      <p class="note">${trikafta}</p>`;
  }

  function select(iso3, zoomIn = false) {
    selected = iso3;
    gCountries.selectAll(".country").classed("is-selected", (f) => f.data && f.data.iso3 === iso3)
      .filter((f) => f.data && f.data.iso3 === iso3).raise();
    const d = countries.find((c) => c.iso3 === iso3);
    panel.innerHTML = d ? countryPanel(d) : worldPanel();
    panel.querySelector(".back")?.addEventListener("click", () => select(null));
    if (d && zoomIn && featureByIso.has(iso3)) zoomTo(featureByIso.get(iso3));
  }

  // ---------- legend
  function legend() {
    if (!width || !height) return;
    const labels = ["< 0.05", "0.05–0.2", "0.2–0.5", "0.5–1", "≥ 1"];
    const sizes = [1000, 10000, Math.round(maxUnd / 1000) * 1000];
    const rMax = radius(sizes[2]);
    graphic.querySelector(".map-legend").innerHTML = `
      <div><span class="lg-title">Diagnosed per 10,000 people</span>
        <div class="ramp">${labels.map((l, i) => `<span><i style="background:${color.range()[i]}"></i>${l}</span>`).join("")}</div></div>
      <div><span class="lg-title">&nbsp;</span>
        <span class="chip"><svg width="18" height="12"><rect width="18" height="12" fill="url(#nodata)" stroke="var(--border)"/></svg>no data</span></div>
      <div><span class="lg-title">Never diagnosed (estimated)</span>
        <svg width="${rMax * 2 + 120}" height="${rMax * 2 + 2}">${sizes.map((s) => {
          const r = radius(s);
          return `<circle cx="${rMax + 1}" cy="${rMax * 2 + 1 - r}" r="${r}" class="bubble"/>` +
            `<text x="${rMax * 2 + 10}" y="${rMax * 2 + 4 - r * 2}" fill="var(--text-secondary)" style="font:11px var(--mono)">${fmt(s)}</text>`;
        }).join("")}</svg></div>`;
  }

  onResize(el, () => {
    width = el.clientWidth;
    height = el.clientHeight;
    draw();
    legend();
  });
  select(null);
  document.addEventListener("click", (e) => { if (!el.contains(e.target)) hideTooltip(); });

  // Numbers in the header text
  const facts = { total: fmt(Math.round(W.total.value / 1000) * 1000), diagnosed: fmt(W.diagnosed), nodata: W.noData };
  root.querySelectorAll("[data-v]").forEach((n) => (n.textContent = facts[n.dataset.v]));
  return {};
}
