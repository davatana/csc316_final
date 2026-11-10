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
