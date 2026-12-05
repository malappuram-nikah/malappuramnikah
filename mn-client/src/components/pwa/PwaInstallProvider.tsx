"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useSyncExternalStore } from "react";
import { Share, PlusSquare, MoreVertical, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallContextValue {
  isInstalled: boolean;
  canPromptNatively: boolean;
  isIos: boolean;
  promptInstall: () => Promise<void>;
}

const PwaInstallContext = createContext<PwaInstallContextValue>({
  isInstalled: false,
  canPromptNatively: false,
  isIos: false,
  promptInstall: async () => {},
});

export function usePwaInstall() {
  return useContext(PwaInstallContext);
}

function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getIosSnapshot() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

const noopSubscribe = () => () => {};

/** Captures browser PWA install events globally and provides direct install + iOS fallback guidance. */
export function PwaInstallProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [wasInstalled, setWasInstalled] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);

  const isStandalone = useSyncExternalStore(subscribeStandalone, getStandaloneSnapshot, () => false);
  const isIos = useSyncExternalStore(noopSubscribe, getIosSnapshot, () => false);
  const isInstalled = isStandalone || wasInstalled;

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("[PWA] Service worker registration skipped:", err?.message || err);
      });
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setWasInstalled(true);
      setShowInstructionsModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
          setWasInstalled(true);
        }
        return;
      } catch (err) {
        console.warn("[PWA] Native prompt failed:", err);
      }
    }
    setShowInstructionsModal(true);
  }, [deferredPrompt]);

  return (
    <PwaInstallContext.Provider
      value={{
        isInstalled,
        canPromptNatively: Boolean(deferredPrompt),
        isIos,
        promptInstall,
      }}
    >
      {children}

      {showInstructionsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInstructionsModal(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="w-full max-w-sm bg-white border border-gray-200 rounded-xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-[#026d77] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="pwa-install-title" className="text-sm font-semibold text-gray-900">
                    Install Malappuram Nikah App
                  </h3>
                  <p className="text-xs text-gray-500">Quick access from your home screen</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructionsModal(false)}
                aria-label="Close"
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3.5">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#026d77] shrink-0" />
                  <span>
                    Tap the <strong>Share</strong> icon in your Safari toolbar.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <PlusSquare className="w-4 h-4 text-[#026d77] shrink-0" />
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3.5">
                <li className="flex items-center gap-2">
                  <MoreVertical className="w-4 h-4 text-[#026d77] shrink-0" />
                  <span>
                    Open your browser menu (top-right corner).
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <PlusSquare className="w-4 h-4 text-[#026d77] shrink-0" />
                  <span>
                    Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowInstructionsModal(false)}
              className="w-full py-2 px-4 bg-[#026d77] hover:bg-[#025860] text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}
