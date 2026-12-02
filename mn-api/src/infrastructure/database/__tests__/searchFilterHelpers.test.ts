import assert from "node:assert";
import { SearchService } from "../../../application/services/SearchService";
import {
  buildAnnualIncomeCondition,
  buildAppearanceCondition,
  buildCommunityCondition,
  buildDistrictCondition,
  buildEducationCondition,
  buildFamilyTypeCondition,
  buildFamilyValuesCondition,
  buildFinancialStatusCondition,
  buildHabitsCondition,
  buildKeywordCondition,
  buildMaritalStatusCondition,
  buildMarriageGoalPlanCondition,
  buildPrayerCondition,
  buildProfessionCondition,
  buildProfessionTypeCondition,
  buildQuranReadingCondition,
  buildReligiousnessCondition,
  expandEducationValues,
  getHeightCmExpr,
} from "../searchFilterHelpers";

async function runTests() {
  console.log("Running searchFilterHelpers unit tests...");

  // 1. Education expansion ("Bachelor's" -> UG Degree, B.Tech, MBBS, Bachelors, etc.)
  const eduBachelors = expandEducationValues(["Bachelor's"]);
  assert.ok(eduBachelors.exact.includes("ug degree"), "Bachelor's must include 'ug degree'");
  assert.ok(eduBachelors.exact.includes("b.tech"), "Bachelor's must include 'b.tech'");
  assert.ok(eduBachelors.exact.includes("mbbs"), "Bachelor's must include 'mbbs'");
  assert.ok(eduBachelors.exact.includes("bachelors"), "Bachelor's must include 'bachelors'");
  assert.ok(eduBachelors.regexPatterns.length > 0, "Bachelor's must include regex patterns");

  const eduMasters = expandEducationValues(["Master's"]);
  assert.ok(eduMasters.exact.includes("pg degree"), "Master's must include 'pg degree'");
  assert.ok(eduMasters.exact.includes("mba"), "Master's must include 'mba'");
  assert.ok(eduMasters.exact.includes("m.tech"), "Master's must include 'm.tech'");

  const eduDoctorate = expandEducationValues(["Doctorate"]);
  assert.ok(eduDoctorate.exact.includes("ph.d"), "Doctorate must include 'ph.d'");
  assert.ok(eduDoctorate.exact.includes("phd"), "Doctorate must include 'phd'");

  // 2. Education SQL checks 'education' (and fallbacks) rather than only 'highestEducation'
  const eduSql = buildEducationCondition(["Bachelor's"]);
  assert.ok(eduSql !== null);
  assert.ok(eduSql.sql.includes("'education'"), "Education query must check mn_professional_info_draft.education");
  assert.ok(eduSql.sql.includes("'highestEducation'"), "Education query should fall back to highestEducation");
  assert.ok(eduSql.sql.includes("'customEducation'"), "Education query should check customEducation when Others");
  assert.ok(eduSql.values.includes("ug degree"));

  // 3. Habits SQL checks mn_habits_draft (with fallback to mn_basic_details_draft)
  const eatingSql = buildHabitsCondition("eatingHabits", ["Vegetarian"]);
  assert.ok(eatingSql !== null);
  assert.ok(eatingSql.sql.includes("'mn_habits_draft'"), "Eating habits must query mn_habits_draft");
  assert.ok(eatingSql.values.includes("vegetarian"));

  const drinkingSql = buildHabitsCondition("drinkingHabits", ["No"]);
  assert.ok(drinkingSql !== null);
  assert.ok(drinkingSql.sql.includes("'mn_habits_draft'"), "Drinking habits must query mn_habits_draft");
  assert.ok(drinkingSql.values.includes("no"));

  const smokingSql = buildHabitsCondition("smokingHabits", ["No"]);
  assert.ok(smokingSql !== null);
  assert.ok(smokingSql.sql.includes("'smokingHabits'"));

  const famTypeSql = buildFamilyTypeCondition(["Nuclear"]);
  assert.ok(famTypeSql !== null);
  assert.ok(famTypeSql.sql.includes("'familyType'"));
  assert.ok(famTypeSql.values.includes("nuclear"));

  const famValSql = buildFamilyValuesCondition(["Orthodox"]);
  assert.ok(famValSql !== null);
  assert.ok(famValSql.values.includes("orthodox / traditional"));

  const incSql = buildAnnualIncomeCondition(["5 - 10 Lakhs"]);
  assert.ok(incSql !== null);
  assert.ok(incSql.values.includes("5 - 10 lakhs"));

  const quranSql = buildQuranReadingCondition(["Daily"]);
  assert.ok(quranSql !== null);
  assert.ok(quranSql.values.includes("hafiz"));

  // 4. Profession & Profession Type mappings
  const profTypeSql = buildProfessionTypeCondition(["Private Company", "Business / Self Employed"]);
  assert.ok(profTypeSql !== null);
  assert.ok(profTypeSql.values.includes("private sector"));
  assert.ok(profTypeSql.values.includes("private"));
  assert.ok(profTypeSql.values.includes("business / entrepreneur"));
  assert.ok(profTypeSql.values.includes("self employed"));

  const profSql = buildProfessionCondition(["Teacher", "Nurse", "Banker", "Lawyer", "Chartered Accountant", "Government", "Other"]);
  assert.ok(profSql !== null);
  assert.ok(profSql.sql.includes("professionType"));

  // 5. Financial status normalization
  const finSql = buildFinancialStatusCondition(["Middle Class"]);
  assert.ok(finSql !== null);
  assert.ok(finSql.sql.includes("REPLACE("), "Financial status should normalize hyphens");
  assert.ok(finSql.values.includes("middle class"));

  // 6. Marriage goal plan, Appearance, Religiousness, Prayer, Marital status, Community, District, Keyword
  const goalSql = buildMarriageGoalPlanCondition(["Immediate (Within 6 months)"]);
  assert.ok(goalSql !== null);
  assert.ok(goalSql.values.includes("within 6 months"));

  const appSql = buildAppearanceCondition(["Very Fair"]);
  assert.ok(appSql !== null);
  assert.ok(appSql.values.includes("very fair"));

  const relSql = buildReligiousnessCondition(["Religious", "Moderately Religious"]);
  assert.ok(relSql !== null);
  assert.ok(relSql.values.includes("pious"));
  assert.ok(relSql.values.includes("moderate"));

  const prayerSql = buildPrayerCondition("Five Times Daily");
  assert.ok(prayerSql !== null);
  assert.ok(prayerSql.values.includes("5 times a day"));

  const prayerNeverSql = buildPrayerCondition("Never");
  assert.ok(prayerNeverSql !== null);
  assert.ok(prayerNeverSql.values.includes("rarely"));
  assert.ok(prayerNeverSql.values.includes("no"));

  const maritalSql = buildMaritalStatusCondition(["Never Married"]);
  assert.ok(maritalSql !== null);
  assert.ok(maritalSql.values.includes("single"));

  const commSql = buildCommunityCondition(["Tablighi Jamaat", "Other Muslim"]);
  assert.ok(commSql !== null);
  assert.ok(commSql.values.includes("tabligh"));
  assert.ok(commSql.values.includes("other"));
  assert.ok(commSql.values.includes("others"));

  const distSql = buildDistrictCondition(["Tirur"]);
  assert.ok(distSql !== null);
  assert.ok(distSql.sql.includes("presentLocation"));
  assert.ok(distSql.values.some((v) => v === "\\ytirur\\y"));

  const kwSql = buildKeywordCondition("MN-100042");
  assert.ok(kwSql !== null);
  assert.ok(kwSql.values.includes(42), "Keyword search should resolve MN-100042 to user id 42");

  // 7. Height cm extraction
  const heightExpr = getHeightCmExpr();
  assert.ok(heightExpr.sql.includes("\\d{2,3}\\s*cm"), "Height expression must extract cm inside strings like \"5'5\\\" (165 cm)\"");

  // 8. SearchService enforces premium gating on all premium filters (including education & profession)
  const svc = new SearchService() as any;
  let capturedFilters: any = null;
  svc.searchRepository = {
    searchProfiles: async (filters: any) => {
      capturedFilters = filters;
      return { data: [], pagination: { page: 1, limit: 20, total: 0, hasNext: false } };
    },
  };

  await svc.searchProfiles(
    {
      education: ["Bachelor's"],
      profession: ["Software Engineer"],
      annualIncome: ["5 - 10 Lakhs"],
      familyType: ["Nuclear"],
      familyValues: ["Traditional"],
      smokingHabits: ["No"],
      quranReading: ["Daily"],
      appearance: ["Fair"],
      marriageGoalPlan: ["Immediate (Within 6 months)"],
      maritalStatus: ["Never Married"],
      isPremiumUser: false,
    },
    1,
    false
  );
  assert.strictEqual(capturedFilters.education, undefined, "Non-premium user must not apply education filter");
  assert.strictEqual(capturedFilters.profession, undefined, "Non-premium user must not apply profession filter");
  assert.strictEqual(capturedFilters.annualIncome, undefined, "Non-premium user must not apply annualIncome filter");
  assert.strictEqual(capturedFilters.familyType, undefined, "Non-premium user must not apply familyType filter");
  assert.strictEqual(capturedFilters.familyValues, undefined, "Non-premium user must not apply familyValues filter");
  assert.strictEqual(capturedFilters.smokingHabits, undefined, "Non-premium user must not apply smokingHabits filter");
  assert.strictEqual(capturedFilters.quranReading, undefined, "Non-premium user must not apply quranReading filter");
  assert.strictEqual(capturedFilters.appearance, undefined, "Non-premium user must not apply appearance filter");
  assert.strictEqual(capturedFilters.marriageGoalPlan, undefined, "Non-premium user must not apply marriageGoalPlan filter");
  assert.deepStrictEqual(capturedFilters.maritalStatus, ["Never Married"], "Basic filters must remain for non-premium user");

  await svc.searchProfiles(
    {
      education: ["Bachelor's"],
      profession: ["Software Engineer"],
      appearance: ["Fair"],
      marriageGoalPlan: ["Immediate (Within 6 months)"],
      isPremiumUser: true,
    },
    1,
    true
  );
  assert.deepStrictEqual(capturedFilters.education, ["Bachelor's"]);
  assert.deepStrictEqual(capturedFilters.profession, ["Software Engineer"]);
  assert.deepStrictEqual(capturedFilters.appearance, ["Fair"]);
  assert.deepStrictEqual(capturedFilters.marriageGoalPlan, ["Immediate (Within 6 months)"]);

  console.log("All searchFilterHelpers unit tests passed!");
}

runTests();
