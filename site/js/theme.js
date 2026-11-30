// Light/dark toggle in the top bar. The inline script in index.html's <head> sets the starting theme
// (saved choice, else the system setting) before first paint; this keeps it in step afterwards.
// Every colour is a CSS token, so switching data-theme on <html> re-colours the charts without a redraw.
import { prefersReducedMotion } from "./lib.js";

const KEY = "cf-world:theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

function saved() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

export function initThemeToggle(button) {
  const root = document.documentElement;

  function apply(theme) {
    root.dataset.theme = theme;
    const dark = theme === "dark";
    button.setAttribute("aria-pressed", String(dark));
    button.title = dark ? "Switch to light mode" : "Switch to dark mode";
  }
  apply(root.dataset.theme === "dark" ? "dark" : "light");

  button.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: still switches */ }
    // Cross-fade the page where supported; the icon animates either way.
    if (document.startViewTransition && !prefersReducedMotion()) document.startViewTransition(() => apply(next));
    else apply(next);
  });

  // Until the reader picks a theme, follow the system setting if it changes.
  systemDark.addEventListener("change", (e) => { if (!saved()) apply(e.matches ? "dark" : "light"); });
}
