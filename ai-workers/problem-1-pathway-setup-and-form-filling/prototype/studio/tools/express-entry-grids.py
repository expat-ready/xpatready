#!/usr/bin/env python3
# AS-1c (R1.106; P-577; AGENTS rule 4, P-170): writes Express Entry's grid files and its FSW combination file from the
# rows read on canada.ca on 5 Dec 2026 (product/screens/AS-1c/sources-2026-12-05.md). Run once after a new read and
# commit the three files; tests/check_as1c_express_entry_cited.ts checks every quote against the sources file.
#   python3 -I studio/tools/express-entry-grids.py            (writes the files)
#   python3 -I studio/tools/express-entry-grids.py --check    (exit 1 when a committed file differs)
# A quote is a table row's cells, left to right, joined by " | ", as the page shows them, or a heading's own words.
# A label longer than the fetch tool's 125-character quote is cited by its exact opening words and " …" (the second
# read, 5 Dec). A row with no number on the page has no band: a band not met earns 0 (AS-1s).
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
DATE = "2026-12-05"
BASE = "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/"
FSW = BASE + "who-can-apply/federal-skilled-workers.html"
CRS = BASE + "check-score/crs-criteria.html"
LANG = BASE + "documents/language-requirements.html"
ECA = BASE + "documents/education-assessed.html"
COMBO = "retail.permanent_residence.express_entry.federal_skilled_worker_program"   # the key the configurator gives the category
S = "Sample"


def src(url, section, quote, date=DATE):
    return {"url": url, "section": section, "quote": quote, "date": date}


READ1 = "2026-12-04"   # the short quotes of the first read (screens/AS-1c/sources-2026-12-04.md), the same page version
READ3 = "2026-12-06"   # the third read: column headers, the CRS maxima, adaptability's conditions (review round 1)
# A quote joined from a column header and a row ("header / row") carries the day of its later read.


def eq(f, v): return {"op": "eq", "field": f, "value": v}
def isin(f, v): return {"op": "in", "field": f, "value": v}
def gte(f, v): return {"op": "gte", "field": f, "value": v}
def lt(f, v): return {"op": "lt", "field": f, "value": v}
def lte(f, v): return {"op": "lte", "field": f, "value": v}
def AND(*a): return {"op": "and", "args": [y for x in a for y in (x["args"] if x["op"] == "and" else [x])]}   # flat: a band holds one "and"
def rng(f, lo, hi): return AND(gte(f, lo), lt(f, hi))   # lo <= f < hi


def band(when, points, ref): return {"when": when, "points": points, "source_ref": ref}


AGE, EDU = "person.age_years", "person.education_level"
FL, SL = "person.first_language", "person.second_language"
SKILLS = ["reading", "writing", "listening", "speaking"]
WS = "grid.with_spouse"
CWE, FWE, SWE = "person.canadian_work_years", "person.foreign_work_years", "person.skilled_work_years"
# Education codes (Sample wording, the team's code list is not known): one code per row of the pages' tables.
LESS, SEC, ONE, TWO, BACH, MULTI, MAST, PROF, DOC = ("less_than_secondary", "secondary", "one_year", "two_year", "bachelors",
                                                    "two_or_more", "masters", "professional", "doctoral")

# ------------------------------------------------------------------------------------------- language conversion (AG-3-18)
# IELTS General Training to CLB: the Federal Skilled Trades table (CLB 4 to 10, the page's only table with every level;
# its CLB 7 to 10 rows equal the FSW table's). Each row's lowest score is the page's; the highest is the next level's
# lowest minus 0.5 (IELTS gives half bands), and CLB 10's is the page's 9.0.
LANG_SECTION = "Federal Skilled Trades Program › IELTS: International English Language Testing System"
LANG_ROWS = [  # CLB, speaking, listening, reading, writing (the page's column order)
    ("4", "4.0", "4.5", "3.5", "4.0"), ("5", "5.0", "5.0", "4.0", "5.0"), ("6", "5.5", "5.5", "5.0", "5.5"),
    ("7", "6.0", "6.0", "6.0", "6.0"), ("8", "6.5", "7.5", "6.5", "6.5"), ("9", "7.0", "8.0", "7.0", "7.0"),
    ("10 and above", "7.5-9.0", "8.5-9.0", "8.0-9.0", "7.5-9.0")]
COLS = ["SPEAKING", "LISTENING", "READING", "WRITING"]


def conversions():
    out = []
    for ci, skill in enumerate(COLS):
        for ri, row in enumerate(LANG_ROWS):
            lo = float(row[1 + ci].split("-")[0])
            hi = 9.0 if ri == len(LANG_ROWS) - 1 else float(LANG_ROWS[ri + 1][1 + ci].split("-")[0]) - 0.5
            out.append({"test": "IELTS_GENERAL", "skill": skill, "score_min": lo, "score_max": hi, "clb": int(row[0].split()[0]),
                        "source_ref": src(LANG, LANG_SECTION, " | ".join(row))})
    return out


# ---------------------------------------------------------------------------------------------------------------- FSW
def fsw_grid():
    f = []
    sec = "Selection factors › Language skills (maximum 28 points) › First official language (maximum 24 points)"
    for sk in SKILLS:
        x = f"{FL}.{sk}"
        f.append({"key": f"fsw.first_language.{sk}", "role": "PRINCIPAL", "facts": [x], "maximum": 6,
                  "source_ref": src(FSW, sec, "First official language (maximum 24 points)"),
                  "bands": [band(gte(x, 9), 6, src(FSW, sec, "CLB level 9 or higher | 6 | 6 | 6 | 6")),
                            band(eq(x, 8), 5, src(FSW, sec, "CLB level 8 | 5 | 5 | 5 | 5")),
                            band(eq(x, 7), 4, src(FSW, sec, "CLB level 7 | 4 | 4 | 4 | 4"))]})   # below CLB 7: "Not eligible to apply", no band (the language gate)
    sec2 = "Selection factors › Language skills (maximum 28 points) › Second official language (maximum 4 points)"
    x = f"grid.lowest_clb.{SL}"
    f.append({"key": "fsw.second_language", "role": "PRINCIPAL", "facts": [x], "maximum": 4,
              "source_ref": src(FSW, sec2, "Second official language (maximum 4 points)"),
              "bands": [band(gte(x, 5), 4, src(FSW, sec2, "At least CLB 5 in all of the 4 abilities | 4")),
                        band(lte(x, 4), 0, src(FSW, sec2, "CLB 4 or less in any of the 4 abilities | 0"))]})
    sec3 = "How many points you'll get based on your report › Federal Skilled Workers Program selection factor points"
    e = [(DOC, 25, "University degree at the Doctoral (PhD) level | 25"), (MAST, 23, "University degree at the Master's level | 23"),
         (PROF, 23, "Professional degree needed to practice in a licensed profession | 23"),
         (MULTI, 22, "Two or more certificates, diplomas, or degrees | 22"),
         (BACH, 21, "Bachelor’s degree or other programs (three or more years) at a university, college, trade or technical school, or other institute | 21"),
         (TWO, 19, "Two-year degree, diploma or certificate from a program at a university, college, trade or technical school, or other institute | 19"),
         (ONE, 15, "One-year degree, diploma or certificate from a program at a university, college, trade or technical school, or other institute | 15"),
         (SEC, 5, "Secondary school (high school diploma) | 5")]
    f.append({"key": "fsw.education", "role": "PRINCIPAL", "facts": [EDU], "maximum": 25,
              "source_ref": src(FSW, "Selection factors › Education (maximum 25 points)", "Education (maximum 25 points)"),
              "bands": [band(eq(EDU, c), p, src(ECA, sec3, q) if q else S) for c, p, q in e]})
    sec4 = "Selection factors › Skilled work experience (maximum 15 points)"
    f.append({"key": "fsw.experience", "role": "PRINCIPAL", "facts": [SWE], "maximum": 15,
              "source_ref": src(FSW, sec4, "Experience | Maximum 15 points"),
              "bands": [band(rng(SWE, 1, 2), 9, src(FSW, sec4, "1 year | 9")), band(rng(SWE, 2, 4), 11, src(FSW, sec4, "2-3 years | 11")),
                        band(rng(SWE, 4, 6), 13, src(FSW, sec4, "4-5 years | 13")), band(gte(SWE, 6), 15, src(FSW, sec4, "6 or more years | 15"))]})
    sec5 = "Selection factors › Age (maximum 12 points)"
    ages = [band(lt(AGE, 18), 0, src(FSW, sec5, "Under 18 | 0")), band(rng(AGE, 18, 36), 12, src(FSW, sec5, "18-35 | 12"))]
    ages += [band(eq(AGE, a), 47 - a, src(FSW, sec5, f"{a} | {47 - a}")) for a in range(36, 47)]
    ages.append(band(gte(AGE, 47), 0, src(FSW, sec5, "47 and older | 0")))
    f.append({"key": "fsw.age", "role": "PRINCIPAL", "facts": [AGE], "maximum": 12, "source_ref": src(FSW, sec5, "Age | Points"), "bands": ages})
    # Arranged employment: the page states its maximum and the job offer's conditions (yes or no: the consultant's answer).
    ae = "person.arranged_employment"
    f.append({"key": "fsw.arranged_employment", "role": "PRINCIPAL", "facts": [ae], "maximum": 10,
              "source_ref": src(FSW, "Selection factors › Arranged employment in Canada (maximum 10 points)", "Arranged employment in Canada (maximum 10 points)"),
              "bands": [band(eq(ae, True), 10, src(FSW, "Selection factors › Arranged employment in Canada (maximum 10 points)", "Arranged employment in Canada (maximum 10 points)"))]})
    # Adaptability: the page lists the elements under one maximum of 10 for you and your spouse (a cap group).
    sa = "Selection factors › Adaptability (maximum 10 points)"
    ad = lambda label, p: src(FSW, sa, f"{label} | {p}")
    st, wk, rel = "person.studied_in_canada_2_years", "person.worked_in_canada_1_year", "person.relative_in_canada"
    f.append({"key": "fsw.adaptability", "role": "PRINCIPAL", "facts": [st, wk, ae, rel], "maximum": 10, "combine": "SUM", "cap_group": "fsw.adaptability",
              "source_ref": src(FSW, sa, "Adaptability | Maximum 10 points"), "bands": [band(eq(st, True), 5, ad("Your past studies in Canada", 5)), band(eq(wk, True), 10, ad("Your past work in Canada", 10)),
                                                                          band(eq(ae, True), 5, ad("Arranged employment in Canada", 5)), band(eq(rel, True), 5, ad("Relatives in Canada", 5))]})
    f.append({"key": "fsw.adaptability", "role": "SPOUSE", "facts": [f"grid.lowest_clb.{FL}", st, wk], "maximum": 10, "combine": "SUM", "cap_group": "fsw.adaptability",
              "source_ref": src(FSW, sa, "Adaptability | Maximum 10 points"),
              "bands": [band(gte(f"grid.lowest_clb.{FL}", 4), 5, src(FSW, sa, "Your spouse or common-law partner has a language level in either English or French at CLB 4 level or higher in all 4 … / Your spouse or partner’s language level | 5", READ3)), band(eq(st, True), 5, ad("Your spouse or partner’s past studies in Canada", 5)),
                        band(eq(wk, True), 5, ad("Your spouse or common-law partner’s past work in Canada", 5))]})
    return {"key": "express_entry.fsw", "label": "Federal Skilled Worker selection factors", "selection_model": "FIXED_PASS_MARK",
            "pass_mark": 67, "maximum": 100, "combinations": [COMBO],
            "source_ref": src(FSW, "Selection factors", "We'll assess your selection factors and assign an overall score out of 100. / If you score 67 points or higher, you may qualify for the Federal Skilled Worker Program.", READ1),
            "cap_groups": [{"key": "fsw.adaptability", "maximum": 10, "source_ref": src(FSW, "Selection factors › Adaptability (maximum 10 points)", "Adaptability | Maximum 10 points")}],
            "factors": f, "language_conversion": conversions()}


# ---------------------------------------------------------------------------------------------------------------- CRS
def pair(x, label, w, wo, sec):
    """A with-spouse and a without-spouse band for one row of a CRS core table (the page's two columns)."""
    q = src(CRS, sec, f"{label} | {w} | {wo}") if label else S
    return [band(AND(x, eq(WS, True)), w, q), band(AND(x, eq(WS, False)), wo, q)]


def crs_grid():
    f = []
    sec = "A. Core/human capital factors › Age"
    rows = [(lte(AGE, 17), "17 years of age or less", 0, 0), (eq(AGE, 18), "18 years of age", 90, 99), (eq(AGE, 19), "19 years of age", 95, 105),
            (rng(AGE, 20, 30), "20 to 29 years of age", 100, 110)]
    for a, w, wo in [(30, 95, 105), (31, 90, 99), (32, 85, 94), (33, 80, 88), (34, 75, 83), (35, 70, 77), (36, 65, 72), (37, 60, 66), (38, 55, 61),
                     (39, 50, 55), (40, 45, 50), (41, 35, 39), (42, 25, 28), (43, 15, 17), (44, 5, 6)]:
        rows.append((eq(AGE, a), f"{a} years of age", w, wo))
    rows.append((gte(AGE, 45), "45 years of age or more", 0, 0))
    f.append({"key": "crs.age", "role": "PRINCIPAL", "facts": [AGE, WS], "maximum": 110,
              "source_ref": src(CRS, "A. Core/human capital factors", "Age | 100 | 110"), "bands": [b for r in rows for b in pair(*r, sec)]})
    sec = "A. Core/human capital factors › Level of education"
    rows = [(LESS, "Less than secondary school (high school)", 0, 0), (SEC, "Secondary diploma (high school graduation)", 28, 30),
            (ONE, "One-year degree, diploma or certificate from a university, college, trade or technical school, or other institute", 84, 90),
            (TWO, "Two-year program at a university, college, trade or technical school, or other institute", 91, 98),
            (BACH, "Bachelor's degree OR  a three or more year program at a university, college, trade or technical school, or other institute", 112, 120),
            (MULTI, "Two or more certificates, diplomas, or degrees. One must be for a program of three or more years", 119, 128),
            (MAST, "Master's degree, OR professional degree needed to practice in a licensed profession …", 126, 135), (PROF, "Master's degree, OR professional degree needed to practice in a licensed profession …", 126, 135),
            (DOC, "Doctoral level university degree (Ph.D.)", 140, 150)]
    f.append({"key": "crs.education", "role": "PRINCIPAL", "facts": [EDU, WS], "maximum": 150,
              "source_ref": src(CRS, "A. Core/human capital factors", "Level of education | 140 | 150"), "bands": [b for c, l, w, wo in rows for b in pair(eq(EDU, c), l, w, wo, sec)]})
    sec = "A. Core/human capital factors › Official languages proficiency - first official language"
    for sk in SKILLS:
        x = f"{FL}.{sk}"
        rows = [(lt(x, 4), "Less than CLB 4", 0, 0), (rng(x, 4, 6), "CLB 4 or 5", 6, 6), (eq(x, 6), "CLB 6", 8, 9), (eq(x, 7), "CLB 7", 16, 17),
                (eq(x, 8), "CLB 8", 22, 23), (eq(x, 9), "CLB 9", 29, 31), (gte(x, 10), "CLB 10 or more", 32, 34)]
        f.append({"key": f"crs.first_language.{sk}", "role": "PRINCIPAL", "facts": [x, WS], "maximum": 34,
                  "source_ref": src(CRS, "A. Core/human capital factors", "Official languages proficiency | 150 | 160"), "bands": [b for r in rows for b in pair(*r, sec)]})
    sec = "A. Core/human capital factors › Official languages proficiency - second official language"
    for sk in SKILLS:
        x = f"{SL}.{sk}"
        rows = [(lte(x, 4), "CLB 4 or less", 0), (rng(x, 5, 7), "CLB 5 or 6", 1), (rng(x, 7, 9), "CLB 7 or 8", 3), (gte(x, 9), "CLB 9 or more", 6)]
        f.append({"key": f"crs.second_language.{sk}", "role": "PRINCIPAL", "facts": [x], "maximum": 6, "cap_group": "crs.second_language",
                  "source_ref": src(CRS, "A. Core/human capital factors", "Official languages proficiency | 150 | 160"),
                  "bands": [band(w, p, src(CRS, sec, f"{l} | {p} | {p}")) for w, l, p in rows]})
    sec = "A. Core/human capital factors › Labour Market Integration factor › Canadian work experience"
    rows = [(lt(CWE, 1), "None or less than a year", 0, 0), (rng(CWE, 1, 2), "1 year", 35, 40), (rng(CWE, 2, 3), "2 years", 46, 53),
            (rng(CWE, 3, 4), "3 years", 56, 64), (rng(CWE, 4, 5), "4 years", 63, 72), (gte(CWE, 5), "5 years or more", 70, 80)]
    f.append({"key": "crs.canadian_work_experience", "role": "PRINCIPAL", "facts": [CWE, WS], "maximum": 80,
              "source_ref": src(CRS, "A. Core/human capital factors", "Labour Market Integration factor (New: November 3, 2026) | 140 | 150"),
              "bands": [b for r in rows for b in pair(*r, sec)]})
    # Qualifying high-wage Canadian experience: the tiers rest on median wages no page in our sources gives, so the tier
    # is the consultant's answer (wording Sample); "none" has no row and earns 0.
    sh = "A. Core/human capital factors › Labour Market Integration factor › Qualifying high-wage Canadian work experience"
    hq = lambda label, p: src(CRS, sh, f"{label} | {p} | {p}")
    hw = "person.high_wage_experience_tier"
    f.append({"key": "crs.high_wage_experience", "role": "PRINCIPAL", "facts": [hw], "maximum": 70,
              "source_ref": src(CRS, sh, "Qualifying high-wage Canadian work experience"),
              "bands": [band(eq(hw, "x1_3"), 20, hq("If not eligible for the 40 points, at least 12 months combined …", 20)),
                        band(eq(hw, "x1_5"), 40, hq("If not eligible for the 70 points, at least 12 months combined …", 40)),
                        band(eq(hw, "x2"), 70, hq("At least 12 months in one or more high-wage occupations with median wages at least twice the median wage", 70))]})
    # B. Spouse or common-law partner factors (read on the spouse's own facts; not counted without a spouse).
    sec = "B. Spouse or common-law partner factors › Spouse's or common-law partner's level of education"
    sm = "Master's degree, or professional degree needed to practice in a licensed profession …"
    rows = [(LESS, "Less than secondary school (high school)", 0), (SEC, "Secondary school (high school graduation)", 2),
            (ONE, "One-year program at a university, college, trade or technical school, or other institute", 6),
            (TWO, "Two-year program at a university, college, trade or technical in school, or other institute", 7),
            (BACH, "Bachelor's degree OR  a three or more year program at a university, college, trade or technical school, or other institute", 8),
            (MULTI, "Two or more certificates, diplomas, or degrees. One must be for a program of three or more years", 9),
            (MAST, sm, 10), (PROF, sm, 10), (DOC, "Doctoral level university degree (PhD)", 10)]
    f.append({"key": "crs.spouse_education", "role": "SPOUSE", "facts": [EDU], "maximum": 10,
              "source_ref": src(CRS, "B. Spouse or common-law partner factors (if applicable)", "Level of education | 10"),
              "bands": [band(eq(EDU, c), p, src(CRS, sec, f"{l} | {p} | n/a")) for c, l, p in rows]})
    sec = "B. Spouse or common-law partner factors › Spouse's or common-law partner's official languages proficiency - first official language"
    for sk in SKILLS:
        x = f"{FL}.{sk}"
        rows = [(lte(x, 4), "CLB 4 or less", 0), (rng(x, 5, 7), "CLB 5 or 6", 1), (rng(x, 7, 9), "CLB 7 or 8", 3), (gte(x, 9), "CLB 9 or more", 5)]
        f.append({"key": f"crs.spouse_first_language.{sk}", "role": "SPOUSE", "facts": [x], "maximum": 5,
                  "source_ref": src(CRS, "B. Spouse or common-law partner factors (if applicable)", "Official language proficiency | 20"),
                  "bands": [band(w, p, src(CRS, sec, f"{l} | {p} | n/a")) for w, l, p in rows]})
    sec = "B. Spouse or common-law partner factors › Spouse's Canadian work experience"
    rows = [(lt(CWE, 1), "None or less than a year", 0), (rng(CWE, 1, 2), "1 year", 5), (rng(CWE, 2, 3), "2 years", 7), (rng(CWE, 3, 4), "3 years", 8),
            (rng(CWE, 4, 5), "4 years", 9), (gte(CWE, 5), "5 years or more", 10)]
    f.append({"key": "crs.spouse_canadian_work_experience", "role": "SPOUSE", "facts": [CWE], "maximum": 10,
              "source_ref": src(CRS, "B. Spouse or common-law partner factors (if applicable)", "Canadian work experience | 10"),
              "bands": [band(w, p, src(CRS, sec, f"{l} | {p} | n/a")) for w, l, p in rows]})
    # C. Skill transferability: each group "Maximum 50 points" (one SUM factor per group), all groups 100 (a cap group).
    clb = f"grid.lowest_clb.{FL}"
    ps1, ps2 = [ONE, TWO, BACH], [MULTI, MAST, PROF, DOC]   # "one year or longer"; two or more / master's / doctoral rows
    sec = "C. Skill Transferability factors › Education"
    st_ref = src(CRS, "C. Skill Transferability factors", "Education | Points (Maximum 50 points)")
    H7 = "Points for CLB 7 or more on all first official language abilities, with one or more under CLB 9 (Maximum 25 points)"
    H9 = "Points for CLB 9 or more on all four first official language abilities (Maximum 50 points)"
    HC1 = "Points for education + 1 year of Canadian work experience (Maximum 25 points)"
    HC2 = "Points for education + 2 years or more of Canadian work experience (Maximum 50 points)"
    hd = lambda h, row: src(CRS, sec, f"{h} / {row}", READ3)   # the column header states the band's condition
    lang_q = "Post-secondary program credential of one year or longer | 13 | 25"
    q2m = "Two or more post-secondary program credentials AND at least one of these credentials was issued on completion of a … | 25 | 50"
    qma = "A university-level credential at the master’s level or at the level of an entry-to-practice professional degree … | 25 | 50"
    qd = "A university-level credential at the doctoral level | 25 | 50"
    edu = []
    for codes, row in [(ps1, lang_q), ([DOC], qd), ([MULTI], q2m), ([MAST, PROF], qma)]:
        lo, hi = (int(x) for x in row.split(" | ")[-2:])
        edu += [band(AND(isin(EDU, codes), rng(clb, 7, 9)), lo, hd(H7, row)), band(AND(isin(EDU, codes), gte(clb, 9)), hi, hd(H9, row)),
                band(AND(isin(EDU, codes), rng(CWE, 1, 2)), lo, hd(HC1, row)), band(AND(isin(EDU, codes), gte(CWE, 2)), hi, hd(HC2, row))]
    f.append({"key": "crs.transferability_education", "role": "PRINCIPAL", "facts": [EDU, clb, CWE], "maximum": 50, "combine": "SUM",
              "cap_group": "crs.skill_transferability", "source_ref": st_ref, "bands": edu})
    sec_l = "C. Skill Transferability factors › Foreign work experience – With good official language proficiency (Canadian Language Benchmark Level [CLB] 7 or higher)"
    sec_c = "C. Skill Transferability factors › Foreign work experience – With Canadian work experience"
    q12, q3 = "1 or 2 years of foreign work experience | 13 | 25", "3 years or more of foreign work experience | 25 | 50"
    F7 = "Points for foreign work experience + CLB 7 or more on all first official language abilities, one or more under 9 …"
    F9 = "Points for foreign work experience + CLB 9 or more on all four first official language abilities (Maximum 50 points)"
    FC1 = "Points for foreign work experience + 1 year of Canadian work experience (Maximum 25 points)"
    FC2 = "Points for foreign work experience + 2 years or more of Canadian work experience (Maximum 50 points)"
    hl = lambda h, row: src(CRS, sec_l, f"{h} / {row}", READ3)
    hc = lambda h, row: src(CRS, sec_c, f"{h} / {row}", READ3)
    fwe = []
    for when, row in [(rng(FWE, 1, 3), q12), (gte(FWE, 3), q3)]:
        lo, hi = (int(x) for x in row.split(" | ")[-2:])
        fwe += [band(AND(when, rng(clb, 7, 9)), lo, hl(F7, row)), band(AND(when, gte(clb, 9)), hi, hl(F9, row)),
                band(AND(when, rng(CWE, 1, 2)), lo, hc(FC1, row)), band(AND(when, gte(CWE, 2)), hi, hc(FC2, row))]
    f.append({"key": "crs.transferability_foreign_work", "role": "PRINCIPAL", "facts": [FWE, clb, CWE], "maximum": 50, "combine": "SUM",
              "cap_group": "crs.skill_transferability", "source_ref": src(CRS, "C. Skill Transferability factors", "Foreign work experience | Points (Maximum 50 points)"), "bands": fwe})
    cq = "person.certificate_of_qualification"
    sec = "C. Skill Transferability factors › Certificate of qualification (for people in trade occupations)"
    f.append({"key": "crs.transferability_certificate", "role": "PRINCIPAL", "facts": [cq, clb], "maximum": 50, "cap_group": "crs.skill_transferability",
              "source_ref": src(CRS, "C. Skill Transferability factors", "Certificate of qualification (for people in trade occupations) | Points (Maximum 50 points)"),
              "bands": [band(AND(eq(cq, True), rng(clb, 5, 7)), 25, src(CRS, sec, "Points for certificate of qualification + CLB 5 or more on all first official language abilities, one or more under 7 … / With a certificate of qualification | 25 | 50", READ3)),
                        band(AND(eq(cq, True), gte(clb, 7)), 50, src(CRS, sec, "Points for certificate of qualification + CLB 7 or more on all four first official language abilities … / With a certificate of qualification | 25 | 50", READ3))]})
    # D. Additional points, "Maximum 600 points".
    sec = "D. Additional points › Breakdown of additional points"
    sib, fr, en, cs, pn = "person.sibling_in_canada", "person.french_nclc_7_all_four", "person.english_lowest_clb", "person.canadian_study_years", "person.provincial_nomination"
    f.append({"key": "crs.sibling_in_canada", "role": "PRINCIPAL", "facts": [sib], "maximum": 15, "cap_group": "crs.additional",
              "source_ref": src(CRS, "D. Additional points", "Brother or sister living in Canada (18 years or older, citizen or permanent resident) | 15"),
              "bands": [band(eq(sib, True), 15, src(CRS, sec, "Brother or sister living in Canada who is a citizen or permanent resident of Canada | 15"))]})
    f.append({"key": "crs.french", "role": "PRINCIPAL", "facts": [fr, en], "maximum": 50, "cap_group": "crs.additional",
              "source_ref": src(CRS, "D. Additional points", "French language skills | 50"),
              "bands": [band(AND(eq(fr, True), lte(en, 4)), 25, src(CRS, sec, "Scored NCLC 7 or higher on all four French language skills and scored CLB 4 or lower in English … | 25")),
                        band(AND(eq(fr, True), gte(en, 5)), 50, src(CRS, sec, "Scored NCLC 7 or higher on all four French language skills and scored CLB 5 or higher on all four English skills | 50"))]})
    f.append({"key": "crs.canadian_study", "role": "PRINCIPAL", "facts": [cs], "maximum": 30, "cap_group": "crs.additional",
              "source_ref": src(CRS, "D. Additional points", "Post-secondary education in Canada | 30"),
              "bands": [band(rng(cs, 1, 3), 15, src(CRS, sec, "Post-secondary education in Canada - credential of one or two years | 15")),
                        band(gte(cs, 3), 30, src(CRS, sec, "Post-secondary education in Canada - credential three years or longer | 30"))]})
    f.append({"key": "crs.provincial_nomination", "role": "PRINCIPAL", "facts": [pn], "maximum": 600, "cap_group": "crs.additional",
              "source_ref": src(CRS, "D. Additional points", "Provincial or territorial nomination | 600"),
              "bands": [band(eq(pn, True), 600, src(CRS, sec, "Provincial or territorial nomination | 600"))]})
    return {"key": "express_entry.crs", "label": "Comprehensive Ranking System", "selection_model": "DRAW_RANKING", "pass_mark": None,
            # The page states no overall maximum: 1270 is the sum of the three maxima its quote states (core 570, or 530
            # with the spouse's 40; skill transferability 100; additional 600). check_as1c C2 adds them up.
            "maximum": 1270, "combinations": [COMBO],
            "source_ref": src(CRS, "Comprehensive Ranking System (CRS) criteria", "Without a spouse or common-law partner: Maximum 570 points total / For skill transferability factors: Maximum of 100 points / Additional points | Maximum 600 points", READ3),
            "cap_groups": [
                {"key": "crs.second_language", "maximum": 24, "with_spouse_maximum": 22,
                 "source_ref": src(CRS, "A. Core/human capital factors › Official languages proficiency - second official language",
                                   "Canadian Language Benchmark (CLB) level per ability | With a spouse or common-law partner (Maximum 22 points) | Without a spouse or common-law partner (Maximum 24 points)")},
                {"key": "crs.skill_transferability", "maximum": 100, "source_ref": src(CRS, "C. Skill Transferability factors", "Maximum of 100 points")},
                {"key": "crs.additional", "maximum": 600, "source_ref": src(CRS, "D. Additional points › Breakdown of additional points", "Additional points | Maximum 600 points")}],
            "factors": f, "language_conversion": conversions()}


# ------------------------------------------------------------------------------------------- the combination and its gates
def fact(key, label, meaning, vt): return {"key": key, "label": f"{label} (Sample wording)", "meaning": meaning, "valueType": vt}


def combination():
    lang = [gte(f"{FL}.{sk}", 7) for sk in SKILLS]
    gates = [
        {"key": "fsw.language", "label": "First official language at CLB 7 or higher in all 4 abilities", "condition": AND(*lang),
         "source": src(LANG, "Federal Skilled Worker Program › First official language", "Language | Minimum level for all 4 abilities / English | CLB 7")},
        {"key": "fsw.work_experience", "label": "At least 1 year of continuous paid skilled work, or 1,560 hours total", "condition": eq("person.fsw_minimum_work_met", True),
         "source": src(FSW, "Minimum requirements › Skilled work experience", "be paid work (you must have been paid wages or earned commission—volunteer work or unpaid internships don’t count) / "
                       "be at least 1 year of continuous work or 1,560 hours total (30 hours per week) / "
                       "For part-time work, you can work more or less than 15 hours/week as long as it adds up to 1,560 hours. / "
                       "We don’t count any hours you work above 30 hours/week.", READ3)},
        {"key": "fsw.work_teer", "label": "Skilled work in TEER 0, 1, 2 or 3, in the primary occupation, in the last 10 years", "condition": eq("person.skilled_work_teer_0_to_3", True),
         "source": src(FSW, "Minimum requirements › Skilled work experience", "be in 1 of these TEER categories: 0, 1, 2, or 3 / "
                       "have the same NOC as the job you want to use for your immigration application (called your primary occupation) / "
                       "have been obtained within the last 10 years, in Canada or abroad", READ3)},
        {"key": "fsw.education", "label": "A Canadian credential, or a foreign one with an Educational Credential Assessment", "condition": eq("person.education_assessed", True),
         "source": src(FSW, "Minimum requirements › Education", "If you went to school in Canada, you must have a certificate, diploma or degree from a Canadian: / "
                       "If you have foreign education, you must have: / a completed educational credential and / "
                       "an Educational Credential Assessment for immigration purposes", READ3)},
        {"key": "fsw.funds", "label": "Enough money to settle, or a valid job offer while able to work in Canada", "condition": eq("person.settlement_funds_met", True),
         "source": src(FSW, "Proof of funds", "You must show that you have enough money for you and your family to settle in Canada. / "
                       "No, you don't need proof of funds if you: / are currently able to legally work in Canada, and / "
                       "have a valid job offer from an employer in Canada", READ3)},
        {"key": "fsw.admissible", "label": "Admissible to Canada", "condition": eq("person.admissible_to_canada", True),
         "source": src(FSW, "Minimum requirements › Admissibility", "You must be admissible to Canada.", READ1)},
    ]
    facts = [fact(f"{FL}.{sk}", f"First official language: {sk}, CLB level", f"The person's CLB level in {sk} in their first official language, from an approved test.", "number") for sk in SKILLS]
    facts += [fact("person.fsw_minimum_work_met", "Minimum skilled work met", "Whether the person has at least 1 year of continuous paid skilled work, or 1,560 hours total "
                   "(part-time jobs adding up; hours above 30 a week not counted; volunteer work and unpaid internships not counted).", "yes_no"),
              fact("person.skilled_work_teer_0_to_3", "Skilled work in TEER 0 to 3", "Whether that skilled work is in TEER 0, 1, 2 or 3, in the NOC of the primary occupation, "
                   "and within the last 10 years, in Canada or abroad.", "yes_no"),
              fact("person.education_assessed", "Credential Canadian or assessed", "Whether the person has a Canadian credential, or a foreign one with an Educational Credential Assessment.", "yes_no"),
              fact("person.settlement_funds_met", "Settlement funds shown, or exempt", "Whether the person can show the settlement funds, or is exempt (able to work in Canada with a valid job offer).", "yes_no"),
              fact("person.admissible_to_canada", "Admissible to Canada", "Whether the person is admissible to Canada.", "yes_no")]
    return {"about": "AS-1c (R1.106): Express Entry, Federal Skilled Worker Program, assessment only. Gates quoted from IRCC's pages read on "
                     f"{DATE} (product/screens/AS-1c/sources-2026-12-05.md); fact wording Sample. Its grids: samples/score-grids/express-entry-fsw.json, express-entry-crs.json.",
            "program": {"pathway": "retail.permanent_residence", "label": "Express Entry", "description": "Permanent residence through the Express Entry pool (IRCC)."},
            "label": "Federal Skilled Worker Program", "combination_key": COMBO, "facts": facts, "gates": gates,
            "bound_words": [{"gate": "fsw.language", "value": 7, "quote": "English | CLB 7"}],
            "grids": ["express-entry-fsw.json", "express-entry-crs.json"]}


# R1.106 QA-899, QA-901 (Lead 43's ruling on #5479, 7 Dec): each factor's name and each fact a grid reads, in words.
# Labels, not immigration values: Sample wording, labelled so; no citation is claimed (a follow-up cites them later).
SW = " (Sample wording)"
FACTOR_LABELS = {
    "fsw.first_language.reading": "First official language: reading", "fsw.first_language.writing": "First official language: writing",
    "fsw.first_language.listening": "First official language: listening", "fsw.first_language.speaking": "First official language: speaking",
    "fsw.second_language": "Second official language", "fsw.education": "Education", "fsw.experience": "Skilled work experience", "fsw.age": "Age",
    "fsw.arranged_employment": "Arranged employment in Canada", ("fsw.adaptability", "PRINCIPAL"): "Adaptability",
    ("fsw.adaptability", "SPOUSE"): "Adaptability: spouse or partner",
    "crs.age": "Age", "crs.education": "Level of education",
    "crs.first_language.reading": "First official language: reading", "crs.first_language.writing": "First official language: writing",
    "crs.first_language.listening": "First official language: listening", "crs.first_language.speaking": "First official language: speaking",
    "crs.second_language.reading": "Second official language: reading", "crs.second_language.writing": "Second official language: writing",
    "crs.second_language.listening": "Second official language: listening", "crs.second_language.speaking": "Second official language: speaking",
    "crs.canadian_work_experience": "Canadian work experience", "crs.high_wage_experience": "High-wage work experience",
    "crs.spouse_education": "Spouse or partner: level of education",
    "crs.spouse_first_language.reading": "Spouse or partner: first official language, reading",
    "crs.spouse_first_language.writing": "Spouse or partner: first official language, writing",
    "crs.spouse_first_language.listening": "Spouse or partner: first official language, listening",
    "crs.spouse_first_language.speaking": "Spouse or partner: first official language, speaking",
    "crs.spouse_canadian_work_experience": "Spouse or partner: Canadian work experience",
    "crs.transferability_education": "Skill transferability: education", "crs.transferability_foreign_work": "Skill transferability: foreign work experience",
    "crs.transferability_certificate": "Skill transferability: certificate of qualification", "crs.sibling_in_canada": "Brother or sister in Canada",
    "crs.french": "French-language skills", "crs.canadian_study": "Post-secondary education in Canada", "crs.provincial_nomination": "Provincial or territorial nomination",
}
FACT_WORDS = {
    **{f"person.{which}_language.{sk}": f"The person's CLB level in {sk} in their {which} official language, from an approved test"
       for which in ("first", "second") for sk in ("reading", "writing", "listening", "speaking")},
    "person.age_years": "The person's age in years", "person.marital_status": "The person's marital status",
    "person.accompanying": "Whether the spouse or partner comes to Canada with the person", "person.canadian_status": "The spouse's or partner's status in Canada, if any",
    "person.education_level": "The person's highest level of education", "person.skilled_work_years": "The person's years of skilled work experience",
    "person.arranged_employment": "Whether the person has arranged employment in Canada",
    "person.studied_in_canada_2_years": "Whether the person studied in Canada for at least 2 years",
    "person.worked_in_canada_1_year": "Whether the person worked in Canada for at least 1 year", "person.relative_in_canada": "Whether the person has a relative in Canada",
    "person.canadian_work_years": "The person's years of skilled work experience in Canada", "person.high_wage_experience_tier": "The person's high-wage work experience, by tier",
    "person.foreign_work_years": "The person's years of skilled work experience outside Canada",
    "person.certificate_of_qualification": "Whether the person holds a certificate of qualification in a trade",
    "person.sibling_in_canada": "Whether the person has a brother or sister living in Canada",
    "person.french_nclc_7_all_four": "Whether the person has NCLC 7 or higher in all four French abilities",
    "person.english_lowest_clb": "The person's lowest CLB level across the four English abilities",
    "person.canadian_study_years": "The person's years of post-secondary study in Canada", "person.provincial_nomination": "Whether the person has a provincial or territorial nomination",
}
WITH_SPOUSE = ("person.marital_status", "person.accompanying", "person.canadian_status")   # engine/eligibility/scores.ts WITH_SPOUSE

# QA-906 (Lead 43's ruling on #5556): the kind of answer each fact takes, checked when it is entered (the Assess sheet and
# the server), so an answer the grid cannot read is never stored. Every range and list here is Sample: a sanity limit or
# the grid's own codes, not an official value. The language abilities are left out (a CLB level or a raw test result,
# read through the grid's conversion rows).
WHOLE = lambda lo, hi: {"value_type": "number", "whole": True, "min": lo, "max": hi, "source_ref": "Sample"}
YES_NO = {"value_type": "yes_no", "source_ref": "Sample"}
CHOICE = lambda *codes: {"value_type": "single_choice", "allowed_values": list(codes), "source_ref": "Sample"}
FACT_TYPES = {
    "person.age_years": WHOLE(0, 120), "person.english_lowest_clb": WHOLE(1, 12),
    **{f"person.{k}_years": WHOLE(0, 60) for k in ("skilled_work", "canadian_work", "foreign_work", "canadian_study")},
    **{f"person.{k}": YES_NO for k in ("accompanying", "arranged_employment", "certificate_of_qualification", "french_nclc_7_all_four", "provincial_nomination",
                                       "relative_in_canada", "sibling_in_canada", "studied_in_canada_2_years", "worked_in_canada_1_year")},
    # Review round 1 (Important 2): the library's own codes for this fact (the IMM form's list, linked to every
    # combination by api/src/features/checkpoint/combination/110-marital-list.ts), so the Assess sheet and the forms
    # keep one code per answer; "with spouse" reads married and common_law. Review round 2 (item 7): the form's
    # "unknown" is left out: it says the status is not known, so it is refused here and a stored one scores as missing
    # (never as single, BR-7).
    "person.marital_status": CHOICE("single", "married", "common_law", "legally_separated", "divorced", "widowed", "annulled_marriage"),
    "person.canadian_status": CHOICE("foreign_national", "temporary_resident", "permanent_resident", "citizen"),
    "person.education_level": CHOICE("less_than_secondary", "secondary", "one_year", "two_year", "bachelors", "two_or_more", "masters", "professional", "doctoral"),
    "person.high_wage_experience_tier": CHOICE("none", "x1_3", "x1_5", "x2"),
}


def worded(make):
    """A grid with each factor's label (after its role), and the words and kind of answer of every fact it reads (before its language rows)."""
    def out():
        g, read = make(), set()
        for f in g["factors"]:
            for x in f["facts"]:
                if x == "grid.with_spouse": read.update(WITH_SPOUSE)
                elif x.startswith("grid.lowest_clb."): read.update(f"{x[16:]}.{sk}" for sk in ("reading", "writing", "listening", "speaking"))
                else: read.add(x)
            if f["role"] == "SPOUSE": read.update(WITH_SPOUSE)
        if any("with_spouse_maximum" in c for c in g.get("cap_groups", [])): read.update(WITH_SPOUSE)
        factors = []
        for f in g["factors"]:
            label = FACTOR_LABELS.get((f["key"], f["role"])) or FACTOR_LABELS[f["key"]]
            factors.append({k2: v2 for k, v in f.items() for k2, v2 in ([(k, v), ("label", label + SW)] if k == "role" else [(k, v)])})
        g["factors"] = factors
        res = {}
        for k, v in g.items():
            if k == "language_conversion":
                res["fact_words"] = {x: FACT_WORDS[x] + SW for x in sorted(read)}
                res["fact_types"] = {x: FACT_TYPES[x] for x in sorted(read) if x in FACT_TYPES}
            res[k] = v
        return res
    return out


OUT = {HERE / "samples" / "score-grids" / "express-entry-fsw.json": worded(fsw_grid), HERE / "samples" / "score-grids" / "express-entry-crs.json": worded(crs_grid),
       HERE / "samples" / "express-entry" / "federal-skilled-worker.json": combination}
if __name__ == "__main__":
    bad = 0
    for p, make in OUT.items():
        text = json.dumps(make(), indent=1, ensure_ascii=False) + "\n"
        if "--check" in sys.argv:
            if not p.exists() or p.read_text(encoding="utf-8") != text:
                print(f"DIFFERS  {p.relative_to(HERE)}"); bad += 1
        else:
            p.write_text(text, encoding="utf-8"); print(f"wrote {p.relative_to(HERE)}")
    sys.exit(1 if bad else 0)
