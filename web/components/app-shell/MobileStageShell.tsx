"use client";

import type { ReactNode } from "react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { SideDrawer } from "@/components/navigation/SideDrawer";
import { BottomNav } from "@/components/navigation/BottomNav";

export function MobileStageShell({ children }: { children: ReactNode }) {
  const { drawerOpen, setDrawerOpen } = useAppContext();

  return (
    <div className="qelixa-backdrop">
      <div className="qelixa-stage">
        <main className="qelixa-main">{children}</main>
        <BottomNav />
        <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      </div>
    </div>
  );
}
