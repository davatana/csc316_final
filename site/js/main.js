import { survivalChart } from "./charts/survival.js";
import { cascadeChart } from "./charts/cascade.js";
import { scrollSteps, stepNav } from "./lib.js";

const DATA = "../data/";

const [trend, eras, studies, cascade, regions, life, modulators] = await Promise.all([
  d3.csv(DATA + "us_median_survival_trend.csv", d3.autoType),
  d3.csv(DATA + "us_survival_regression_by_era.csv", d3.autoType),
  d3.csv(DATA + "median_survival_age_by_study.csv", d3.autoType),
  d3.csv(DATA + "global_cascade_2020.csv", d3.autoType),
  d3.csv(DATA + "diagnosed_by_region_2020.csv", d3.autoType),
  d3.csv(DATA + "us_life_expectancy.csv", d3.autoType),
  d3.csv(DATA + "cftr_modulators.csv", d3.autoType),
]);

const survival = survivalChart(document.querySelector("#survival .graphic"), { trend, eras, studies, life, modulators });
const survivalSection = document.querySelector("#survival");
let nav;
const scroller = scrollSteps(survivalSection, (i) => { survival.setStep(i); nav?.set(i); });
nav = stepNav(survivalSection, scroller);
nav.set(0);
cascadeChart(document.querySelector("#cascade .graphic"), { cascade, regions });
