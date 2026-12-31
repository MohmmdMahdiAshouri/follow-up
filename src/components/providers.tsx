"use client";

import { useEffect } from "react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore } from "@/stores/app-store";

function StoreBootstrap({ children }: { children: React.ReactNode }) {
  const hydrateSession = useAppStore((s) => s.hydrateSession);
  const locale = useAppStore((s) => s.locale);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  return (
    <TooltipProvider delayDuration={200}>
      {children}
      <Toaster
        position={locale === "fa" ? "bottom-left" : "bottom-right"}
        dir={locale === "fa" ? "rtl" : "ltr"}
        richColors
        closeButton
        toastOptions={{
          className: "font-sans",
        }}
      />
    </TooltipProvider>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      storageKey="cf-theme"
    >
      <StoreBootstrap>{children}</StoreBootstrap>
    </ThemeProvider>
  );
}
