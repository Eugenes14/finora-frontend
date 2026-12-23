import type { ReactNode } from "react";
import { FinoraProvider } from "@/components/FinoraProvider";
import { AppShell } from "@/components/AppShell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <FinoraProvider>
      <AppShell>{children}</AppShell>
    </FinoraProvider>
  );
}
