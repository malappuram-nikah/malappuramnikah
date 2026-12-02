import { Prisma } from "@prisma/client";

const normalizeLower = (value: string) => value.trim().toLowerCase();
const normalizeSpaceLower = (value: string) => value.trim().toLowerCase().replace(/[-_]+/g, " ");

function escapeRegexLiteral(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function expandMappedValues(
  values: string[],
  aliasMap: Record<string, string[]>,
  normalizer: (v: string) => string = normalizeLower
): string[] {
  const expanded = new Set<string>();
  for (const raw of values) {
    const key = normalizer(raw);
    if (!key) continue;
    expanded.add(key);
    const aliases = aliasMap[key];
    if (aliases) {
      for (const alias of aliases) {
        expanded.add(normalizer(alias));
      }
    }
  }
  return Array.from(expanded);
}

const EDUCATION_EXACT_ALIASES: Record<string, string[]> = {
  "high school": ["high school", "sslc", "10th", "matriculation", "highschool"],
  "higher secondary": ["higher secondary", "plus two", "+2", "12th", "hsc", "vhse"],
  "diploma": ["diploma", "polytechnic", "iti"],
  "bachelor's": [
    "bachelor's", "bachelors", "bachelor", "ug degree", "ug", "undergraduate", "degree", "graduate",
    "b.tech", "btech", "b.e", "be", "mbbs", "m.b.b.s", "bds", "b.d.s", "bams", "b.a.m.s", "bhms", "b.h.m.s",
    "b.pharm", "bpharm", "b.sc", "bsc", "b.com", "bcom", "b.a", "ba", "bba", "bca", "b.ed", "bed",
    "llb", "l.l.b", "b.arch", "barch", "bhm", "bpt", "bsw",
  ],
  "bachelors": [],
  "ug degree": [],
  "master's": [
    "master's", "masters", "master", "pg degree", "pg", "post graduate", "postgraduate",
    "m.tech", "mtech", "m.e", "me", "mba", "mca", "m.sc", "msc", "m.com", "mcom",
    "m.a", "ma", "md", "ms", "mds", "m.ed", "med", "llm", "m.pharm", "mpharm", "m.arch", "march",
    "msw", "ca", "chartered accountant",
  ],
  "masters": [],
  "pg degree": [],
  "doctorate": ["doctorate", "ph.d", "phd", "ph.d.", "doctoral", "d.phil"],
  "ph.d": [],
  "phd": [],
};
EDUCATION_EXACT_ALIASES["bachelors"] = EDUCATION_EXACT_ALIASES["bachelor's"];
EDUCATION_EXACT_ALIASES["ug degree"] = EDUCATION_EXACT_ALIASES["bachelor's"];
EDUCATION_EXACT_ALIASES["ug"] = EDUCATION_EXACT_ALIASES["bachelor's"];
EDUCATION_EXACT_ALIASES["masters"] = EDUCATION_EXACT_ALIASES["master's"];
EDUCATION_EXACT_ALIASES["pg degree"] = EDUCATION_EXACT_ALIASES["master's"];
EDUCATION_EXACT_ALIASES["pg"] = EDUCATION_EXACT_ALIASES["master's"];
EDUCATION_EXACT_ALIASES["ph.d"] = EDUCATION_EXACT_ALIASES["doctorate"];
EDUCATION_EXACT_ALIASES["phd"] = EDUCATION_EXACT_ALIASES["doctorate"];

const EDUCATION_REGEX_ALIASES: Record<string, string> = {
  "diploma": "\\bdiploma\\b",
  "bachelor's": "^(b\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|ds|pt|hm|sw)\\b)|\\bbachelor|\\bug\\b|\\bundergraduate\\b",
  "bachelors": "^(b\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|ds|pt|hm|sw)\\b)|\\bbachelor|\\bug\\b|\\bundergraduate\\b",
  "ug degree": "^(b\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|ds|pt|hm|sw)\\b)|\\bbachelor|\\bug\\b|\\bundergraduate\\b",
  "ug": "^(b\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|ds|pt|hm|sw)\\b)|\\bbachelor|\\bug\\b|\\bundergraduate\\b",
  "master's": "^(m\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|d|s|sw)\\b)|\\bmaster|\\bpg\\b|\\bpost\\s*graduate\\b",
  "masters": "^(m\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|d|s|sw)\\b)|\\bmaster|\\bpg\\b|\\bpost\\s*graduate\\b",
  "pg degree": "^(m\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|d|s|sw)\\b)|\\bmaster|\\bpg\\b|\\bpost\\s*graduate\\b",
  "pg": "^(m\\.?\\s*(tech|sc|com|a|ba|ca|ed|e|arch|pharm|d|s|sw)\\b)|\\bmaster|\\bpg\\b|\\bpost\\s*graduate\\b",
  "doctorate": "\\bph\\.?\\s*d\\b|\\bdoctorate\\b",
  "ph.d": "\\bph\\.?\\s*d\\b|\\bdoctorate\\b",
  "phd": "\\bph\\.?\\s*d\\b|\\bdoctorate\\b",
};

const MARITAL_STATUS_ALIASES: Record<string, string[]> = {
  "never married": ["never married", "single", "unmarried"],
  "single": ["never married", "single", "unmarried"],
};

const COMMUNITY_ALIASES: Record<string, string[]> = {
  "tablighi jamaat": ["tablighi jamaat", "tabligh"],
  "tabligh": ["tablighi jamaat", "tabligh"],
  "other muslim": ["other muslim", "other", "others"],
  "other": ["other muslim", "other", "others"],
  "others": ["other muslim", "other", "others"],
};

const PROFESSION_TYPE_ALIASES: Record<string, string[]> = {
  "private company": ["private company", "private sector", "private"],
  "private sector": ["private company", "private sector", "private"],
  "private": ["private company", "private sector", "private"],
  "government / public sector": ["government / public sector", "government sector", "government", "public sector", "govt"],
  "government sector": ["government / public sector", "government sector", "government", "public sector", "govt"],
  "government": ["government / public sector", "government sector", "government", "public sector", "govt"],
  "defense / civil services": ["defense / civil services", "defense", "defence", "civil services"],
  "business / self employed": ["business / self employed", "business / entrepreneur", "self employed", "business", "entrepreneur"],
  "business / entrepreneur": ["business / self employed", "business / entrepreneur", "self employed", "business", "entrepreneur"],
  "self employed": ["business / self employed", "business / entrepreneur", "self employed", "business", "entrepreneur"],
  "business": ["business / self employed", "business / entrepreneur", "self employed", "business", "entrepreneur"],
  "not working": ["not working", "unemployed", "homemaker", "housewife"],
  "student": ["student"],
  "others": ["others", "other"],
  "other": ["others", "other"],
};

const FINANCIAL_STATUS_ALIASES: Record<string, string[]> = {
  "middle class": ["middle class"],
  "upper middle class": ["upper middle class"],
  "lower middle class": ["lower middle class"],
  "rich": ["rich"],
  "affluent": ["affluent"],
  "poor": ["poor", "modest"],
};

const MARRIAGE_GOAL_ALIASES: Record<string, string[]> = {
  "immediate (within 6 months)": ["immediate (within 6 months)", "within 6 months", "immediate"],
  "within 6 months": ["immediate (within 6 months)", "within 6 months", "immediate"],
  "short term (within 1 year)": ["short term (within 1 year)", "within 1 year", "short term"],
  "within 1 year": ["short term (within 1 year)", "within 1 year", "short term"],
  "medium term (within 2 years)": ["medium term (within 2 years)", "1–2 years", "1-2 years", "within 2 years", "medium term"],
  "1–2 years": ["medium term (within 2 years)", "1–2 years", "1-2 years", "within 2 years", "medium term"],
  "1-2 years": ["medium term (within 2 years)", "1–2 years", "1-2 years", "within 2 years", "medium term"],
  "flexible / no rush": ["flexible / no rush", "no hurry", "flexible"],
  "no hurry": ["flexible / no rush", "no hurry", "flexible"],
};

const RELIGIOUSNESS_ALIASES: Record<string, string[]> = {
  "very religious": ["very religious", "pious"],
  "religious": ["religious", "practicing", "pious"],
  "moderately religious": ["moderately religious", "moderate"],
  "moderate": ["moderately religious", "moderate"],
  "not religious": ["not religious"],
};

const PRAYER_ALIASES: Record<string, string[]> = {
  "five times daily": ["five times daily", "5 times a day", "daily", "always"],
  "5 times a day": ["five times daily", "5 times a day", "daily", "always"],
  "most prayers": ["most prayers", "regularly"],
  "regularly": ["most prayers", "regularly"],
  "occasionally": ["occasionally", "sometimes"],
  "never": ["never", "rarely", "no"],
  "rarely": ["never", "rarely", "no"],
  "no": ["never", "rarely", "no"],
};

const PROFESSION_REGEX_MAP: Record<string, string> = {
  "software engineer": "software|developer|programmer|\\bit\\b|full\\s*stack|front\\s*end|back\\s*end|devops|web\\s*dev",
  "engineer": "\\bengineer\\b|software|civil|mechanical|electrical|electronics",
  "doctor": "doctor|physician|surgeon|mbbs|dentist|medical\\s*officer|\\bdr\\.",
  "nurse": "nurse|nursing",
  "teacher": "teacher|professor|lecturer|tutor|faculty|educator",
  "chartered accountant": "chartered\\s*accountant|\\bca\\b|accountant|auditor",
  "banker": "banker|banking|bank\\s*manager",
  "lawyer": "lawyer|advocate|attorney|legal",
  "digital marketing": "digital\\s*marketing|seo|social\\s*media|marketing",
  "business": "business|entrepreneur|founder|owner|trader|merchant|self\\s*employed",
  "government": "government|govt|civil\\s*service|\\bias\\b|\\bips\\b|public\\s*sector",
};

const FAMILY_VALUES_ALIASES: Record<string, string[]> = {
  "orthodox": ["orthodox", "orthodox / traditional"],
  "traditional": ["traditional", "very traditional", "orthodox / traditional"],
  "very traditional": ["very traditional", "traditional", "orthodox / traditional"],
  "moderate": ["moderate"],
  "liberal": ["liberal"],
};

const ANNUAL_INCOME_ALIASES: Record<string, string[]> = {
  "below 2 lakhs": ["below 2 lakhs", "< ₹2l"],
  "< ₹2l": ["below 2 lakhs", "< ₹2l"],
  "2 - 5 lakhs": ["2 - 5 lakhs", "₹2l–5l", "₹2l-5l"],
  "₹2l–5l": ["2 - 5 lakhs", "₹2l–5l", "₹2l-5l"],
  "5 - 10 lakhs": ["5 - 10 lakhs", "₹5l–10l", "₹5l-10l"],
  "₹5l–10l": ["5 - 10 lakhs", "₹5l–10l", "₹5l-10l"],
  "10 - 20 lakhs": ["10 - 20 lakhs", "₹10l–25l", "₹10l-25l"],
  "₹10l–25l": ["10 - 20 lakhs", "₹10l–25l", "₹10l-25l"],
  "20 - 50 lakhs": ["20 - 50 lakhs", "₹25l–50l", "₹25l-50l"],
  "₹25l–50l": ["20 - 50 lakhs", "₹25l–50l", "₹25l-50l"],
  "above 50 lakhs": ["above 50 lakhs", "> ₹50l"],
  "> ₹50l": ["above 50 lakhs", "> ₹50l"],
  "prefer not to say": ["prefer not to say"],
};

const QURAN_READING_ALIASES: Record<string, string[]> = {
  "daily": ["daily", "hafiz", "can read with tajweed"],
  "weekly": ["weekly", "can read"],
  "occasionally": ["occasionally", "learning"],
  "rarely": ["rarely", "no"],
};

export function getAgeExpr(): Prisma.Sql {
  return Prisma.sql`
    COALESCE(
      CASE
        WHEN u.dob ~ '^\\d{4}-\\d{2}-\\d{2}' THEN EXTRACT(YEAR FROM age(CURRENT_DATE, TO_DATE(SUBSTRING(u.dob FROM 1 FOR 10), 'YYYY-MM-DD')))
        WHEN u.dob ~ '^\\d{2}[/-]\\d{2}[/-]\\d{4}' THEN EXTRACT(YEAR FROM age(CURRENT_DATE, TO_DATE(SUBSTRING(u.dob FROM 1 FOR 10), 'DD-MM-YYYY')))
        WHEN u.dob ~ '^\\d{4}' THEN EXTRACT(YEAR FROM CURRENT_DATE) - SUBSTRING(u.dob FROM '^\\d{4}')::INTEGER
        ELSE NULL
      END,
      CASE
        WHEN (u.profile_details->'mn_basic_details_draft'->>'age') ~ '^\\d+$'
        THEN (u.profile_details->'mn_basic_details_draft'->>'age')::INTEGER
        ELSE NULL
      END,
      CASE
        WHEN (u.profile_details->'basicDetails'->>'age') ~ '^\\d+$'
        THEN (u.profile_details->'basicDetails'->>'age')::INTEGER
        ELSE NULL
      END
    )
  `;
}

export function getHeightCmExpr(): Prisma.Sql {
  const rawHeight = Prisma.sql`COALESCE(NULLIF(u.profile_details->'mn_basic_details_draft'->>'height', ''), u.profile_details->'basicDetails'->>'height', '')`;
  return Prisma.sql`
    CASE
      WHEN LOWER(${rawHeight}) ~ '\\d{2,3}\\s*cm'
      THEN CAST(SUBSTRING(LOWER(${rawHeight}) FROM '(\\d{2,3})\\s*cm') AS INTEGER)
      WHEN TRIM(${rawHeight}) ~ '^\\d{2,3}$'
      THEN CAST(TRIM(${rawHeight}) AS INTEGER)
      WHEN TRIM(${rawHeight}) ~ '^\\d\\s*''\\s*\\d{1,2}'
      THEN ROUND(
        (
          CAST(SUBSTRING(TRIM(${rawHeight}) FROM '^(\\d)') AS INTEGER) * 12
          + CAST(SUBSTRING(TRIM(${rawHeight}) FROM '^\\d\\s*''\\s*(\\d{1,2})') AS INTEGER)
        ) * 2.54
      )::INTEGER
      ELSE NULL
    END
  `;
}

export function expandEducationValues(values: string[]): { exact: string[]; regexPatterns: string[] } {
  const exact = expandMappedValues(values, EDUCATION_EXACT_ALIASES);
  const regexSet = new Set<string>();
  for (const raw of values) {
    const key = normalizeLower(raw);
    if (EDUCATION_REGEX_ALIASES[key]) {
      regexSet.add(EDUCATION_REGEX_ALIASES[key]);
    }
  }
  return { exact, regexPatterns: Array.from(regexSet) };
}

export function buildEducationCondition(values: string[]): Prisma.Sql | null {
  const { exact, regexPatterns } = expandEducationValues(values);
  if (exact.length === 0 && regexPatterns.length === 0) return null;

  const eduExpr = Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_professional_info_draft'->>'education', ''), NULLIF(u.profile_details->'mn_professional_info_draft'->>'highestEducation', ''), '')))`;
  const customEduExpr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_professional_info_draft'->>'customEducation', '')))`;

  const primaryClauses: Prisma.Sql[] = [];
  const customClauses: Prisma.Sql[] = [];

  if (exact.length > 0) {
    primaryClauses.push(Prisma.sql`${eduExpr} IN (${Prisma.join(exact)})`);
    customClauses.push(Prisma.sql`${customEduExpr} IN (${Prisma.join(exact)})`);
  }
  for (const pattern of regexPatterns) {
    primaryClauses.push(Prisma.sql`${eduExpr} ~* ${pattern}`);
    customClauses.push(Prisma.sql`${customEduExpr} ~* ${pattern}`);
  }

  return Prisma.sql`(${Prisma.join(primaryClauses, " OR ")} OR (${eduExpr} = 'others' AND (${Prisma.join(customClauses, " OR ")})))`;
}

export function buildProfessionCondition(values: string[]): Prisma.Sql | null {
  const cleaned = values.map(normalizeLower).filter(Boolean);
  if (cleaned.length === 0) return null;

  const profExpr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_professional_info_draft'->>'profession', '')))`;
  const profTypeExpr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_professional_info_draft'->>'professionType', '')))`;

  const clauses: Prisma.Sql[] = [];
  for (const val of cleaned) {
    if (val === "government") {
      const pattern = PROFESSION_REGEX_MAP["government"];
      clauses.push(Prisma.sql`(${profExpr} ~* ${pattern} OR ${profTypeExpr} ~* ${pattern})`);
    } else if (val === "other" || val === "others") {
      const knownPatterns = Object.values(PROFESSION_REGEX_MAP).join("|");
      clauses.push(Prisma.sql`(${profExpr} IN ('other', 'others') OR (${profExpr} != '' AND ${profExpr} !~* ${knownPatterns}))`);
    } else if (PROFESSION_REGEX_MAP[val]) {
      const pattern = PROFESSION_REGEX_MAP[val];
      clauses.push(Prisma.sql`${profExpr} ~* ${pattern}`);
    } else {
      const likePattern = `%${val}%`;
      clauses.push(Prisma.sql`${profExpr} LIKE ${likePattern}`);
    }
  }

  return Prisma.sql`(${Prisma.join(clauses, " OR ")})`;
}

export function buildProfessionTypeCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, PROFESSION_TYPE_ALIASES, normalizeSpaceLower);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`REPLACE(REPLACE(LOWER(TRIM(COALESCE(u.profile_details->'mn_professional_info_draft'->>'professionType', ''))), '-', ' '), '_', ' ')`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildFinancialStatusCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, FINANCIAL_STATUS_ALIASES, normalizeSpaceLower);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`REPLACE(REPLACE(LOWER(TRIM(COALESCE(u.profile_details->'mn_family_details_draft'->>'financialStatus', ''))), '-', ' '), '_', ' ')`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildMaritalStatusCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, MARITAL_STATUS_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_basic_details_draft'->>'maritalStatus', ''), u.profile_details->'basicDetails'->>'maritalStatus', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildCommunityCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, COMMUNITY_ALIASES);
  if (expanded.length === 0) return null;
  const castExpr = Prisma.sql`LOWER(TRIM(COALESCE(u.cast, '')))`;
  const draftExpr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'community', '')))`;
  return Prisma.sql`(${castExpr} IN (${Prisma.join(expanded)}) OR ${draftExpr} IN (${Prisma.join(expanded)}))`;
}

export function buildDistrictCondition(values: string[]): Prisma.Sql | null {
  const cleaned = values.map(normalizeLower).filter(Boolean);
  if (cleaned.length === 0) return null;

  const uLoc = Prisma.sql`LOWER(TRIM(COALESCE(u.location, '')))`;
  const presentLoc = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_basic_details_draft'->>'presentLocation', '')))`;
  const draftLoc = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_basic_details_draft'->>'location', '')))`;

  const boundaryClauses = cleaned.map((loc) => {
    const pattern = `\\y${escapeRegexLiteral(loc)}\\y`;
    return Prisma.sql`(${uLoc} ~* ${pattern} OR ${presentLoc} ~* ${pattern} OR ${draftLoc} ~* ${pattern})`;
  });

  return Prisma.sql`(${uLoc} IN (${Prisma.join(cleaned)}) OR ${presentLoc} IN (${Prisma.join(cleaned)}) OR ${draftLoc} IN (${Prisma.join(cleaned)}) OR ${Prisma.join(boundaryClauses, " OR ")})`;
}

export function buildAppearanceCondition(values: string[]): Prisma.Sql | null {
  const cleaned = values.map(normalizeLower).filter(Boolean);
  if (cleaned.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_basic_details_draft'->>'appearance', ''), u.profile_details->'basicDetails'->>'appearance', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(cleaned)})`;
}

export function buildMarriageGoalPlanCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, MARRIAGE_GOAL_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_basic_details_draft'->>'marriageGoalPlan', ''), u.profile_details->'basicDetails'->>'marriageGoalPlan', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildHabitsCondition(
  field: "eatingHabits" | "smokingHabits" | "drinkingHabits",
  values: string[]
): Prisma.Sql | null {
  const cleaned = values.map(normalizeLower).filter(Boolean);
  if (cleaned.length === 0) return null;
  const expr = field === "eatingHabits"
    ? Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_habits_draft'->>'eatingHabits', ''), NULLIF(u.profile_details->'mn_basic_details_draft'->>'eatingHabits', ''), '')))`
    : field === "smokingHabits"
    ? Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_habits_draft'->>'smokingHabits', ''), NULLIF(u.profile_details->'mn_basic_details_draft'->>'smokingHabits', ''), '')))`
    : Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_habits_draft'->>'drinkingHabits', ''), NULLIF(u.profile_details->'mn_basic_details_draft'->>'drinkingHabits', ''), '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(cleaned)})`;
}

export function buildFamilyTypeCondition(values: string[]): Prisma.Sql | null {
  const cleaned = values.map(normalizeLower).filter(Boolean);
  if (cleaned.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(NULLIF(u.profile_details->'mn_family_details_draft'->>'familyType', ''), NULLIF(u.profile_details->'mn_family_details_draft'->>'familyStatus', ''), '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(cleaned)})`;
}

export function buildFamilyValuesCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, FAMILY_VALUES_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_family_details_draft'->>'familyValues', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildAnnualIncomeCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, ANNUAL_INCOME_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_professional_info_draft'->>'annualIncome', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildQuranReadingCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, QURAN_READING_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'quranReading', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildReligiousnessCondition(values: string[]): Prisma.Sql | null {
  const expanded = expandMappedValues(values, RELIGIOUSNESS_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'religiousness', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildPrayerCondition(value: string): Prisma.Sql | null {
  const expanded = expandMappedValues([value], PRAYER_ALIASES);
  if (expanded.length === 0) return null;
  const expr = Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'namaz', '')))`;
  return Prisma.sql`${expr} IN (${Prisma.join(expanded)})`;
}

export function buildKeywordCondition(keyword: string): Prisma.Sql | null {
  const trimmed = keyword.trim();
  if (!trimmed) return null;

  const likePattern = `%${trimmed.toLowerCase()}%`;
  const clauses: Prisma.Sql[] = [
    Prisma.sql`LOWER(CONCAT_WS(' ', u.first_name, u.last_name)) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.location, '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.cast, '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.profile_details->'mn_basic_details_draft'->>'presentLocation', '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.profile_details->'mn_professional_info_draft'->>'profession', '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.profile_details->'mn_professional_info_draft'->>'education', '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.profile_details->'mn_professional_info_draft'->>'customEducation', '')) LIKE ${likePattern}`,
    Prisma.sql`LOWER(COALESCE(u.profile_details->'mn_professional_info_draft'->>'companyName', '')) LIKE ${likePattern}`,
  ];

  const profileIdMatch = trimmed.match(/^MN-?(\d+)$/i);
  if (profileIdMatch) {
    const resolvedId = parseInt(profileIdMatch[1], 10) - 100000;
    if (!Number.isNaN(resolvedId) && resolvedId > 0) {
      clauses.push(Prisma.sql`u.id = ${resolvedId}`);
    }
  }

  return Prisma.sql`(${Prisma.join(clauses, " OR ")})`;
}
