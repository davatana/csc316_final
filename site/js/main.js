import { survivalChart } from "./charts/survival.js";
import { cascadeChart } from "./charts/cascade.js";

const DATA = "../data/";

const [trend, eras, studies, cascade, regions] = await Promise.all([
  d3.csv(DATA + "us_median_survival_trend.csv", d3.autoType),
  d3.csv(DATA + "us_survival_regression_by_era.csv", d3.autoType),
  d3.csv(DATA + "median_survival_age_by_study.csv", d3.autoType),
  d3.csv(DATA + "global_cascade_2020.csv", d3.autoType),
  d3.csv(DATA + "diagnosed_by_region_2020.csv", d3.autoType),
]);

survivalChart(document.querySelector("#survival .graphic"), { trend, eras, studies });
cascadeChart(document.querySelector("#cascade .graphic"), { cascade, regions });
