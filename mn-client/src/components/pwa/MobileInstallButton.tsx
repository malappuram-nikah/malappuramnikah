"use client";

import { Download } from "lucide-react";
import { usePwaInstall } from "@/components/pwa/PwaInstallProvider";
import { cn } from "@/lib/utils";

interface MobileInstallButtonProps {
  variant?: "compact" | "icon" | "menu";
  className?: string;
  onAction?: () => void;
}

/** Mobile-only button in navigation bars to install the PWA directly. */
export default function MobileInstallButton({
  variant = "compact",
  className,
  onAction,
}: MobileInstallButtonProps) {
  const { isInstalled, promptInstall } = usePwaInstall();

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    onAction?.();
    await promptInstall();
  };

  if (variant === "menu") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "w-full flex items-center justify-center gap-2 px-4 py-2.5 border border-[#026d77]/30 bg-teal-50/70 text-[#026d77] hover:bg-teal-50 font-semibold text-sm rounded-xl transition-colors cursor-pointer",
          className
        )}
      >
        <Download className="w-4 h-4" />
        Install App
      </button>
    );
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label="Install app"
        title="Install App"
        className={cn(
          "md:hidden inline-flex items-center justify-center p-2 rounded-xl bg-[#026d77] hover:bg-[#025860] text-white shadow-xs transition-colors shrink-0 cursor-pointer",
          className
        )}
      >
        <Download className="w-4 h-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Install app"
      title="Install App"
      className={cn(
        "md:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#026d77] hover:bg-[#025860] text-white text-xs font-semibold shadow-xs transition-colors shrink-0 cursor-pointer",
        className
      )}
    >
      <Download className="w-3.5 h-3.5" />
      <span>Install</span>
    </button>
  );
}
