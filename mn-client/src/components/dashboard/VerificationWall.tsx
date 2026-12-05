"use client";

import React, { useState, useEffect } from "react";
import { useUser } from "@/context/UserContext";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, ShieldCheck, AlertCircle, Upload, Clock, Lock, X } from "lucide-react";
import IdentityVerificationForm from "@/components/dashboard/IdentityVerificationForm";

export default function VerificationWall({ children }: { children: React.ReactNode }) {
  const { currentUser, loadingUser, refreshUser } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  useEffect(() => {
    if (!isUploadModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsUploadModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isUploadModalOpen]);

  if (loadingUser) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-gray-400">
        <Loader2 className="w-7 h-7 animate-spin text-[#026d77]" />
      </div>
    );
  }

  if (!currentUser) {
    return null;
  }

  // Handle referral-only guest accounts
  if (currentUser.status === "referral_only") {
    if (pathname !== "/dashboard/referral" && pathname !== "/dashboard/settings") {
      router.replace("/dashboard/referral");
      return null;
    }
    return <>{children}</>;
  }

  // Define verification statuses that bypass the wall
  const isVerified = currentUser.kyc_status === "VERIFIED";

  // If user has not uploaded their ID and is not on settings or profile-builder, restrict access
  if (!isVerified && pathname !== "/dashboard/settings" && pathname !== "/dashboard/profile-builder") {
    const isUnderReview = currentUser.kyc_status === "PENDING" || currentUser.kyc_status === "UNDER_REVIEW";
    const isRejected = currentUser.kyc_status === "REJECTED";

    return (
      <>
        <div className="py-10 px-4">
          <div className="w-full max-w-md mx-auto bg-white border border-gray-200 rounded-xl shadow-xs p-6 sm:p-7 text-center space-y-5">
            {isUnderReview ? (
              <>
                <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                  <Clock className="w-5 h-5" />
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Verification in progress
                  </h2>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Your ID document has been submitted and is currently being reviewed by our team. Full access will unlock once approved.
                  </p>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg px-3.5 py-2.5 text-xs text-gray-600">
                  Reviews are typically completed within a few hours.
                </div>

                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(true)}
                    className="w-full py-2.5 px-4 bg-[#026d77] hover:bg-[#025860] text-white font-medium text-sm rounded-lg transition-colors cursor-pointer"
                  >
                    View Verification Status
                  </button>
                  <p className="text-xs font-medium text-gray-600">
                    No. 1 Trusted Verified Profiles Only
                  </p>
                </div>
              </>
            ) : (
              <>
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center mx-auto border ${
                    isRejected
                      ? "bg-red-50 border-red-200 text-red-600"
                      : "bg-teal-50 border-teal-200 text-[#026d77]"
                  }`}
                >
                  {isRejected ? <AlertCircle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold text-gray-900">
                    {isRejected ? "ID verification not approved" : "Verify your identity"}
                  </h2>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Upload a valid government-issued ID (Aadhaar Card or Passport) to access search, matches, and chat.
                  </p>
                </div>

                {isRejected && currentUser.kyc_rejected_reason && (
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 text-left text-xs text-red-700">
                    <span className="font-semibold">Reason: </span>
                    {currentUser.kyc_rejected_reason}
                  </div>
                )}

                <div className="bg-gray-50 border border-gray-200 rounded-lg px-3.5 py-2.5 text-left space-y-1 text-xs text-gray-600">
                  <p>
                    <span className="font-medium text-gray-800">Accepted IDs:</span> Aadhaar Card, Passport, Driving License, or Voter ID
                  </p>
                  <p className="flex items-center gap-1.5 text-gray-500">
                    <Lock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    Encrypted and visible only to our verification team
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsUploadModalOpen(true)}
                    className="w-full py-2.5 px-4 bg-[#026d77] hover:bg-[#025860] text-white font-medium text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Upload ID Proof
                  </button>
                  <p className="text-xs font-medium text-gray-600">
                    No. 1 Trusted Verified Profiles Only
                  </p>
                </div>
              </>
            )}

            <div className="pt-1 border-t border-gray-100">
              <a
                href={
                  isUnderReview
                    ? "https://wa.me/919961341443?text=Hello%20MalappuramNikah%20Support%2C%20I%20have%20submitted%20my%20ID.%20Please%20approve%20my%20verification."
                    : "https://wa.me/919961341443?text=Hello%20MalappuramNikah%20Support%2C%20I%20need%20help%20with%20ID%20verification."
                }
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-gray-500 hover:text-[#026d77] transition-colors"
              >
                Need help? Contact Support (+91 99613 41443)
              </a>
            </div>
          </div>
        </div>

        {/* Direct ID Upload Modal */}
        {isUploadModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsUploadModalOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="kyc-upload-modal-title"
              className="w-full max-w-lg bg-white border border-gray-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100 sticky top-0 bg-white z-10">
                <div>
                  <h3 id="kyc-upload-modal-title" className="text-base font-semibold text-gray-900">
                    {isUnderReview ? "Verification Status" : "Upload ID Proof"}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {isUnderReview
                      ? "Current status of your submitted government ID"
                      : "Government-issued identity verification"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5">
                <IdentityVerificationForm
                  inModal
                  initialShowForm={!isUnderReview}
                  onCancel={() => setIsUploadModalOpen(false)}
                  onSuccess={async () => {
                    await refreshUser();
                    setIsUploadModalOpen(false);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return <>{children}</>;
}
