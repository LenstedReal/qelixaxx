import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppProvider } from "@/components/app-shell/AppProvider";
import { MobileStageShell } from "@/components/app-shell/MobileStageShell";

export const metadata: Metadata = {
  title: "Qelixa Translate Pro — by lenstedreal",
  description:
    "Bağlam ve okunabilirlik odaklı, Cloudflare Workers AI M2M100 1.2B tabanlı mobil öncelikli çeviri uygulaması.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0A0E",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" data-theme="dark">
      <body>
        <AppProvider>
          <MobileStageShell>{children}</MobileStageShell>
        </AppProvider>
      </body>
    </html>
  );
}
