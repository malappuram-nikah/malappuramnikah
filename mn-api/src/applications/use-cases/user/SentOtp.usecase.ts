import { IOtpRepository } from "../../../domain/interfaces/IOtpRepository";
import { OtpService } from "../../services/OtpService";
import { OtpDeliveryError, OtpDeliveryResolver } from "../../../infrastructure/service/OtpDeliveryResolver";
import { OtpChannel, OtpPurpose } from "../../../domain/entities/otp-core.interface";

export class SendOtpUseCase {
  constructor(private otpRepository: IOtpRepository) {}

  async execute(
    targetIdentifier: string,
    recipientEmail?: string,
    recipientName?: string,
    channel: OtpChannel = "EMAIL",
    purpose: OtpPurpose = "VERIFICATION"
  ): Promise<string> {
    const result = await OtpService.requestOtp({
      targetIdentifier,
      channel,
      purpose,
    });

    if (!result.success || !result.otpCode) {
      const isCooldown = result.message?.toLowerCase().includes("wait");
      const statusCode = isCooldown ? 429 : 400;
      throw new OtpDeliveryError(result.message || "Failed to generate OTP", statusCode);
    }

    const otpCode = result.otpCode;
    const recipient = channel === "EMAIL"
      ? (targetIdentifier.includes("@") ? targetIdentifier : (recipientEmail || targetIdentifier))
      : targetIdentifier;

    const provider = OtpDeliveryResolver.resolveProvider(channel);
    try {
      const deliveryResult = await provider.sendOtp({
        recipient,
        otpCode,
        name: recipientName,
        purpose,
      });

      if (!deliveryResult.success) {
        if (result.userId && typeof this.otpRepository.deleteUserOtps === "function") {
          await this.otpRepository.deleteUserOtps(result.userId, channel, purpose);
        }
        throw new OtpDeliveryError(
          deliveryResult.message || `Failed to deliver ${channel.toLowerCase()} verification code.`,
          502
        );
      }
    } catch (err: any) {
      if (result.userId && typeof this.otpRepository.deleteUserOtps === "function") {
        await this.otpRepository.deleteUserOtps(result.userId, channel, purpose);
      }
      console.error(`[OTP DELIVERY ERROR] Channel ${channel} delivery failed:`, err);
      if (err instanceof OtpDeliveryError) {
        throw err;
      }
      throw new OtpDeliveryError(err?.message || `Failed to deliver ${channel.toLowerCase()} verification code.`, 502);
    }

    return otpCode;
  }
}
