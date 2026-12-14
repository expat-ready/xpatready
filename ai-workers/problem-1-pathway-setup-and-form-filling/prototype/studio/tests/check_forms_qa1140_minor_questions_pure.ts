// QA-1140 (Major, forms): while the application date is not in, a person's age cannot be worked out, so every "If under
// 18" question was asked of adults too. falseAtAnyAge tells a condition that is false at every age the person can have
// from today on; the questionnaire then asks the date, not the minor's facts. Pure: made-up snapshot, no server; US$0.
//   tsx studio/tests/check_forms_qa1140_minor_questions_pure.ts
import { falseAtAnyAge } from "../engine/eligibility/condition.ts";
import type { Snapshot } from "../engine/snapshot.ts";
import type { Known } from "../engine/resolver.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const AGE = { id: "person.age_years", calculation: "age_in_years", inputs: ["person.date_of_birth"], reference: "case.application_date", executable: true };
const DAYS = { id: "person.passport_days_left", calculation: "days_until", inputs: ["person.passport_expiry_date"], reference: "case.application_date", executable: true };
const s = { derived_fields: [AGE, DAYS] } as unknown as Snapshot;
const today = new Date("2026-12-14T00:00:00Z");
const born = (y: number, days = 0) => { const d = new Date(today); d.setUTCFullYear(d.getUTCFullYear() - y); d.setUTCDate(d.getUTCDate() - days); return d.toISOString().slice(0, 10); };
const known = (facts: Record<string, unknown>): Known => new Map(Object.entries(facts).map(([k, v]) => [k, { value: v, status: "answered" as const, source: "test" }]));
const person = (dob: string | null, more: Record<string, unknown> = {}) => known({ ...(dob ? { "P1|person.date_of_birth": dob } : {}), ...more });
const minor = { subjectKind: "PERSON", op: "and", args: [{ op: "lt", field: "person.age_years", value: 18 }, { op: "in", field: "person.travels_with", value: ["alone", "one_parent"] }] };
const window = { op: "and", args: [{ op: "gte", field: "person.age_years", value: 18 }, { op: "lt", field: "person.age_years", value: 22 }] };

ok("QA-1140: an adult (40) can never be under 18 later, so the minor's condition is settled false", falseAtAnyAge(s, person(born(40)), minor, "P1", today) === true);
ok("QA-1140: an adult who turned 18 today is settled false", falseAtAnyAge(s, person(born(18)), minor, "P1", today) === true);
ok("QA-1140 fail-guard: a child (10) is not settled: still asked who they travel with", falseAtAnyAge(s, person(born(10)), minor, "P1", today) === false);
ok("QA-1140 fail-guard: a person one day short of 18 is not settled", falseAtAnyAge(s, person(born(18, -1)), minor, "P1", today) === false);
ok("QA-1140 fail-guard: an age window (18 to 21) is not settled for a 15-year-old who will reach it", falseAtAnyAge(s, person(born(15)), window, "P1", today) === false);
ok("QA-1140: an age window (18 to 21) is settled false for a 40-year-old", falseAtAnyAge(s, person(born(40)), window, "P1", today) === true);
ok("QA-1140 fail-guard: no date of birth: not settled", falseAtAnyAge(s, person(null), minor, "P1", today) === false);
ok("QA-1140 fail-guard: the application date answered: nothing to sample (the plain evaluation decides)", falseAtAnyAge(s, person(born(40), { "case|case.application_date": "2026-12-20" }), minor, "P1", today) === false);
ok("QA-1140 fail-guard: a day count (not an age) is never sampled", falseAtAnyAge(s, person(born(40), { "P1|person.passport_expiry_date": "2027-01-01" }), { op: "lt", field: "person.passport_days_left", value: 30 }, "P1", today) === false);
ok("QA-1140 fail-guard: no condition: not settled", falseAtAnyAge(s, person(born(40)), null, "P1", today) === false);
// Review N1 (round 1): from 29 February, adding a year lands on 1 March, so an age could be stepped over.
const leap = new Date("2028-02-29T00:00:00Z"), seventeen = { op: "eq", field: "person.age_years", value: 17 };
ok("N1 fail-guard: from 29 Feb 2028, born 1 Mar 2011 (16, turns 17 the next day): 'age is 17' is not settled", falseAtAnyAge(s, person("2011-03-01"), seventeen, "P1", leap) === false);
ok("N1 fail-guard: a newborn's 'age 101 or more' is not settled (ages up to 130 are met)", falseAtAnyAge(s, person(born(0)), { op: "gte", field: "person.age_years", value: 101 }, "P1", today) === false);
process.exitCode = summary() ? 1 : 0; // B160: a FAIL line fails the suite
