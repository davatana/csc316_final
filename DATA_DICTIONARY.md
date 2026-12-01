# Data dictionary

All data was taken from published papers (PDFs in `Sources/`). An empty cell means the source didn't report that value. Units are in the column names: `_years` = years, `_pct` = percent, `_usd` = US dollars, `_per_10k` = per 10,000 people, `_one_in` = "1 in N" (stores N).

Almost every file also has these two fields:
- `source_id`: which paper the row came from (matches `sources.csv`)
- `location`: the table, page or section of that paper

## sources.csv
The papers we took data from.
- `source_id`: short ID used in the other files
- `first_author`, `year`, `title`, `journal`, `doi`: citation details
- `file`: path to our copy of the paper

## us_median_survival_trend.csv
US median survival age with CF, for six years (Rubin 2025).
- `year`: calendar year
- `median_survival_age_years`: median predicted survival age
- `era`: treatment era (`pre_modulator`, `iva_lum_tez`, `elx_tez_iva`)

## us_survival_regression_by_era.csv
How fast US median survival rose in each treatment era (Rubin 2025).
- `era`: treatment era
- `year_start`, `year_end`: years the era covers
- `slope_years_per_year`: years of survival gained per calendar year
- `ci95_low`, `ci95_high`: 95% confidence interval for the slope

## median_survival_age_by_study.csv
Median survival estimates from published studies in 6 countries (Rubin 2025, Harness-Brumley 2014, MacKenzie 2014).
- `country`: country studied
- `cited_study`: original study (author and year)
- `cited_ref`: that study's reference number in Rubin 2025
- `data_source`: registry or database used
- `period_start`, `period_end`: years covered
- `sex`: `all`, `male` or `female`
- `age_group`: ages included
- `subgroup_note`: special cases, such as transplant handling or a projection
- `n_subjects`: number of patients
- `median_survival_age_years`: median survival age
- `ci95_low`, `ci95_high`: 95% confidence interval

## median_age_at_death_by_study.csv (not shown on site)
Median age at death from published studies in 12 countries (Rubin 2025).
- Same fields as above, except:
- `median_age_at_death_years`: median age of those who died
- `spread_type`: `iqr` (middle half of ages) or `range` (youngest to oldest)
- `spread_low`, `spread_high`: ends of that spread

## us_life_expectancy.csv
Life expectancy for the whole US population, 1985–2024 (CDC, Arias 2026).
- `year`: calendar year
- `life_expectancy_at_birth_years`: average life expectancy at birth

## cftr_modulators.csv
CFTR modulator drugs (Guo 2022, Rubin 2025).
- `generic_name`, `abbreviation`, `brand_name`: drug names
- `us_approval_year`: year the FDA approved it
- `fev1_change_vs_placebo_pct`: lung function improvement vs. placebo
- `cfqr_change_vs_placebo_points`: breathing-symptom score improvement vs. placebo
- `eligibility`: which mutations the drug is approved for
- `pct_cf_population_eligible`: percent of people with CF who are eligible
- `estimated_patent_expiry`: year the patent expires
- `us_list_price_one_year_usd`: US price for one year
- `source_ids`: sources used

## cftr_mutation_frequency.csv
How common each of 23 CF mutations is, by US ancestry group (Brennan 2016).
- `rank_in_table`: row order in the paper
- `legacy_name`, `cdna_name`, `protein_name`: three naming systems for the mutation
- `population`: ancestry group
- `pct_of_cf_alleles`: percent of CF-causing gene copies that are this mutation

## carrier_risk_by_ancestry.csv
CF birth rate and carrier-test numbers by US ancestry group (Brennan 2016).
- `ancestry`: ancestry group
- `birth_prevalence_one_in`: CF occurs in 1 in N births
- `carrier_risk_pretest_one_in`: 1 in N people is a carrier
- `carrier_detection_rate_pct_low` / `_high`: percent of carriers the standard test catches
- `carrier_risk_after_negative_test_one_in_low` / `_high`: carrier chance after a negative test
- `fetal_risk_negative_mother_untested_partner_one_in_low` / `_high`: baby's CF chance if mother tests negative and partner is untested
- `fetal_risk_both_partners_negative_one_in_low` / `_high`: baby's CF chance if both parents test negative

## global_cascade_2020.csv
Worldwide summary numbers for 2020 (Guo 2022).
- `metric`: what is counted (e.g. people estimated, diagnosed, on Trikafta, countries with data)
- `scope`: `world`, `united_states` or `europe`
- `value`: the number
- `low`, `high`: range, where given

## diagnosed_by_country.csv
Diagnosed CF patients in each of 158 countries (Guo 2022 supplement).
- `iso3`: three-letter country code
- `country`: country name
- `region`: continent
- `diagnosed_patients`: people diagnosed with CF
- `population_2018_thousands`: population in 2018, in thousands
- `diagnosed_prevalence_per_10k`: diagnosed patients per 10,000 people (map color)
- `diagnosed_source`: `registry`, `literature`, `cf_expert` or `no_data`
- `supplement_ref`: reference number in the supplement

## total_estimate_by_country.csv
Estimated total CF patients, including undiagnosed, for 49 countries (Guo 2022 supplement).
- `iso3`, `country`, `region`: as above
- `total_low`, `total_estimate`, `total_high`: low, central and high estimate
- `registry_coverage_pct`: percent of patients the national registry covers
- `total_prevalence_per_10k`: total estimate per 10,000 people
- `pct_diagnosed`: percent of the total that is diagnosed
- `estimate_source`: `registry`, `literature` or `cf_expert`
- `supplement_ref`: reference number in the supplement

## diagnosed_by_region_2020.csv
Diagnosed CF patients by continent (Guo 2022).
- `region`: continent
- `n_countries`: countries with data
- `diagnosed_patients`: total diagnosed
- `n_countries_with_registry`: countries with a national registry
- `mean_prevalence`, `sd_prevalence`: average and spread of prevalence per 10,000

## elx_tez_iva_access_calc_2020.csv
Inputs to Guo's estimate of how many people were on Trikafta in 2020 (Guo 2022 supplement).
- `metric`: what is measured (revenue share, revenue, price, patients treated)
- `region`: `us`, `eu`, `other_ex_us` or `total`
- `year`: year, or `2018-2020` for an average
- `value`: the number
- `unit`: `pct`, `usd` or `patients`

## india_undiagnosed_estimate.csv (not shown on site)
The steps Guo used to estimate India's CF population (Guo 2022 supplement).
- `step`: which step of the calculation
- `input_study`: study whose CF rate was used
- `prevalence_one_in_low`, `prevalence_one_in_high`: that study's CF rate (1 in N)
- `people`: number of people that step produces

## us_median_survival_by_sex_digitized.csv (not used on live site)
Male and female median survival, 1984–2024, read off a chart by hand. Despite the name, it is Canadian data.
- `year`: calendar year
- `male_median_survival_years`, `female_median_survival_years`: median survival by sex
- `gap_years`: male minus female
- `value_type`: `labelled` (printed on chart) or `digitized` (measured from pixels)
- `note`: how the value was obtained
