# csc316_final

The world of CF: a data story about cystic fibrosis, built with D3 from the CSVs in `data/`. A storyboard home leads to three scrollytelling stories (Longer lives, Two copies, Around the world): each chart stays pinned while the story steps scroll past, and each step moves the chart on.

## How to run the code

There is no build step and nothing to install. The site is plain HTML, CSS and JavaScript (ES modules); the libraries load from CDNs, so you need an internet connection.

1. Clone the repo and `cd` into its root folder (`csc316_final/`).
2. Serve the repo root with any static web server. With Python 3:

   ```bash
   python3 -m http.server 8765
   ```

   (On Windows, use `python` or `py` if `python3` isn't found.) Serve the root, not `site/`: the site loads `../data/*.csv`. Opening `site/index.html` straight from disk won't work either, because browsers block `fetch` and ES modules on `file://` pages.
3. Open http://localhost:8765/site/ in a modern browser (Chrome, Firefox, Safari or Edge). Links to a story work too, e.g. http://localhost:8765/site/#survival.

Or view the published copy: https://davatana.github.io/csc316_final/

### Rebuilding the data (optional)

The CSVs in `data/` are already built. Three of them (`diagnosed_by_country.csv`, `total_estimate_by_country.csv`, `elx_tez_iva_access_calc_2020.csv`) come from the Guo et al. supplement and can be regenerated with Python 3's standard library only (no packages to install):

```bash
python3 scripts/extract_guo_supplement.py
```

## Libraries and external resources

| What | Version | Used for | Loaded from |
|---|---|---|---|
| [D3](https://d3js.org/) | 7.9.0 | All charts: scales, axes, shapes, transitions, data joins, CSV loading | cdnjs (`site/index.html`) |
| [TopoJSON client](https://github.com/topojson/topojson-client) | 3.0.2 | Turning the world-atlas TopoJSON into country shapes for the map | cdnjs (`site/index.html`) |
| [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth data) | 2.0.2, 1:50m | Country outlines on the Around the world map | jsDelivr (`site/js/chapters/world.js`) |
| [Google Fonts](https://fonts.google.com/): IBM Plex Sans, IBM Plex Mono, Inter, Playfair Display | – | Typography | Google Fonts (`site/index.html`) |

Everything else (scrollytelling, step navigation, tooltips, tab routing, the landing page's anatomy drawings, light/dark theme) is our own code in `site/js/`. The data script uses only the Python standard library (`csv`, `re`, `zipfile`, `xml.etree`, `pathlib`).

## GitHub Pages

The site is static (no build step) and is published straight from the `main` branch, repo root: https://davatana.github.io/csc316_final/ (the root `index.html` forwards to `site/`, keeping any `#tab`). `.nojekyll` tells Pages to serve the files as they are. Keep every path relative (`../data/...`, `css/...`) and match file-name case exactly, since Pages is case-sensitive.

## Layout

- `site/` is the main app, "The world of CF": one page with a storyboard home and three story tabs. Each tab is one of the stories with its own scrollytelling (chart pinned, steps scroll past): 01 Longer lives (US survival since 1990, including a step with male and female estimates from published US registry studies as dot pairs), 02 Two copies (Trikafta eligibility by ancestry), 03 Around the world (an interactive map of every country). The address links straight to a tab (`#survival`, `#genes`, `#world`). The former Him & her story (`#gap`, `chapters/gap.js`, `gap.css`) is still in the code but unlinked: no tab, card or link reaches it, and `#gap` falls back to the storyboard.
  - `site/index.html` holds all the story text. Each step is an `<article class="step" data-step="N">`.
  - `site/js/main.js` switches tabs, loads each tab's data the first time it is opened, and hooks its steps to its chart with `scrollSteps`/`stepNav` from `lib.js`. `site/js/chapters/*.js` set up each tab: `survival`, `genes`, `world` (and the unlinked `gap`).
  - `site/js/charts/` holds the charts: `survival.js` and `genotypes.js` + `model.js` (the 100-person grid, genotype square and comparison; eligibility is derived as 1 − (1 − p)²).
  - The Storyboard tab opens with a scroll-driven landing page in four frames: the body, the lungs, a dive into the alveoli (healthy, then CF mucus), and three story bubbles. `site/js/landing/anatomy.js` draws the chest as layered SVG (lobes, fissures, cardiac notch, recursive bronchial tree, pulmonary arteries in blue and veins in red), `site/js/landing/alveoli.js` the close-up, `site/js/landing.js` the camera, and `site/css/landing.css` the looks. The bubbles come from the `STORIES` array at the top of `landing.js` (title, subtitle, target tab, lobe); the caption wording is in `index.html`.
  - Shared colours (including each story's colour, `--story-1`…`--story-4`) are in `site/css/app.css`.
  - "Our sources": the floating button at the bottom right opens `#sources`, a plain page in `index.html` listing every source with links and what was taken from each. Update it when a dataset or source is added.
  - Light/dark mode: the sun/moon button in the top bar (`site/js/theme.js`) sets `data-theme` on `<html>`, and `app.css` swaps every colour token under `:root[data-theme="dark"]`. It follows the system setting until clicked, then remembers the choice. New colours should be tokens with a dark value too.
  - Returning to a tab always starts its story from step 1: `scrollSteps` returns `reset()`, and `main.js` calls it for the tab being entered.
  - `site/css/app.css` holds every color token and the shared layout; `survival.css`, `gap.css` and `world.css` are scoped to their tab's id.
- `data/` holds the cleaned data (see `data/README.md`). `scripts/` rebuilds the files that come from the Guo supplement.
