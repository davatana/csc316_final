# csc316_final

CF data story: a D3 site built from the CSVs in `data/`. Section 1 is scrollytelling: the survival chart stays pinned while the story steps scroll past, and each step changes one thing on the chart. Section 2 has buttons to switch between its views.

## Run the site

Serve the repo root (the site loads `../data/*.csv`, so opening the HTML file directly won't work):

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/site/

## Layout

- `site/index.html` holds the story text. Section 1's steps are the `<article class="step" data-step="N">` elements.
- `site/js/charts/survival.js` is section 1: US median survival age by era. The `STEPS` list at the top holds the one change each step makes.
- `site/js/charts/cascade.js` is section 2: global diagnosis and treatment, then breakdowns by region.
- `site/js/lib.js` has the scroll-step observer plus the view-button, tooltip and data-table helpers. Each chart's button labels are at the top of its file.
- `data/` holds the cleaned data (see `data/README.md`). `scripts/` rebuilds the files that come from the Guo supplement.
