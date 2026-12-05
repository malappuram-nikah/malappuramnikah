"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  ShieldCheck,
  XCircle,
  FileCheck,
  Lock
} from "lucide-react";
import { API_URL } from "@/lib/config";

interface UserKycInfo {
  kyc_status: string;
  kyc_document_type: string | null;
  kyc_front_url: string | null;
  kyc_back_url: string | null;
  kyc_rejected_reason: string | null;
  kyc_submitted_at: string | null;
  kyc_verified_at: string | null;
}

interface IdentityVerificationFormProps {
  isWizard?: boolean;
  inModal?: boolean;
  initialShowForm?: boolean;
  onBack?: () => void;
  onNext?: () => void;
  onCancel?: () => void;
  onSuccess?: () => void | Promise<void>;
}

interface UploadedDocFile {
  name: string;
  base64: string;
  type: string;
}

interface DocumentDropzoneProps {
  label: string;
  required?: boolean;
  optional?: boolean;
  file: UploadedDocFile | null;
  uploading: boolean;
  progress: number;
  previewAlt: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}

/** Clean standard file upload dropzone for KYC front/back document capture. */
function DocumentDropzone({
  label,
  required,
  optional,
  file,
  uploading,
  progress,
  previewAlt,
  onChange,
  onRemove,
}: DocumentDropzoneProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
        {optional && <span className="text-gray-400 font-normal">(Optional)</span>}
      </label>

      {!file ? (
        <div className="relative border border-dashed border-gray-300 rounded-lg p-4 hover:border-[#026d77] hover:bg-gray-50/80 transition-colors text-center flex flex-col items-center justify-center min-h-[124px] bg-gray-50/40">
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf"
            onChange={onChange}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            disabled={uploading}
          />
          {uploading ? (
            <div className="w-full max-w-[150px] space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-gray-600">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                <div className="h-full bg-[#026d77] transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          ) : (
            <>
              <Upload className="w-5 h-5 text-gray-400 mb-2" />
              <p className="text-xs font-medium text-gray-700">Choose file or drag here</p>
              <p className="text-[11px] text-gray-400 mt-0.5">JPG, PNG or PDF (max 5MB)</p>
            </>
          )}
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 relative flex flex-col items-center justify-center min-h-[124px]">
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-2 right-2 p-1 bg-white text-gray-500 hover:text-red-600 rounded-md border border-gray-200 transition-colors cursor-pointer"
            title="Remove document"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          {file.type === "application/pdf" ? (
            <div className="flex flex-col items-center text-center p-2">
              <FileText className="w-8 h-8 text-red-500 mb-1.5" />
              <p className="text-xs font-medium text-gray-800 truncate max-w-[170px]">{file.name}</p>
              <p className="text-[11px] text-gray-400">PDF Document</p>
            </div>
          ) : (
            <div className="flex flex-col items-center p-1">
              <img
                src={file.base64}
                alt={previewAlt}
                className="max-h-[88px] rounded object-contain border border-gray-200 bg-white"
              />
              <p className="text-[11px] text-gray-500 mt-1.5 truncate max-w-[170px]">{file.name}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function IdentityVerificationForm({
  isWizard = false,
  inModal = false,
  initialShowForm = false,
  onBack,
  onNext,
  onCancel,
  onSuccess,
}: IdentityVerificationFormProps) {
  const [kycInfo, setKycInfo] = useState<UserKycInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Upload Form State
  const [documentType, setDocumentType] = useState("Aadhaar Card");
  const [frontFile, setFrontFile] = useState<UploadedDocFile | null>(null);
  const [backFile, setBackFile] = useState<UploadedDocFile | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{ front: number; back: number }>({ front: 0, back: 0 });
  const [uploadingFront, setUploadingFront] = useState(false);
  const [uploadingBack, setUploadingBack] = useState(false);

  // Force show upload form even if rejected, so user can resubmit immediately
  const [forceShowForm, setForceShowForm] = useState(initialShowForm);

  const fetchKycStatus = async () => {
    try {
      const token = localStorage.getItem("mn_token");
      let userId = null;
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.userId;
      }

      if (!userId) {
        setError("User authentication failed.");
        setLoading(false);
        return;
      }

      const res = await fetch(`${API_URL}/user/${userId}?t=${Date.now()}`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {},
        cache: "no-store"
      });
      const data = await res.json();
      if (data.success && data.user) {
        setKycInfo({
          kyc_status: data.user.kyc_status || "NOT_SUBMITTED",
          kyc_document_type: data.user.kyc_document_type,
          kyc_front_url: data.user.kyc_front_url,
          kyc_back_url: data.user.kyc_back_url,
          kyc_rejected_reason: data.user.kyc_rejected_reason,
          kyc_submitted_at: data.user.kyc_submitted_at,
          kyc_verified_at: data.user.kyc_verified_at
        });
        
        // Sync to local storage for profile strength calculation
        localStorage.setItem("mn_kyc_status", data.user.kyc_status || "NOT_SUBMITTED");
      }
    } catch (err: any) {
      console.error("Failed to load KYC info", err);
      setError("Failed to connect to backend server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKycStatus();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, side: "front" | "back") => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type: JPG, JPEG, PNG, PDF
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      setError("Invalid file type. Only JPG, JPEG, PNG, and PDF files are allowed.");
      return;
    }

    // Validate size: 5MB limit
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError("File size exceeds 5MB limit. Please upload a smaller file.");
      return;
    }

    if (side === "front") {
      setUploadingFront(true);
      setUploadProgress(prev => ({ ...prev, front: 10 }));
    } else {
      setUploadingBack(true);
      setUploadProgress(prev => ({ ...prev, back: 10 }));
    }

    const reader = new FileReader();

    // Simulate progress bar while loading
    let progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        const curr = side === "front" ? prev.front : prev.back;
        if (curr >= 90) {
          clearInterval(progressInterval);
          return prev;
        }
        return {
          ...prev,
          [side]: curr + 15
        };
      });
    }, 100);

    reader.onload = (event) => {
      clearInterval(progressInterval);
      setUploadProgress(prev => ({ ...prev, [side]: 100 }));
      
      setTimeout(() => {
        const base64String = event.target?.result as string;
        if (side === "front") {
          setFrontFile({
            name: file.name,
            base64: base64String,
            type: file.type
          });
          setUploadingFront(false);
        } else {
          setBackFile({
            name: file.name,
            base64: base64String,
            type: file.type
          });
          setUploadingBack(false);
        }
      }, 300);
    };

    reader.readAsDataURL(file);
  };

  const handleRemoveFile = (side: "front" | "back") => {
    if (side === "front") {
      setFrontFile(null);
      setUploadProgress(prev => ({ ...prev, front: 0 }));
    } else {
      setBackFile(null);
      setUploadProgress(prev => ({ ...prev, back: 0 }));
    }
  };

  const handleSubmit = async () => {
    setError("");
    setSuccess("");

    if (!frontFile) {
      setError("Front side document upload is mandatory.");
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("mn_token");
      const res = await fetch(`${API_URL}/user/kyc/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": token ? `Bearer ${token}` : ""
        },
        body: JSON.stringify({
          document_type: documentType,
          front_base64: frontFile.base64,
          back_base64: backFile?.base64 || null
        })
      });

      const data = await res.json();
      if (data.success) {
        setSuccess("Identity verification request submitted successfully!");
        setForceShowForm(false);
        setFrontFile(null);
        setBackFile(null);
        localStorage.setItem("mn_kyc_status", "PENDING");
        await fetchKycStatus();
        if (onSuccess) {
          await onSuccess();
        }
        if (isWizard && onNext) {
          setTimeout(() => {
            onNext();
          }, 600);
        }
      } else {
        setError(data.message || "Failed to submit request.");
      }
    } catch (err: any) {
      console.error(err);
      setError("An error occurred during submission.");
    } finally {
      setSubmitting(false);
    }
  };

  const getSecureDocumentUrl = (fileName: string) => {
    const token = localStorage.getItem("mn_token");
    return `${API_URL}/user/kyc/document/${fileName}?token=${token}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8 text-gray-500">
        <span className="w-6 h-6 border-2 border-brand-200 border-t-brand-600 rounded-full animate-spin mr-2" />
        Loading verification details...
      </div>
    );
  }

  const currentStatus = kycInfo?.kyc_status || "NOT_SUBMITTED";

  // If status is VERIFIED, PENDING, or UNDER_REVIEW (and not forcing form show for resubmission)
  if (
    (currentStatus === "VERIFIED" || 
     currentStatus === "PENDING" || 
     currentStatus === "UNDER_REVIEW" || 
     (currentStatus === "REJECTED" && !forceShowForm))
  ) {
    return (
      <div className="space-y-5">
        {!inModal && (
          <div className="border-b border-gray-100 pb-3.5">
            <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#026d77]" />
              Identity Verification Status
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">Track the status of your government ID verification.</p>
          </div>
        )}

        {/* Verification Alert Banner */}
        {currentStatus === "VERIFIED" && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-green-900 text-sm">Identity Verified</h4>
              <p className="text-xs text-green-800 mt-0.5 leading-relaxed">
                Your identity has been verified. An ID Verified badge is active on your profile.
              </p>
              {kycInfo?.kyc_verified_at && (
                <p className="text-[11px] text-green-700 mt-1.5">
                  Verified on {new Date(kycInfo.kyc_verified_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })}
                </p>
              )}
            </div>
          </div>
        )}

        {(currentStatus === "PENDING" || currentStatus === "UNDER_REVIEW") && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-amber-900 text-sm">
                {currentStatus === "UNDER_REVIEW" ? "Document Under Review" : "Verification Pending"}
              </h4>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Your submitted ID document is being reviewed by our team. Most reviews are completed within a few hours.
              </p>
            </div>
          </div>
        )}

        {currentStatus === "REJECTED" && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-3">
            <div className="flex items-start gap-3">
              <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-red-900 text-sm">Verification Not Approved</h4>
                <p className="text-xs text-red-800 mt-0.5 leading-relaxed">
                  Please upload a clearer photo or PDF of your government ID to re-submit.
                </p>
              </div>
            </div>
            {kycInfo?.kyc_rejected_reason && (
              <div className="bg-white p-3 rounded-md border border-red-200/70 text-xs text-red-700">
                <span className="font-semibold">Reason: </span>
                {kycInfo.kyc_rejected_reason}
              </div>
            )}
            <button
              type="button"
              onClick={() => setForceShowForm(true)}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Upload New Document
            </button>
          </div>
        )}

        {/* Verification Timeline */}
        <div className="bg-gray-50 border border-gray-200/80 rounded-lg p-4">
          <h4 className="font-semibold text-xs text-gray-700 mb-4">Verification Progress</h4>
          
          <div className="relative pl-5 space-y-5 border-l border-gray-200">
            {/* Step 1: Upload */}
            <div className="relative">
              <span className={`absolute -left-[25px] top-1 w-3 h-3 rounded-full border-2 bg-white ${
                (currentStatus as string) !== "NOT_SUBMITTED" ? "border-green-600 bg-green-600" : "border-gray-300"
              }`} />
              <p className={`text-xs font-semibold ${(currentStatus as string) !== "NOT_SUBMITTED" ? "text-gray-900" : "text-gray-500"}`}>
                Document uploaded
              </p>
              <p className="text-[11px] text-gray-500">ID front/back received securely</p>
            </div>

            {/* Step 2: Review */}
            <div className="relative">
              <span className={`absolute -left-[25px] top-1 w-3 h-3 rounded-full border-2 bg-white ${
                (currentStatus === "PENDING" || currentStatus === "UNDER_REVIEW" || currentStatus === "VERIFIED")
                  ? "border-green-600 bg-green-600"
                  : currentStatus === "REJECTED" ? "border-red-500 bg-red-500" : "border-gray-300"
              }`} />
              <p className={`text-xs font-semibold ${
                currentStatus === "REJECTED" ? "text-red-700" : "text-gray-900"
              }`}>
                {currentStatus === "REJECTED" ? "Verification rejected" : "Team review"}
              </p>
              <p className="text-[11px] text-gray-500">Checking ID details against your profile</p>
            </div>

            {/* Step 3: Verified */}
            <div className="relative">
              <span className={`absolute -left-[25px] top-1 w-3 h-3 rounded-full border-2 bg-white ${
                currentStatus === "VERIFIED" ? "border-green-600 bg-green-600" : "border-gray-300"
              }`} />
              <p className={`text-xs font-semibold ${currentStatus === "VERIFIED" ? "text-green-700" : "text-gray-500"}`}>
                ID verified
              </p>
              <p className="text-[11px] text-gray-500">Full platform access & verified badge active</p>
            </div>
          </div>
        </div>

        {/* Uploaded Documents details */}
        {kycInfo?.kyc_front_url && (
          <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
            <h4 className="font-semibold text-xs text-gray-700">Submitted Documents</h4>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="px-3 py-2.5 border border-gray-200 rounded-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileCheck className="w-4 h-4 text-[#026d77]" />
                  <span className="text-xs text-gray-800 font-medium truncate max-w-[140px]">
                    Front side
                  </span>
                </span>
                <a 
                  href={getSecureDocumentUrl(kycInfo.kyc_front_url)} 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-[#026d77] hover:underline flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </a>
              </div>

              {kycInfo.kyc_back_url && (
                <div className="px-3 py-2.5 border border-gray-200 rounded-lg flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-[#026d77]" />
                    <span className="text-xs text-gray-800 font-medium truncate max-w-[140px]">
                      Back side
                    </span>
                  </span>
                  <a 
                    href={getSecureDocumentUrl(kycInfo.kyc_back_url)} 
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[#026d77] hover:underline flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> View
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {inModal && onCancel && (
          <div className="flex justify-end pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {isWizard && (
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-gray-100">
            <button
              onClick={onBack}
              className="px-6 py-2.5 border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 active:scale-[0.98] transition-all"
            >
              Back
            </button>
            <button
              onClick={onNext}
              className="px-6 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 active:scale-[0.98] transition-all shadow-sm"
            >
              Next Step
            </button>
          </div>
        )}
      </div>
    );
  }

  // Otherwise, render the clean Upload Form
  return (
    <div className="space-y-4">
      {!inModal && (
        <div className="border-b border-gray-100 pb-3.5">
          <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#026d77]" />
            Identity Verification
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Upload a government-issued ID document to verify your profile.
          </p>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2 text-xs text-green-700">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Rejection context helper if resubmitting */}
      {currentStatus === "REJECTED" && kycInfo?.kyc_rejected_reason && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          <span className="font-semibold">Previous rejection note: </span>
          <span>{kycInfo.kyc_rejected_reason}</span>
        </div>
      )}

      {/* Document Type Selection */}
      <div className="space-y-1.5">
        <label className="block text-xs font-medium text-gray-700">
          Document type
        </label>
        <select
          value={documentType}
          onChange={(e) => setDocumentType(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#026d77]/20 focus:border-[#026d77] transition-all font-medium text-gray-800 bg-white"
        >
          <option value="Aadhaar Card">Aadhaar Card</option>
          <option value="Passport">Passport</option>
          <option value="Driving License">Driving License</option>
          <option value="Voter ID">Voter ID</option>
          <option value="National ID">National ID</option>
          <option value="Other Government Issued ID">Other Government Issued ID</option>
        </select>
      </div>

      {/* Document Upload Grid */}
      <div className="grid sm:grid-cols-2 gap-4">
        <DocumentDropzone
          label="Front side"
          required
          file={frontFile}
          uploading={uploadingFront}
          progress={uploadProgress.front}
          previewAlt="Front side preview"
          onChange={(e) => handleFileChange(e, "front")}
          onRemove={() => handleRemoveFile("front")}
        />
        <DocumentDropzone
          label="Back side"
          optional
          file={backFile}
          uploading={uploadingBack}
          progress={uploadProgress.back}
          previewAlt="Back side preview"
          onChange={(e) => handleFileChange(e, "back")}
          onRemove={() => handleRemoveFile("back")}
        />
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
        <Lock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        Your ID is encrypted and used strictly for account verification.
      </p>

      {/* Submission Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        {isWizard ? (
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2 border border-gray-200 text-gray-700 text-xs font-medium rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Back
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2.5">
          {inModal && onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            currentStatus === "REJECTED" && !isWizard && (
              <button
                type="button"
                onClick={() => setForceShowForm(false)}
                className="px-4 py-2 border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )
          )}

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !frontFile}
            className={`px-5 py-2.5 bg-[#026d77] text-white text-xs font-semibold rounded-lg hover:bg-[#025860] transition-colors flex items-center justify-center gap-2 cursor-pointer ${
              (!frontFile || submitting) ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {submitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit ID Proof"
            )}
          </button>

          {isWizard && (
            <button
              type="button"
              onClick={onNext}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Skip / Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
