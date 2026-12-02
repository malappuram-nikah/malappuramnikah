import { Request, Response } from "express";
import { SearchService } from "../../application/services/SearchService";
import { getUserIdFromRequest } from "../routes/interest.route";
import prisma from "../../infrastructure/prisma/prisamClient";

const searchService = new SearchService();

export class SearchController {
  async searchProfiles(req: Request, res: Response) {
    try {
      const requesterId = getUserIdFromRequest(req);
      if (!requesterId) {
        return res.status(401).json({ success: false, message: "Unauthorized." });
      }

      const requester = await prisma.user.findUnique({
        where: { id: requesterId },
        select: { id: true, is_premium: true, gender: true }
      });
      if (!requester) {
        return res.status(404).json({ success: false, message: "Requester not found" });
      }

      const isPremiumUser = requester.is_premium;

      const filters: any = {
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        ageMin: req.query.ageMin ? parseInt(req.query.ageMin as string) : undefined,
        ageMax: req.query.ageMax ? parseInt(req.query.ageMax as string) : undefined,
        heightMin: req.query.heightMin ? parseInt(req.query.heightMin as string) : undefined,
        heightMax: req.query.heightMax ? parseInt(req.query.heightMax as string) : undefined,
        gender: req.query.gender as string,
        verified: req.query.verified === "true",
        photo: req.query.photo === "true",
        online: req.query.online === "true",
        keyword: req.query.keyword as string,
        sortBy: req.query.sortBy as string,
        recentLogin: req.query.recentLogin === "true",
        recentRegistration: req.query.recentRegistration === "true",
        hideViewed: req.query.hideViewed === "true",
        hideInterested: req.query.hideInterested === "true",
      };

      // Ensure they only search for opposite gender unless specified otherwise (or admin)
      if (!filters.gender) {
        const reqGender = (requester.gender || "").toLowerCase();
        filters.gender = reqGender === "male" ? "female" : reqGender === "female" ? "male" : undefined;
      }

      const parseCsvParam = (value: unknown): string[] | undefined => {
        if (typeof value !== "string") return undefined;
        const parsed = value.split(",").map((item) => item.trim()).filter(Boolean);
        return parsed.length > 0 ? parsed : undefined;
      };

      // Arrays
      const country = parseCsvParam(req.query.country);
      if (country) filters.country = country;
      const state = parseCsvParam(req.query.state);
      if (state) filters.state = state;
      const district = parseCsvParam(req.query.district || req.query.location);
      if (district) filters.district = district;
      const education = parseCsvParam(req.query.education);
      if (education) filters.education = education;
      const profession = parseCsvParam(req.query.profession);
      if (profession) filters.profession = profession;
      const maritalStatus = parseCsvParam(req.query.maritalStatus);
      if (maritalStatus) filters.maritalStatus = maritalStatus;
      const community = parseCsvParam(req.query.community);
      if (community) filters.community = community;

      // Premium Arrays
      const familyStatus = parseCsvParam(req.query.familyStatus);
      if (familyStatus) filters.familyStatus = familyStatus;
      const familyType = parseCsvParam(req.query.familyType);
      if (familyType) filters.familyType = familyType;
      const familyValues = parseCsvParam(req.query.familyValues);
      if (familyValues) filters.familyValues = familyValues;
      const financialStatus = parseCsvParam(req.query.financialStatus);
      if (financialStatus) filters.financialStatus = financialStatus;
      const professionType = parseCsvParam(req.query.professionType);
      if (professionType) filters.professionType = professionType;
      const annualIncome = parseCsvParam(req.query.annualIncome);
      if (annualIncome) filters.annualIncome = annualIncome;
      const bodyType = parseCsvParam(req.query.bodyType);
      if (bodyType) filters.bodyType = bodyType;
      const appearance = parseCsvParam(req.query.appearance);
      if (appearance) filters.appearance = appearance;
      const ethnicity = parseCsvParam(req.query.ethnicity);
      if (ethnicity) filters.ethnicity = ethnicity;
      const marriageGoalPlan = parseCsvParam(req.query.marriageGoalPlan);
      if (marriageGoalPlan) filters.marriageGoalPlan = marriageGoalPlan;
      const eatingHabits = parseCsvParam(req.query.eatingHabits);
      if (eatingHabits) filters.eatingHabits = eatingHabits;
      const smokingHabits = parseCsvParam(req.query.smokingHabits);
      if (smokingHabits) filters.smokingHabits = smokingHabits;
      const drinkingHabits = parseCsvParam(req.query.drinkingHabits);
      if (drinkingHabits) filters.drinkingHabits = drinkingHabits;
      const religiousness = parseCsvParam(req.query.religiousness);
      if (religiousness) filters.religiousness = religiousness;
      const quranReading = parseCsvParam(req.query.quranReading);
      if (quranReading) filters.quranReading = quranReading;
      
      if (req.query.prayer) filters.prayer = req.query.prayer as string;
      if (req.query.hijab) filters.hijab = req.query.hijab as string;
      if (req.query.beard) filters.beard = req.query.beard as string;
      if (req.query.lightweight) filters.lightweight = req.query.lightweight === "true";

      const result = await searchService.searchProfiles(filters, requesterId, isPremiumUser);
      
      // Clean up passwords and huge base64 strings from profile_details
      const cleanedData = result.data.map((u: any) => {
        const { password, ...safeUser } = u;
        if (safeUser.profile_details) {
          if (safeUser.profile_details.mn_video_intro_draft?.video?.dataUrl?.startsWith("data:")) {
            safeUser.profile_details.mn_video_intro_draft.video.dataUrl = "TRUNCATED_FOR_LISTING";
          }
          if (safeUser.profile_details.mn_voice_intro_draft?.voice?.dataUrl?.startsWith("data:")) {
            safeUser.profile_details.mn_voice_intro_draft.voice.dataUrl = "TRUNCATED_FOR_LISTING";
          }
        }

        // Return full details without masking last names
        return safeUser;
      });

      return res.status(200).json({ success: true, ...result, data: cleanedData });
    } catch (error) {
      console.error("Search API Error:", error);
      return res.status(500).json({ success: false, message: "Internal server error" });
    }
  }

  async updateSearchPreferences(req: Request, res: Response) {
    try {
      const requesterId = getUserIdFromRequest(req);
      if (!requesterId) {
        return res.status(401).json({ success: false, message: "Unauthorized." });
      }

      const { preferences } = req.body;
      if (!preferences) {
        return res.status(400).json({ success: false, message: "Preferences payload missing." });
      }

      await searchService.updateSearchPreferences(requesterId, preferences);
      return res.status(200).json({ success: true, message: "Preferences updated." });
    } catch (error) {
      console.error("Update Preferences API Error:", error);
      return res.status(500).json({ success: false, message: "Internal server error" });
    }
  }
}
