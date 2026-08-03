"use client";

import * as React from "react";
import { SensoryUIProvider } from "@/components/ui/sensory-ui/config/provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SensoryUIProvider config={{ theme: "aero", volume: 0.4 }}>
      {children}
    </SensoryUIProvider>
  );
}
