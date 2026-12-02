"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Languages, Settings } from "lucide-react";

const TABS = [
  { href: "/", label: "Ana Sayfa", icon: Home, match: (p: string) => p === "/" },
  {
    href: "/tools",
    label: "Çeviri",
    icon: Languages,
    match: (p: string) =>
      p.startsWith("/tools") ||
      p.startsWith("/history") ||
      p.startsWith("/saved") ||
      p.startsWith("/glossary") ||
      p.startsWith("/offline"),
  },
  {
    href: "/settings",
    label: "Ayarlar",
    icon: Settings,
    match: (p: string) =>
      p.startsWith("/settings") || p.startsWith("/about") || p.startsWith("/privacy"),
  },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Alt navigasyon"
      style={{
        position: "fixed",
        bottom: 0,
        left: "50%",
        transform: "translateX(-50%)",
        width: "100%",
        maxWidth: "var(--stage-max-width)",
        zIndex: 40,
        padding: "8px 12px calc(env(safe-area-inset-bottom, 0px) + 8px)",
        background: "linear-gradient(180deg, transparent 0%, var(--bg-canvas) 24%)",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          alignItems: "center",
          minHeight: "54px",
          borderRadius: "var(--radius-pill)",
          border: "1px solid var(--border-silver)",
          background: "var(--bg-surface-soft)",
          padding: "4px",
        }}
      >
        {TABS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "2px",
                minHeight: "44px",
                borderRadius: "var(--radius-pill)",
                color: active ? "var(--accent-red)" : "var(--text-silver)",
                background: active ? "var(--accent-red-soft)" : "transparent",
                fontSize: "0.72rem",
                fontWeight: active ? 600 : 500,
              }}
            >
              <Icon size={20} strokeWidth={active ? 2.1 : 1.75} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
