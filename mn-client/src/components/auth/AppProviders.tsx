"use client";

import "@/lib/safari-compat";
import { Suspense } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { PwaInstallProvider } from "@/components/pwa/PwaInstallProvider";

export default function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <PwaInstallProvider>
        <Suspense fallback={null}>{children}</Suspense>
      </PwaInstallProvider>
    </AuthProvider>
  );
}
