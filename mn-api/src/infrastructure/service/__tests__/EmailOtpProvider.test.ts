import assert from "node:assert";
import { EmailOtpProvider } from "../EmailOtpProvider";
import { EmailOtpService } from "../EmailOtpService";
import { OtpDeliveryResolver, OtpDeliveryError } from "../OtpDeliveryResolver";
import { SendOtpUseCase } from "../../../applications/use-cases/user/SentOtp.usecase";
import { OtpService } from "../../../applications/services/OtpService";

async function runTests() {
  console.log("==========================================");
  console.log("Running EmailOtpProvider & Resolver Unit Tests");
  console.log("==========================================");

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      console.log(`✓ PASS: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`✗ FAIL: ${name}`);
      console.error(err);
      failed++;
    }
  }

  await test("1. EmailOtpProvider: Has correct channel property", async () => {
    const provider = new EmailOtpProvider();
    assert.strictEqual(provider.channel, "EMAIL");
  });

  /** Temporarily clears email provider env vars and restores them after fn(). */
  async function withClearedEmailEnv(nodeEnv: string | undefined, fn: () => Promise<void>) {
    const keys = ["NODE_ENV", "EMAIL_PASS", "SMTP_PASS", "GMAIL_APP_PASSWORD", "RESEND_API_KEY", "BREVO_API_KEY"];
    const prev = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    try {
      for (const k of keys) delete process.env[k];
      if (nodeEnv !== undefined) process.env.NODE_ENV = nodeEnv;
      await fn();
    } finally {
      for (const k of keys) {
        if (prev[k] !== undefined) process.env[k] = prev[k];
        else delete process.env[k];
      }
    }
  }

  await test("2. EmailOtpProvider: Successfully dispatches sendOtp request", async () => {
    await withClearedEmailEnv("test", async () => {
      const provider = new EmailOtpProvider();
      const result = await provider.sendOtp({
        recipient: "test_delivery@example.com",
        otpCode: "654321",
        name: "Delivery Tester",
        purpose: "VERIFICATION",
      });

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.provider, "EmailOtpService");
    });
  });

  await test("3. OtpDeliveryResolver: Resolves EMAIL to EmailOtpProvider instance", async () => {
    const provider = OtpDeliveryResolver.resolveProvider("EMAIL");
    assert.ok(provider);
    assert.strictEqual(provider.channel, "EMAIL");
  });

  await test("4. OtpDeliveryResolver: Resolves WHATSAPP to WhatsAppOtpProvider & throws error for unknown channels", async () => {
    const waProvider = OtpDeliveryResolver.resolveProvider("WHATSAPP");
    assert.ok(waProvider);
    assert.strictEqual(waProvider.channel, "WHATSAPP");

    assert.throws(
      () => {
        OtpDeliveryResolver.resolveProvider("UNSUPPORTED_CHANNEL");
      },
      (err: any) => {
        assert.ok(err instanceof OtpDeliveryError);
        assert.strictEqual(err.statusCode, 400);
        return true;
      }
    );
  });

  await test("5. OtpDeliveryResolver: Defaults to EMAIL when channel is omitted", async () => {
    const provider = OtpDeliveryResolver.resolveProvider();
    assert.ok(provider);
    assert.strictEqual(provider.channel, "EMAIL");
  });

  await test("6. EmailOtpService: Production fails loudly when no email credentials are set", async () => {
    await withClearedEmailEnv("production", async () => {
      const res = await EmailOtpService.sendOtp("user@example.com", "123456", "Tester", "PASSWORD_RESET");
      assert.strictEqual(res.success, false);
      assert.ok(res.message.toLowerCase().includes("not configured"));
    });
  });

  await test("7. SendOtpUseCase: Cleans up OTP record and throws OtpDeliveryError(502) on failed delivery", async () => {
    const origRequestOtp = OtpService.requestOtp;
    const origResolve = OtpDeliveryResolver.resolveProvider;
    let deletedArgs: any = null;

    try {
      (OtpService as any).requestOtp = async () => ({
        success: true,
        message: "ok",
        otpCode: "654321",
        userId: 999,
      });
      (OtpDeliveryResolver as any).resolveProvider = () => ({
        channel: "EMAIL",
        sendOtp: async () => ({
          success: false,
          message: "SMTP timeout",
          provider: "EmailOtpService",
        }),
      });

      const fakeRepo: any = {
        deleteUserOtps: async (userId: number, channel: string, purpose: string) => {
          deletedArgs = { userId, channel, purpose };
        },
      };

      const uc = new SendOtpUseCase(fakeRepo);
      let caught: any = null;
      try {
        await uc.execute("user@example.com", "user@example.com", "Test", "EMAIL", "VERIFICATION");
      } catch (err) {
        caught = err;
      }

      assert.ok(caught instanceof OtpDeliveryError);
      assert.strictEqual(caught.statusCode, 502);
      assert.ok(caught.message.includes("SMTP timeout"));
      assert.deepStrictEqual(deletedArgs, { userId: 999, channel: "EMAIL", purpose: "VERIFICATION" });
    } finally {
      (OtpService as any).requestOtp = origRequestOtp;
      (OtpDeliveryResolver as any).resolveProvider = origResolve;
    }
  });

  console.log("------------------------------------------");
  console.log(`Summary: ${passed} passed, ${failed} failed.`);
  console.log("==========================================");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
