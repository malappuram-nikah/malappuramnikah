import { Prisma } from "@prisma/client";
import prisma from "../prisma/prisamClient";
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
  getAgeExpr,
  getHeightCmExpr,
} from "./searchFilterHelpers";

export interface SearchFilters {
  page?: number;
  limit?: number;
  ageMin?: number;
  ageMax?: number;
  heightMin?: number;
  heightMax?: number;
  gender?: string;
  country?: string[];
  state?: string[];
  district?: string[];
  education?: string[];
  profession?: string[];
  maritalStatus?: string[];
  community?: string[];
  verified?: boolean;
  photo?: boolean;
  online?: boolean;
  keyword?: string;
  sortBy?: string;
  // New basic filters
  recentLogin?: boolean;
  recentRegistration?: boolean;
  hideViewed?: boolean;
  hideInterested?: boolean;
  // Premium filters
  familyStatus?: string[];
  familyType?: string[];
  familyValues?: string[];
  financialStatus?: string[];
  professionType?: string[];
  annualIncome?: string[];
  bodyType?: string[];
  appearance?: string[];
  ethnicity?: string[];
  marriageGoalPlan?: string[];
  eatingHabits?: string[];
  smokingHabits?: string[];
  drinkingHabits?: string[];
  religiousness?: string[];
  quranReading?: string[];
  prayer?: string;
  hijab?: string;
  beard?: string;
  isPremiumUser: boolean;
  lightweight?: boolean;
}

export class SearchRepository {
  async searchProfiles(filters: SearchFilters, currentUserId: number) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const offset = (page - 1) * limit;

    const conditions: Prisma.Sql[] = [];

    // Exclude current user
    conditions.push(Prisma.sql`u.id != ${currentUserId}`);

    // Active profiles only
    conditions.push(Prisma.sql`u.status = 'active'`);

    // Filter opposite gender
    if (filters.gender) {
      conditions.push(Prisma.sql`LOWER(u.gender) = LOWER(${filters.gender})`);
    }

    // Basic Filters (Direct DB Columns)
    if (filters.verified) {
      conditions.push(Prisma.sql`u.kyc_status = 'VERIFIED'`);
    }

    if (filters.photo) {
      conditions.push(Prisma.sql`
        u.profile_details->'mn_profile_photos_draft'->'photos' IS NOT NULL 
        AND jsonb_typeof(u.profile_details->'mn_profile_photos_draft'->'photos') = 'array'
        AND jsonb_array_length(u.profile_details->'mn_profile_photos_draft'->'photos') > 0
      `);
    }

    if (filters.community && filters.community.length > 0) {
      const cond = buildCommunityCondition(filters.community);
      if (cond) conditions.push(cond);
    }

    if (filters.recentLogin) {
      conditions.push(Prisma.sql`u.last_login >= NOW() - INTERVAL '7 days'`);
    }

    if (filters.recentRegistration) {
      conditions.push(Prisma.sql`u.created_at >= NOW() - INTERVAL '7 days'`);
    }

    if (filters.hideInterested) {
      conditions.push(Prisma.sql`NOT EXISTS (
        SELECT 1 FROM "interest" i 
        WHERE i.receiver_id = u.id AND i.sender_id = ${currentUserId}
      )`);
    }

    if (filters.hideViewed) {
      conditions.push(Prisma.sql`NOT EXISTS (
        SELECT 1 FROM "profile_view" pv 
        WHERE pv.viewed_id = u.id AND pv.viewer_id = ${currentUserId}
      )`);
    }

    if (filters.keyword) {
      const cond = buildKeywordCondition(filters.keyword);
      if (cond) conditions.push(cond);
    }

    // JSON Filters & Core Fields
    // Age: Dynamically calculated from u.dob, with fallback to JSON age fields
    const ageExpr = getAgeExpr();
    if (filters.ageMin !== undefined && !Number.isNaN(filters.ageMin)) {
      conditions.push(Prisma.sql`${ageExpr} >= ${filters.ageMin}`);
    }
    if (filters.ageMax !== undefined && !Number.isNaN(filters.ageMax)) {
      conditions.push(Prisma.sql`${ageExpr} <= ${filters.ageMax}`);
    }

    // Height (extracted in cm from e.g. "5'5\" (165 cm)", "165 cm", "165", or "5'8\"")
    const heightCmExpr = getHeightCmExpr();
    if (filters.heightMin !== undefined && !Number.isNaN(filters.heightMin)) {
      conditions.push(Prisma.sql`${heightCmExpr} >= ${filters.heightMin}`);
    }
    if (filters.heightMax !== undefined && !Number.isNaN(filters.heightMax)) {
      conditions.push(Prisma.sql`${heightCmExpr} <= ${filters.heightMax}`);
    }

    // Marital Status
    if (filters.maritalStatus && filters.maritalStatus.length > 0) {
      const cond = buildMaritalStatusCondition(filters.maritalStatus);
      if (cond) conditions.push(cond);
    }

    // District / Location filter
    if (filters.district && filters.district.length > 0) {
      const cond = buildDistrictCondition(filters.district);
      if (cond) conditions.push(cond);
    }

    // Premium Filters (only applied for premium users)
    if (filters.isPremiumUser) {
      // Education (matches mn_professional_info_draft.education + fallback highestEducation/customEducation)
      if (filters.education && filters.education.length > 0) {
        const cond = buildEducationCondition(filters.education);
        if (cond) conditions.push(cond);
      }
      // Profession
      if (filters.profession && filters.profession.length > 0) {
        const cond = buildProfessionCondition(filters.profession);
        if (cond) conditions.push(cond);
      }
      const familyTypeValues = filters.familyType?.length ? filters.familyType : filters.familyStatus;
      if (familyTypeValues && familyTypeValues.length > 0) {
        const cond = buildFamilyTypeCondition(familyTypeValues);
        if (cond) conditions.push(cond);
      }
      if (filters.familyValues && filters.familyValues.length > 0) {
        const cond = buildFamilyValuesCondition(filters.familyValues);
        if (cond) conditions.push(cond);
      }
      if (filters.financialStatus && filters.financialStatus.length > 0) {
        const cond = buildFinancialStatusCondition(filters.financialStatus);
        if (cond) conditions.push(cond);
      }
      if (filters.professionType && filters.professionType.length > 0) {
        const cond = buildProfessionTypeCondition(filters.professionType);
        if (cond) conditions.push(cond);
      }
      if (filters.annualIncome && filters.annualIncome.length > 0) {
        const cond = buildAnnualIncomeCondition(filters.annualIncome);
        if (cond) conditions.push(cond);
      }
      if (filters.bodyType && filters.bodyType.length > 0) {
        const lowerBody = filters.bodyType.map((v) => v.trim().toLowerCase()).filter(Boolean);
        if (lowerBody.length > 0) {
          conditions.push(Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_basic_details_draft'->>'bodyType', ''))) IN (${Prisma.join(lowerBody)})`);
        }
      }
      if (filters.appearance && filters.appearance.length > 0) {
        const cond = buildAppearanceCondition(filters.appearance);
        if (cond) conditions.push(cond);
      }
      if (filters.ethnicity && filters.ethnicity.length > 0) {
        const lowerEth = filters.ethnicity.map((v) => v.trim().toLowerCase()).filter(Boolean);
        if (lowerEth.length > 0) {
          conditions.push(Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'ethnicity', ''))) IN (${Prisma.join(lowerEth)})`);
        }
      }
      if (filters.marriageGoalPlan && filters.marriageGoalPlan.length > 0) {
        const cond = buildMarriageGoalPlanCondition(filters.marriageGoalPlan);
        if (cond) conditions.push(cond);
      }
      if (filters.eatingHabits && filters.eatingHabits.length > 0) {
        const cond = buildHabitsCondition("eatingHabits", filters.eatingHabits);
        if (cond) conditions.push(cond);
      }
      if (filters.smokingHabits && filters.smokingHabits.length > 0) {
        const cond = buildHabitsCondition("smokingHabits", filters.smokingHabits);
        if (cond) conditions.push(cond);
      }
      if (filters.drinkingHabits && filters.drinkingHabits.length > 0) {
        const cond = buildHabitsCondition("drinkingHabits", filters.drinkingHabits);
        if (cond) conditions.push(cond);
      }
      if (filters.religiousness && filters.religiousness.length > 0) {
        const cond = buildReligiousnessCondition(filters.religiousness);
        if (cond) conditions.push(cond);
      }
      if (filters.quranReading && filters.quranReading.length > 0) {
        const cond = buildQuranReadingCondition(filters.quranReading);
        if (cond) conditions.push(cond);
      }
      if (filters.prayer) {
        const cond = buildPrayerCondition(filters.prayer);
        if (cond) conditions.push(cond);
      }
      if (filters.hijab) {
        conditions.push(Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'hijab', ''))) = LOWER(TRIM(${filters.hijab}))`);
      }
      if (filters.beard) {
        conditions.push(Prisma.sql`LOWER(TRIM(COALESCE(u.profile_details->'mn_religious_info_draft'->>'beard', ''))) = LOWER(TRIM(${filters.beard}))`);
      }
    }

    const whereClause = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;

    // Sorting
    let orderByClause = Prisma.sql`ORDER BY u.created_at DESC`;
    if (filters.sortBy === "recently_active") {
      orderByClause = Prisma.sql`ORDER BY u.last_login DESC NULLS LAST, u.created_at DESC`;
    } else if (filters.sortBy === "premium_first") {
      orderByClause = Prisma.sql`ORDER BY u.is_premium DESC, u.created_at DESC`;
    } else if (filters.sortBy === "age_asc") {
      orderByClause = Prisma.sql`ORDER BY ${ageExpr} ASC NULLS LAST`;
    } else if (filters.sortBy === "age_desc") {
      orderByClause = Prisma.sql`ORDER BY ${ageExpr} DESC NULLS LAST`;
    }

    let profileDetailsSelect = Prisma.sql`u.profile_details`;
    if (filters.lightweight) {
      profileDetailsSelect = Prisma.sql`
        jsonb_build_object(
          'mn_basic_details_draft', u.profile_details->'mn_basic_details_draft',
          'mn_religious_info_draft', u.profile_details->'mn_religious_info_draft',
          'mn_professional_info_draft', u.profile_details->'mn_professional_info_draft',
          'mn_family_details_draft', u.profile_details->'mn_family_details_draft',
          'mn_habits_draft', u.profile_details->'mn_habits_draft',
          'mn_profile_photos_draft', u.profile_details->'mn_profile_photos_draft',
          'privacy_settings', u.profile_details->'privacy_settings'
        ) as profile_details
      `;
    }

    const query = Prisma.sql`
      SELECT u.id, u.uuid, u.dob, u.first_name, u.last_name, u.gender, u.cast, u.location, 
             u.status, u.is_premium, u.kyc_status, u.last_login, ${profileDetailsSelect}, u.created_at,
             COUNT(*) OVER() as __total_count
      FROM "user" u
      ${whereClause}
      ${orderByClause}
      LIMIT ${limit} OFFSET ${offset}
    `;

    const countQuery = Prisma.sql`
      SELECT COUNT(*) as total
      FROM "user" u
      ${whereClause}
    `;

    try {
      const rawUsers = await prisma.$queryRaw(query) as any[];
      let total = rawUsers.length > 0 ? Number(rawUsers[0].__total_count || 0) : 0;

      if (rawUsers.length === 0 && offset > 0) {
        const totalResult = await prisma.$queryRaw(countQuery) as any[];
        total = Number(totalResult[0]?.total || 0);
      }

      const users = rawUsers.map(({ __total_count, ...rest }) => rest);

      return {
        data: users,
        pagination: {
          page,
          limit,
          total,
          hasNext: offset + users.length < total
        }
      };
    } catch (error) {
      console.error("SearchRepository DB Error:", error);
      throw new Error("Failed to execute search query");
    }
  }

  async updateSearchPreferences(userId: number, preferences: any) {
    return prisma.user.update({
      where: { id: userId },
      data: { search_preferences: preferences }
    });
  }
}
