import { Request, Response } from "express";
import { SendOtpUseCase } from "../../applications/use-cases/user/SentOtp.usecase";
import { VerifyOtpUseCase } from "../../applications/use-cases/user/VerifyOtp.usecase";
import { AuthService } from "../../infrastructure/service/AuthService.service";
import { accessTokenConfig, refreshTokenConfig } from "../../infrastructure/config/jwt.config";
import { getAccountBlockForUser } from "../../infrastructure/helpers/accountStatus.helpers";
import prisma from "../../infrastructure/prisma/prisamClient";
import { OtpChannel, OtpPurpose } from "../../domain/entities/otp-core.interface";
import { OtpRepository } from "../../infrastructure/repositories/OtpRepository";
import { OtpDeliveryError } from "../../infrastructure/service/OtpDeliveryResolver";

export class OtpController {
  private otpRepository = new OtpRepository();

  constructor(
    private sendOtpUseCase: SendOtpUseCase,
    private verifyOtpUseCase: VerifyOtpUseCase
  ) {}

  async resendOtp(req: Request, res: Response) {
    try {
      const { phoneNumber, email, channel: inputChannel, purpose: inputPurpose } = req.body;
      const targetInput = (phoneNumber || email || "").toString().trim();
      const channel: OtpChannel = inputChannel === "WHATSAPP" ? "WHATSAPP" : "EMAIL";
      const purpose: OtpPurpose = inputPurpose || "VERIFICATION";

      if (!targetInput) {
        return res.status(400).json({ success: false, message: "Mobile number or email address is required" });
      }

      const isEmailInput = targetInput.includes("@");

      // Find user strictly by the primary identifier provided (mobile_number or existing email)
      const user = await this.otpRepository.findUserByIdentifier(targetInput);

      if (!user) {
        return res.status(404).json({ success: false, message: "No account found matching this mobile number or email address." });
      }

      const accountBlock = getAccountBlockForUser(user);
      if (accountBlock) {
        return res.status(accountBlock.httpStatus).json({
          success: false,
          message: accountBlock.message,
          code: accountBlock.code,
        });
      }

      // Only send Email OTP to an email address already stored on this account (never bind unverified emails here)
      const storedDraftEmail = ((user.profile_details as any)?.mn_basic_details_draft?.email || "").toString().trim().toLowerCase();
      const storedEmail = (user.email && user.email.includes("@"))
        ? user.email.trim().toLowerCase()
        : (storedDraftEmail.includes("@") ? storedDraftEmail : undefined);

      const targetEmail = isEmailInput
        ? targetInput.toLowerCase()
        : storedEmail;

      if (channel === "EMAIL" && !targetEmail) {
        return res.status(400).json({
          success: false,
          message: "No email address is linked to this account. Please sign in with WhatsApp OTP or your password."
        });
      }

      try {
        await this.sendOtpUseCase.execute(
          user.mobile_number,
          targetEmail,
          `${user.first_name || ""} ${user.last_name || ""}`,
          channel,
          purpose
        );
      } catch (useCaseError: any) {
        const statusCode = useCaseError instanceof OtpDeliveryError
          ? useCaseError.statusCode
          : (useCaseError?.message?.toLowerCase().includes("wait") ? 429 : 502);
        return res.status(statusCode).json({
          success: false,
          message: useCaseError.message || "Failed to send verification code.",
        });
      }

      const maskedEmail = targetEmail && targetEmail.includes("@")
        ? targetEmail.replace(/^(.{1,2})[^@]*(@.*)$/, "$1***$2")
        : undefined;
      const maskedMobile = user.mobile_number
        ? user.mobile_number.replace(/^(\+\d{1,3}\d{2})\d+(\d{2})$/, "$1****$2")
        : undefined;

      const responseBody: Record<string, unknown> = {
        success: true,
        channel,
        maskedRecipient: channel === "EMAIL" ? maskedEmail : maskedMobile,
        message: channel === "EMAIL"
          ? `Verification code sent to your email.`
          : `Verification code sent to your WhatsApp.`,
      };
      return res.status(200).json(responseBody);
    } catch (error: any) {
      console.error("Resend OTP error:", error);
      return res
        .status(500)
        .json({ success: false, message: error?.message || "Error sending OTP" });
    }
  }

  async verifyOtp(req: Request, res: Response) {
    try {
      const { phoneNumber, email, otpCode, userId, channel: inputChannel, purpose: inputPurpose } = req.body;
      const targetInput = (phoneNumber || email || "").toString().trim();
      const channel: OtpChannel = inputChannel === "WHATSAPP" ? "WHATSAPP" : "EMAIL";
      const purpose: OtpPurpose = inputPurpose || "VERIFICATION";

      if (!targetInput || !otpCode) {
        return res.status(400).json({ success: false, message: "Phone number or email and OTP are required" });
      }

      const codeString = Array.isArray(otpCode) ? otpCode.join("") : String(otpCode);

      let user = await this.otpRepository.findUserByIdentifier(targetInput);

      if (!user) {
        return res.status(404).json({ success: false, message: "User account not found" });
      }

      const lookupKey = user.mobile_number || targetInput;
      const isValid = await this.verifyOtpUseCase.execute(lookupKey, codeString, channel, purpose);

      if (!isValid) {
        return res.status(400).json({ success: false, message: "Invalid verification code. Please check and try again." });
      }

      const accountBlock = getAccountBlockForUser(user);
      if (accountBlock) {
        return res.status(accountBlock.httpStatus).json({
          success: false,
          message: accountBlock.message,
          code: accountBlock.code,
        });
      }

      if (userId && Number(userId) !== user.id) {
        return res.status(400).json({ success: false, message: "User does not match the provided details" });
      }

      if (user.status === "in_active") {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { status: "active" },
        });
      }

      const accessToken = AuthService.generateToken(
        { userId: user.id },
        accessTokenConfig
      );

      const refreshToken = AuthService.generateToken(
        { userId: user.id },
        refreshTokenConfig
      );

      // Asynchronously update last login timestamp in DB
      prisma.user.update({
        where: { id: user.id },
        data: { last_login: new Date() }
      }).catch(err => console.error("Last login update failed:", err));

      const isProd = process.env.NODE_ENV === "production";
      res.cookie("refresh_token", refreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      const { password: _password, ...safeUser } = user as any;

      return res.status(200).json({
        accessToken,
        token: accessToken,
        refreshToken,
        success: true,
        message: "OTP verified successfully",
        user: safeUser,
      });
    } catch (error) {
      console.error("Verify OTP error:", error);
      return res
        .status(500)
        .json({ success: false, message: "Error verifying OTP" });
    }
  }
}
