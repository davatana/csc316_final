# csc316_final

CF data story: a D3 site built from the CSVs in `data/`. Section 1 is scrollytelling: the survival chart stays pinned while the story steps scroll past, and each step changes one thing on the chart. Section 2 has buttons to switch between its views.

## Run the site

Serve the repo root (the site loads `../data/*.csv`, so opening the HTML file directly won't work):

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/site/

## GitHub Pages

The site is static (no build step) and is published straight from the `main` branch, repo root: https://davatana.github.io/csc316_final/ (the root `index.html` forwards to `site/`, keeping any `#tab`). `.nojekyll` tells Pages to serve the files as they are. Keep every path relative (`../data/...`, `css/...`) and match file-name case exactly, since Pages is case-sensitive.

## Layout

- `site/` is the main app, "The world of CF": one page with a storyboard home and four tabs. Each tab is one of the stories with its own scrollytelling (chart pinned, steps scroll past): 01 Longer lives (US survival since 1990), 02 Two copies (Trikafta eligibility by ancestry), 03 Him & her (the male/female survival gap, 1984–2024), 04 Around the world (an interactive map of every country). The address links straight to a tab (`#survival`, `#genes`, `#gap`, `#world`).
  - `site/index.html` holds all the story text. Each step is an `<article class="step" data-step="N">`.
  - `site/js/main.js` switches tabs, loads each tab's data the first time it is opened, and hooks its steps to its chart with `scrollSteps`/`stepNav` from `lib.js`. `site/js/chapters/*.js` set up each tab: `survival`, `genes`, `gap`, `world`.
  - `site/js/charts/` holds the charts: `survival.js` and `genotypes.js` + `model.js` (the 100-person grid, genotype square and comparison; eligibility is derived as 1 − (1 − p)²).
  - The Storyboard tab opens with a scroll-driven landing page in four frames: the body, the lungs, a dive into the alveoli (healthy, then CF mucus), and four story bubbles. `site/js/landing/anatomy.js` draws the chest as layered SVG (lobes, fissures, cardiac notch, recursive bronchial tree, pulmonary arteries in blue and veins in red), `site/js/landing/alveoli.js` the close-up, `site/js/landing.js` the camera, and `site/css/landing.css` the looks. The bubbles come from the `STORIES` array at the top of `landing.js` (title, subtitle, target tab, lobe); the caption wording is in `index.html`.
  - The site is light-only. Shared colours (including each story's colour, `--story-1`…`--story-4`) are in `site/css/app.css`.
  - Returning to a tab always starts its story from step 1: `scrollSteps` returns `reset()`, and `main.js` calls it for the tab being entered.
  - `site/css/app.css` holds every color token and the shared layout; `survival.css`, `gap.css` and `world.css` are scoped to their tab's id.
- `data/` holds the cleaned data (see `data/README.md`). `scripts/` rebuilds the files that come from the Guo supplement.
