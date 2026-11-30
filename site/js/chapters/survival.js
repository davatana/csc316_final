// Tab 1: the US survival scrollytelling.
import { survivalChart } from "../charts/survival.js";

export async function init(root, DATA) {
  const [trend, eras, studies, life, modulators, bySex] = await Promise.all([
    d3.csv(DATA + "us_median_survival_trend.csv", d3.autoType),
    d3.csv(DATA + "us_survival_regression_by_era.csv", d3.autoType),
    d3.csv(DATA + "median_survival_age_by_study.csv", d3.autoType),
    d3.csv(DATA + "us_life_expectancy.csv", d3.autoType),
    d3.csv(DATA + "cftr_modulators.csv", d3.autoType),
    d3.csv(DATA + "us_median_survival_by_sex_digitized.csv", d3.autoType),
  ]);
  const chart = survivalChart(root.querySelector(".scrolly .graphic"), { trend, eras, studies, life, modulators, bySex });
  return { onStep: (i, animate) => chart.setStep(i, animate) };
}
