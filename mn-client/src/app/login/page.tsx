"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  Phone,
  Lock,
  ArrowRight,
  KeyRound,
  MessageSquare,
  ShieldCheck,
  Mail,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/config";
import { getPostLoginRedirect, setToken } from "@/lib/auth-session";
import { useAuth } from "@/context/AuthContext";
import {
  getMobileMaxLength,
  getMobilePlaceholder,
  normalizeNationalMobileInput,
  validateMobile,
} from "@/lib/registration-validation";
import { COUNTRY_CODES } from "@/lib/constants";

export default function LoginPage() {
  const router = useRouter();
  const { status, isAdmin, refreshAuth } = useAuth();

  useEffect(() => {
    if (status === "authenticated") {
      if (isAdmin) {
        router.replace("/admin");
      } else {
        router.replace("/dashboard");
      }
    }
  }, [status, isAdmin, router]);

  // Main Mode: "password" | "otp"
  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");

  // OTP Channel: "WHATSAPP" | "EMAIL"
  const [otpChannel, setOtpChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");

  // Inputs
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [otp, setOtp] = useState("");

  // State Flags
  const [otpSent, setOtpSent] = useState(false);
  const [otpIdentifier, setOtpIdentifier] = useState("");
  const [sentRecipientLabel, setSentRecipientLabel] = useState("");
  const [showResendEmailPrompt, setShowResendEmailPrompt] = useState(false);
  const [resendEmailValue, setResendEmailValue] = useState("");
  const [resendTimer, setResendTimer] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // Password Login Handler
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const trimmed = mobile.trim();
      const isEmail = trimmed.includes("@");
      let formattedIdentifier = trimmed;

      if (!isEmail) {
        let cleanDigits = trimmed.replace(/\D/g, "");
        if (cleanDigits.startsWith("0")) {
          cleanDigits = cleanDigits.replace(/^0+/, "");
        }
        if (trimmed.startsWith("+")) {
          formattedIdentifier = `+${cleanDigits}`;
        } else {
          const rawCode = countryCode.replace(/\D/g, "");
          if (cleanDigits.startsWith(rawCode) && cleanDigits.length > rawCode.length + 7) {
            formattedIdentifier = `+${cleanDigits}`;
          } else {
            formattedIdentifier = `${countryCode}${cleanDigits}`;
          }
        }
      }

      const response = await fetch(`${API_URL}/user/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile_number: formattedIdentifier,
          password,
        }),
      });

      let data: any = {};
      try {
        data = await response.json();
      } catch {
        throw new Error("Unable to reach the server. Please check your internet connection.");
      }

      if (!response.ok || !data.token) {
        throw new Error(data.message || "Invalid mobile number or password");
      }

      setToken(data.token);
      refreshAuth();
      const redirectUrl = getPostLoginRedirect();
      router.replace(redirectUrl);
    } catch (err: any) {
      setError(err.message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  // WhatsApp OTP Send Handler
  const handleSendWhatsAppOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMobile = mobile.replace(/\D/g, "");
    if (!cleanMobile) {
      setError("Please enter your registered mobile number.");
      return;
    }

    const mobileValidationError = validateMobile(countryCode, cleanMobile);
    if (mobileValidationError) {
      setError(mobileValidationError);
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);

    const fullPhone = `${countryCode}${cleanMobile.replace(/^0+/, "")}`;

    try {
      const res = await fetch(`${API_URL}/otp/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: fullPhone,
          channel: "WHATSAPP",
          purpose: "VERIFICATION",
        }),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        throw new Error("Unable to reach the server. Please try again.");
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to send WhatsApp OTP. Please check your mobile number.");
      }

      setOtpChannel("WHATSAPP");
      setOtpIdentifier(fullPhone);
      setSentRecipientLabel(data.maskedRecipient || getMaskedRecipient("WHATSAPP", fullPhone));
      setShowResendEmailPrompt(false);
      setOtpSent(true);
      setResendTimer(60);
      setSuccessMsg(data.message || `Verification code sent to your WhatsApp number ${fullPhone}`);
    } catch (err: any) {
      setError(err.message || "Failed to send WhatsApp OTP.");
    } finally {
      setIsLoading(false);
    }
  };

  // Email OTP Send Handler
  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = emailOtpInput.trim();
    if (!target) {
      setError("Please enter your registered email address.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`${API_URL}/otp/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: target,
          channel: "EMAIL",
          purpose: "VERIFICATION",
        }),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        throw new Error("Unable to reach the server. Please try again.");
      }

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to send OTP. Please check your email address.");
      }

      setOtpChannel("EMAIL");
      setOtpIdentifier(target);
      setSentRecipientLabel(data.maskedRecipient || getMaskedRecipient("EMAIL", target));
      setShowResendEmailPrompt(false);
      setOtpSent(true);
      setResendTimer(60);
      setSuccessMsg(data.message || "Verification code sent to your email inbox.");
    } catch (err: any) {
      setError(err.message || "Failed to send OTP.");
    } finally {
      setIsLoading(false);
    }
  };

  // Resend OTP via selected channel (WhatsApp or Email) from Step 2
  const handleResendViaChannel = async (targetChannel: "WHATSAPP" | "EMAIL", explicitEmail?: string) => {
    const isSwitchingChannel = targetChannel !== otpChannel;
    if (!isSwitchingChannel && resendTimer > 0) return;

    const identifier =
      otpIdentifier ||
      (mobile.trim() ? `${countryCode}${mobile.replace(/\D/g, "").replace(/^0+/, "")}` : "") ||
      emailOtpInput.trim();

    if (!identifier) {
      setError("Please enter your mobile number or email address.");
      return;
    }

    const emailToSend = (explicitEmail ?? (resendEmailValue || emailOtpInput)).trim();
    if (targetChannel === "EMAIL" && explicitEmail !== undefined && !emailToSend) {
      setError("Please enter your email address.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`${API_URL}/otp/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: identifier,
          email: emailToSend || undefined,
          channel: targetChannel,
          purpose: "VERIFICATION",
        }),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        throw new Error("Unable to reach the server. Please try again.");
      }

      if (!res.ok || !data.success) {
        if (targetChannel === "EMAIL" && /enter your email/i.test(data.message || "")) {
          setShowResendEmailPrompt(true);
        }
        throw new Error(data.message || `Failed to send ${targetChannel === "EMAIL" ? "Email" : "WhatsApp"} OTP.`);
      }

      setOtpChannel(targetChannel);
      setOtpIdentifier(identifier);
      setShowResendEmailPrompt(false);
      if (emailToSend && !emailOtpInput.trim()) {
        setEmailOtpInput(emailToSend);
      }
      setSentRecipientLabel(
        data.maskedRecipient || getMaskedRecipient(targetChannel, targetChannel === "EMAIL" ? emailToSend || identifier : identifier)
      );
      setOtp("");
      setResendTimer(60);
      setSuccessMsg(
        data.message ||
          (targetChannel === "EMAIL"
            ? "Verification code sent to your email inbox."
            : "Verification code sent to your WhatsApp.")
      );
    } catch (err: any) {
      setError(err.message || "Failed to resend OTP.");
    } finally {
      setIsLoading(false);
    }
  };

  // OTP Verify Handler (For both WhatsApp and Email OTP)
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.trim().length < 4) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const target =
        otpIdentifier ||
        (otpChannel === "WHATSAPP"
          ? `${countryCode}${mobile.replace(/\D/g, "").replace(/^0+/, "")}`
          : emailOtpInput.trim());

      const res = await fetch(`${API_URL}/otp/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: target,
          otpCode: otp.trim(),
          channel: otpChannel,
        }),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        throw new Error("Unable to verify code. Please try again.");
      }

      if (!res.ok || (!data.accessToken && !data.token)) {
        throw new Error(data.message || "Invalid or expired OTP code.");
      }

      const authToken = data.accessToken || data.token;
      setToken(authToken);
      refreshAuth();
      router.replace(getPostLoginRedirect());
    } catch (err: any) {
      setError(err.message || "Failed to verify OTP.");
    } finally {
      setIsLoading(false);
    }
  };

  const getMaskedRecipient = (channelOverride?: "WHATSAPP" | "EMAIL", valueOverride?: string) => {
    const ch = channelOverride || otpChannel;
    if (ch === "WHATSAPP") {
      const raw = (valueOverride || mobile).replace(/\D/g, "");
      if (!raw) return "your WhatsApp";
      if (raw.length <= 4) return raw;
      return `${raw.slice(0, 4)}****${raw.slice(-2)}`;
    }
    const val = (valueOverride || emailOtpInput).trim();
    const [name, domain] = val.split("@");
    if (!domain) return val || "your email";
    return `${name.slice(0, 2)}***@${domain}`;
  };

  return (
    <div className="min-h-screen flex bg-gray-50 items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-150 shadow-xl p-6 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full"
        >
          {/* Logo */}
          <div className="flex justify-center mb-5">
            <Image
              src="/logoMain-01.svg"
              alt="Malappuram Nikah"
              width={140}
              height={70}
              className="h-12 w-auto object-contain"
            />
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold font-playfair text-gray-900 mb-1 text-center">Sign In</h1>
          <p className="text-gray-500 mb-6 text-xs sm:text-sm text-center">
            New here?{" "}
            <Link href="/" className="text-brand-600 font-medium hover:underline">
              Create a free account
            </Link>
          </p>

          {/* Top 2-Tab Segmented Control (Clean & Uncrowded) */}
          <div className="flex rounded-2xl bg-gray-100 p-1 mb-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setLoginMode("password");
                setOtpSent(false);
                setOtp("");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                loginMode === "password"
                  ? "bg-white text-brand-700 shadow-sm font-bold"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Lock className="w-4 h-4" /> Password
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode("otp");
                setOtpSent(false);
                setOtp("");
                setError(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-3 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                loginMode === "otp"
                  ? "bg-white text-emerald-700 shadow-sm font-bold"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <KeyRound className="w-4 h-4 text-emerald-600" /> OTP Sign In
            </button>
          </div>

          {/* Feedback Banners */}
          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 p-3.5 bg-red-50 text-red-700 text-xs font-semibold rounded-xl border border-red-150"
              >
                {error}
              </motion.div>
            )}

            {successMsg && !error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 p-3.5 bg-emerald-50 text-emerald-800 text-xs font-semibold rounded-xl border border-emerald-200"
              >
                {successMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ─── 1. PASSWORD LOGIN FORM ─── */}
          {loginMode === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Mobile Number</label>
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-28 px-2 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-xs font-semibold appearance-none bg-gray-50 text-center"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                      <Phone className="h-4 w-4 text-gray-400" />
                    </div>
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="Enter mobile number"
                      required
                      className="w-full pl-9 pr-3 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">Password</label>
                  <Link href="/forgot-password" className="text-xs text-brand-600 hover:underline font-medium">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    className="w-full pl-9 pr-10 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !mobile || !password}
                className="w-full bg-brand-600 text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-700 active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-sm hover:shadow flex items-center justify-center gap-2 text-sm mt-3"
              >
                {isLoading ? (
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ─── 2. OTP SIGN IN FORM (With WhatsApp / Email Channel Switcher) ─── */}
          {loginMode === "otp" && (
            <div className="space-y-4">
              {!otpSent ? (
                <div>
                  {/* Channel Switcher Dropdown / Pills */}
                  <div className="mb-4">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Send Verification Code Via</label>
                    <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpChannel("WHATSAPP");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          otpChannel === "WHATSAPP"
                            ? "bg-emerald-600 text-white shadow-sm font-bold"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpChannel("EMAIL");
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          otpChannel === "EMAIL"
                            ? "bg-brand-600 text-white shadow-sm font-bold"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" /> Email
                      </button>
                    </div>
                  </div>

                  {/* WhatsApp Channel Form */}
                  {otpChannel === "WHATSAPP" ? (
                    <form onSubmit={handleSendWhatsAppOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Registered Mobile Number</label>
                        <div className="flex gap-2">
                          <select
                            value={countryCode}
                            onChange={(e) => {
                              const newCode = e.target.value;
                              setCountryCode(newCode);
                              setMobile((prev) => normalizeNationalMobileInput(newCode, prev));
                            }}
                            className="w-28 px-2 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-xs font-semibold appearance-none bg-gray-50 text-center"
                          >
                            {COUNTRY_CODES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <div className="relative flex-1">
                            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                              <Phone className="h-4 w-4 text-gray-400" />
                            </div>
                            <input
                              type="tel"
                              value={mobile}
                              maxLength={getMobileMaxLength(countryCode) + 5}
                              onChange={(e) => setMobile(normalizeNationalMobileInput(countryCode, e.target.value))}
                              placeholder={getMobilePlaceholder(countryCode)}
                              required
                              className="w-full pl-9 pr-3 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-medium"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || !mobile.trim()}
                        className="w-full bg-emerald-600 text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-emerald-700 active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-sm hover:shadow flex items-center justify-center gap-2 text-sm mt-3"
                      >
                        {isLoading ? (
                          <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <>
                            <MessageSquare className="w-4 h-4" />
                            Send WhatsApp OTP
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    /* Email Channel Form */
                    <form onSubmit={handleSendEmailOtp} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Registered Email Address</label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-400">
                            <Mail className="h-4 w-4" />
                          </div>
                          <input
                            type="email"
                            value={emailOtpInput}
                            onChange={(e) => setEmailOtpInput(e.target.value)}
                            placeholder="name@example.com"
                            required
                            className="w-full pl-9 pr-3 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isLoading || !emailOtpInput.trim()}
                        className="w-full bg-brand-600 text-white font-semibold py-3.5 px-4 rounded-xl hover:bg-brand-700 active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-sm hover:shadow flex items-center justify-center gap-2 text-sm mt-3"
                      >
                        {isLoading ? (
                          <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <>
                            <Mail className="w-4 h-4" />
                            Send Email OTP
                          </>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                /* Step 2: Verify OTP Code */
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className={`p-3 rounded-xl text-center border ${
                    otpChannel === "WHATSAPP"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-brand-50 border-brand-200 text-brand-800"
                  }`}>
                    <p className="text-xs font-medium">
                      Code sent via {otpChannel === "WHATSAPP" ? "WhatsApp" : "Email"} to{" "}
                      <span className="font-bold">{sentRecipientLabel || getMaskedRecipient()}</span>
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">6-Digit Verification Code</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-400">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder="Enter 6-digit OTP"
                        required
                        className="w-full pl-9 pr-3 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-mono tracking-widest text-center text-lg font-bold text-gray-800"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || otp.length < 4}
                    className={`w-full text-white font-semibold py-3.5 px-4 rounded-xl active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none shadow-sm hover:shadow flex items-center justify-center gap-2 text-sm mt-3 ${
                      otpChannel === "WHATSAPP"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-brand-600 hover:bg-brand-700"
                    }`}
                  >
                    {isLoading ? (
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        Verify & Sign In
                      </>
                    )}
                  </button>

                  <div className="pt-3 border-t border-gray-100 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSent(false);
                          setOtp("");
                          setOtpIdentifier("");
                          setSentRecipientLabel("");
                          setShowResendEmailPrompt(false);
                          setResendTimer(0);
                          setError(null);
                        }}
                        className="text-gray-500 hover:text-gray-700 font-medium"
                      >
                        Change {otpChannel === "WHATSAPP" ? "Number" : "Email"}
                      </button>
                      <span className="text-[11px] font-medium text-gray-500">Resend OTP via:</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleResendViaChannel("WHATSAPP")}
                        disabled={isLoading || (otpChannel === "WHATSAPP" && resendTimer > 0)}
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          otpChannel === "WHATSAPP" && resendTimer > 0
                            ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
                            : "bg-emerald-50/70 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {otpChannel === "WHATSAPP" && resendTimer > 0 ? `WhatsApp (${resendTimer}s)` : "WhatsApp"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleResendViaChannel("EMAIL")}
                        disabled={isLoading || (otpChannel === "EMAIL" && resendTimer > 0)}
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          otpChannel === "EMAIL" && resendTimer > 0
                            ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
                            : "bg-brand-50/70 border-brand-200 text-brand-700 hover:bg-brand-100"
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {otpChannel === "EMAIL" && resendTimer > 0 ? `Email (${resendTimer}s)` : "Email"}
                      </button>
                    </div>

                    {showResendEmailPrompt && (
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={resendEmailValue}
                          onChange={(e) => setResendEmailValue(e.target.value)}
                          placeholder="Enter email address for OTP"
                          className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleResendViaChannel("EMAIL", resendEmailValue)}
                          disabled={isLoading || !resendEmailValue.trim()}
                          className="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-50"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}

          <p className="mt-6 text-center text-xs text-gray-400">
            By signing in, you agree to our{" "}
            <Link href="/terms" className="underline hover:text-brand-600">Terms</Link>
            {" "}and{" "}
            <Link href="/privacy" className="underline hover:text-brand-600">Privacy Policy</Link>.
          </p>
        </motion.div>
      </div>
    </div>
  );
}
