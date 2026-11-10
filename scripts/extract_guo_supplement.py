"""Extract the country tables from the Guo 2022 supplement (Sources/mmc1.docx) into data/.

Reads Appendix 4 (diagnosed patients, 158 countries), Appendix 6 (total estimates
incl. undiagnosed, 49 countries) and Appendix 8 (ELX/TEZ/IVA access calculation).
Standard library only. Re-running gives byte-identical output.

    python3 scripts/extract_guo_supplement.py
"""
import csv
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCX = ROOT / "Sources" / "mmc1.docx"
OUT = ROOT / "data"

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MC = "{http://schemas.openxmlformats.org/markup-compatibility/2006}"

# Supplement section headers -> region keys used elsewhere in data/.
REGIONS = {
    "Europe": "europe",
    "North America": "north_america",
    "Asia": "asia",
    "Oceania": "australasia",  # the paper calls this region Australasia
    "South America": "south_america",
    "Africa": "africa",
}

# Name as printed in the supplement -> (clean name, ISO 3166-1 alpha-3).
COUNTRIES = {
    "Afghanistan": ("Afghanistan", "AFG"), "Albania": ("Albania", "ALB"),
    "Algeria": ("Algeria", "DZA"), "Angola": ("Angola", "AGO"),
    "Argentina": ("Argentina", "ARG"), "Armenia": ("Armenia", "ARM"),
    "Australia": ("Australia", "AUS"), "Austria": ("Austria", "AUT"),
    "Azerbaijan": ("Azerbaijan", "AZE"), "Bahrain": ("Bahrain", "BHR"),
    "Bangladesh": ("Bangladesh", "BGD"), "Belarus": ("Belarus", "BLR"),
    "Belgium": ("Belgium", "BEL"), "Benin": ("Benin", "BEN"),
    "Berundi": ("Burundi", "BDI"), "Bolivia": ("Bolivia", "BOL"),
    "Bosnia and Herzegovina": ("Bosnia and Herzegovina", "BIH"),
    "Botswana": ("Botswana", "BWA"), "Brazil": ("Brazil", "BRA"),
    "Bulgaria": ("Bulgaria", "BGR"), "Burkina Faso": ("Burkina Faso", "BFA"),
    "Cambodia": ("Cambodia", "KHM"), "Cameroon": ("Cameroon", "CMR"),
    "Canada": ("Canada", "CAN"),
    "Central African Republic": ("Central African Republic", "CAF"),
    "Chad": ("Chad", "TCD"), "Chile": ("Chile", "CHL"), "China": ("China", "CHN"),
    "Colombia": ("Colombia", "COL"), "Congo": ("Republic of the Congo", "COG"),
    "Costa Rica": ("Costa Rica", "CRI"), "Cote d'Ivoire": ("Cote d'Ivoire", "CIV"),
    "Croatia": ("Croatia", "HRV"), "Cuba": ("Cuba", "CUB"), "Cyprus": ("Cyprus", "CYP"),
    "Czechia": ("Czechia", "CZE"),
    "DR Congo": ("Democratic Republic of the Congo", "COD"),
    "Denmark": ("Denmark", "DNK"),
    "Dominican Republic": ("Dominican Republic", "DOM"),
    "Ecuador": ("Ecuador", "ECU"), "Egypt": ("Egypt", "EGY"),
    "El Salvador": ("El Salvador", "SLV"),
    "Equatorial Guinea": ("Equatorial Guinea", "GNQ"), "Eritrea": ("Eritrea", "ERI"),
    "Estonia": ("Estonia", "EST"), "Eswatini": ("Eswatini", "SWZ"),
    "Ethiopia": ("Ethiopia", "ETH"), "Finland": ("Finland", "FIN"),
    "France": ("France", "FRA"), "Gabon": ("Gabon", "GAB"), "Gambia": ("Gambia", "GMB"),
    "Georgia": ("Georgia", "GEO"), "Germany": ("Germany", "DEU"), "Ghana": ("Ghana", "GHA"),
    "Greece": ("Greece", "GRC"), "Guatemala": ("Guatemala", "GTM"),
    "Guinea": ("Guinea", "GIN"), "Guinea-Bissau": ("Guinea-Bissau", "GNB"),
    "Haiti": ("Haiti", "HTI"), "Honduras": ("Honduras", "HND"),
    "Hungary": ("Hungary", "HUN"), "Iceland": ("Iceland", "ISL"), "India": ("India", "IND"),
    "Indonesia": ("Indonesia", "IDN"), "Iran": ("Iran", "IRN"), "Iraq": ("Iraq", "IRQ"),
    "Ireland": ("Ireland", "IRL"), "Israel": ("Israel", "ISR"), "Italy": ("Italy", "ITA"),
    "Jamaica": ("Jamaica", "JAM"), "Japan": ("Japan", "JPN"), "Jordan": ("Jordan", "JOR"),
    "Kazakhstan": ("Kazakhstan", "KAZ"), "Kenya": ("Kenya", "KEN"),
    "Kuwait": ("Kuwait", "KWT"), "Kyrgyzstan": ("Kyrgyzstan", "KGZ"),
    "Laos": ("Laos", "LAO"), "Latvia": ("Latvia", "LVA"), "Lebanon": ("Lebanon", "LBN"),
    "Lesotho": ("Lesotho", "LSO"), "Liberia": ("Liberia", "LBR"), "Libya": ("Libya", "LBY"),
    "Lithuania": ("Lithuania", "LTU"), "Luxembourg": ("Luxembourg", "LUX"),
    "Madagascar": ("Madagascar", "MDG"), "Malawi": ("Malawi", "MWI"),
    "Malaysia": ("Malaysia", "MYS"), "Mali": ("Mali", "MLI"), "Malta": ("Malta", "MLT"),
    "Mauritania": ("Mauritania", "MRT"), "Mauritius": ("Mauritius", "MUS"),
    "Mexico": ("Mexico", "MEX"), "Moldova": ("Moldova", "MDA"),
    "Mongolia": ("Mongolia", "MNG"), "Morocco": ("Morocco", "MAR"),
    "Mozambique": ("Mozambique", "MOZ"), "Myanmar": ("Myanmar", "MMR"),
    "Namibia": ("Namibia", "NAM"), "Nepal": ("Nepal", "NPL"),
    "Netherlands": ("Netherlands", "NLD"), "New Zealand": ("New Zealand", "NZL"),
    "Nicaragua": ("Nicaragua", "NIC"), "Niger": ("Niger", "NER"),
    "Nigeria": ("Nigeria", "NGA"), "North Korea": ("North Korea", "PRK"),
    "North Macedonia": ("North Macedonia", "MKD"), "Norway": ("Norway", "NOR"),
    "Oman": ("Oman", "OMN"), "Pakistan": ("Pakistan", "PAK"),
    "Palestine": ("Palestine", "PSE"), "Panama": ("Panama", "PAN"),
    "Papua New Guinea": ("Papua New Guinea", "PNG"), "Paraguay": ("Paraguay", "PRY"),
    "Peru": ("Peru", "PER"), "Philippines": ("Philippines", "PHL"),
    "Poland": ("Poland", "POL"), "Portugal": ("Portugal", "PRT"), "Qatar": ("Qatar", "QAT"),
    "Romania": ("Romania", "ROU"), "Russia": ("Russia", "RUS"), "Rwanda": ("Rwanda", "RWA"),
    "Saudi Arabia": ("Saudi Arabia", "SAU"), "Senegal": ("Senegal", "SEN"),
    "Serbia": ("Serbia", "SRB"), "Sierra Leone": ("Sierra Leone", "SLE"),
    "Singapore": ("Singapore", "SGP"), "Slovakia": ("Slovakia", "SVK"),
    "Slovenia": ("Slovenia", "SVN"), "Somalia": ("Somalia", "SOM"),
    "South Africa": ("South Africa", "ZAF"), "South Korea": ("South Korea", "KOR"),
    "South Sudan": ("South Sudan", "SSD"), "Spain": ("Spain", "ESP"),
    "Sri Lanka": ("Sri Lanka", "LKA"), "Sudan": ("Sudan", "SDN"),
    "Sweden": ("Sweden", "SWE"), "Switzerland": ("Switzerland", "CHE"),
    "Syria": ("Syria", "SYR"), "Tajikistan": ("Tajikistan", "TJK"),
    "Tanzania": ("Tanzania", "TZA"), "Thailand": ("Thailand", "THA"),
    "Togo": ("Togo", "TGO"), "Trinidad": ("Trinidad and Tobago", "TTO"),
    "Tunisia": ("Tunisia", "TUN"), "Turkey": ("Turkey", "TUR"),
    "Turkmenistan": ("Turkmenistan", "TKM"),
    "UAE": ("United Arab Emirates", "ARE"), "UK": ("United Kingdom", "GBR"),
    "USA": ("United States", "USA"), "Uganda": ("Uganda", "UGA"),
    "Ukraine": ("Ukraine", "UKR"), "Uruguay": ("Uruguay", "URY"),
    "Uzbekistan": ("Uzbekistan", "UZB"), "Venezuela": ("Venezuela", "VEN"),
    "Vietnam": ("Vietnam", "VNM"), "Yemen": ("Yemen", "YEM"),
    "Zambia": ("Zambia", "ZMB"), "Zimbabwe": ("Zimbabwe", "ZWE"),
}

SOURCES = {"Registry": "registry", "Literature": "literature",
           "CF expert": "cf_expert", "CF Expert": "cf_expert"}
MISSING = {"", "N/A", "No data available"}


def load_tables():
    root = ET.fromstring(zipfile.ZipFile(DOCX).read("word/document.xml"))
    # Text boxes are stored twice (modern + fallback copy); drop the fallback.
    for parent in root.iter():
        for child in list(parent):
            if child.tag == MC + "Fallback":
                parent.remove(child)
    tables = []
    for tbl in root.iter(W + "tbl"):
        rows = []
        for tr in tbl.findall(W + "tr"):
            cells = []
            for tc in tr.findall(W + "tc"):
                cells.append(" ".join(
                    "".join(t.text or "" for t in p.iter(W + "t")) for p in tc.findall(W + "p")
                ).strip())
            rows.append(cells)
        tables.append(rows)
    return tables


def blank(v):
    return "" if v in MISSING else v


def pct(v):
    """'97·50%' -> '97.5', '95%' -> '95', missing -> ''."""
    v = blank(v)
    if not v:
        return ""
    v = v.replace("·", ".").rstrip("%")
    return str(float(v)).rstrip("0").rstrip(".")


def country_rows(table, ncols):
    """Yield (region, cells) for data rows, skipping repeated headers and region bands."""
    region = None
    for cells in table:
        if len(cells) == 1 and cells[0] in REGIONS:
            region = REGIONS[cells[0]]
            continue
        if cells[0] == "Country" or len(cells) != ncols:
            continue
        if cells[0] not in COUNTRIES:
            raise SystemExit(f"unknown country in supplement: {cells[0]!r}")
        yield region, cells


def write(name, header, rows):
    with open(OUT / name, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)
    print(f"wrote data/{name} ({len(rows)} rows)")


def main():
    t4, t6, t8 = load_tables()

    # Appendix 4: diagnosed patients
    rows = []
    for region, c in country_rows(t4, 6):
        name, iso3 = COUNTRIES[c[0]]
        src = SOURCES.get(c[4], "no_data")
        rows.append([iso3, name, region, blank(c[1]), blank(c[2]), blank(c[3]), src,
                     blank(c[5]), "guo2022", "supplement appendix 4"])
    rows.sort(key=lambda r: (r[2], r[1]))
    write("diagnosed_by_country.csv",
          ["iso3", "country", "region", "diagnosed_patients", "population_2018_thousands",
           "diagnosed_prevalence_per_10k", "diagnosed_source", "supplement_ref",
           "source_id", "location"], rows)

    # Appendix 6: total estimated CF population incl. undiagnosed
    rows = []
    for region, c in country_rows(t6, 9):
        name, iso3 = COUNTRIES[c[0]]
        rows.append([iso3, name, region, blank(c[1]), blank(c[2]), blank(c[3]), pct(c[4]),
                     blank(c[5]), pct(c[6]), SOURCES[c[7]], blank(c[8]),
                     "guo2022", "supplement appendix 6"])
    rows.sort(key=lambda r: (r[2], r[1]))
    write("total_estimate_by_country.csv",
          ["iso3", "country", "region", "total_low", "total_estimate", "total_high",
           "registry_coverage_pct", "total_prevalence_per_10k", "pct_diagnosed",
           "estimate_source", "supplement_ref", "source_id", "location"], rows)

    # Appendix 8: ELX/TEZ/IVA (Trikafta) access calculation
    region_key = {"US": "us", "EU": "eu", "Other ex. US": "other_ex_us", "Total": "total"}
    rows = []
    years = t8[1][1:]  # ['2020', '2019', '2018', '3 year average']
    for cells in t8[2:5]:
        for year, v in zip(years, cells[1:]):
            y = "2018-2020" if year.startswith("3 year") else year
            rows.append(["vertex_revenue_share", region_key[cells[0]], y, pct(v), "pct"])
    section = None
    for cells in t8[5:]:
        first = cells[0]
        if first.startswith("Total Trikafta Q4 2020"):
            rows.append(["trikafta_q4_revenue", "total", "2020", cells[1], "usd"])
        elif first == "Region":
            section = cells[1]
        elif first in region_key and len(cells) >= 2:
            if section.startswith("Geographically weighted"):
                rows.append(["trikafta_q4_revenue_weighted", region_key[first], "2020", cells[1], "usd"])
                rows.append(["lowest_3_month_price", region_key[first], "2020", cells[2], "usd"])
            elif section.startswith("Estimated number"):
                rows.append(["patients_treated_estimate", region_key[first], "2020", cells[1], "patients"])
    rows = [r + ["guo2022", "supplement appendix 8"] for r in rows]
    write("elx_tez_iva_access_calc_2020.csv",
          ["metric", "region", "year", "value", "unit", "source_id", "location"], rows)


if __name__ == "__main__":
    main()
