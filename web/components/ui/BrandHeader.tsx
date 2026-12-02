"use client";

import Link from "next/link";
import { ArrowLeft, Bookmark, Info, Menu, Settings } from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";

interface BrandHeaderProps {
  title?: string;
  backHref?: string;
  compact?: boolean;
}

export function BrandHeader({ title, backHref, compact = false }: BrandHeaderProps) {
  const { setDrawerOpen } = useAppContext();

  if (title) {
    return (
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          paddingBottom: "6px",
          borderBottom: "1px solid var(--border-silver)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
          {backHref ? (
            <Link href={backHref} className="qx-icon-btn-ghost" aria-label="Geri dön">
              <ArrowLeft size={21} />
            </Link>
          ) : (
            <button
              type="button"
              className="qx-icon-btn-ghost"
              aria-label="Menüyü aç"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={21} />
            </button>
          )}
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: "1.12rem",
              fontWeight: 600,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </h1>
        </div>

        <Link href="/settings" className="qx-icon-btn-ghost" aria-label="Ayarlar">
          <Settings size={19} />
        </Link>
      </header>
    );
  }

  return (
    <header style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
        }}
      >
        <button
          type="button"
          className="qx-icon-btn"
          aria-label="Yan menüyü aç"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={20} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Link href="/about" className="qx-icon-btn" aria-label="Hakkında ve model bilgisi">
            <Info size={18} />
          </Link>
          <Link href="/saved" className="qx-icon-btn" aria-label="Kaydedilenler">
            <Bookmark size={18} />
          </Link>
          <Link href="/settings" className="qx-icon-btn" aria-label="Ayarlar">
            <Settings size={18} />
          </Link>
        </div>
      </div>

      {!compact && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "4px",
            padding: "2px 0 6px",
          }}
        >
          <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/qelixa-logo.webp"
              alt="Qelixa Translate Pro"
              width={96}
              height={96}
              style={{ objectFit: "contain", borderRadius: "18px" }}
            />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: "var(--text-silver)",
              fontSize: "0.78rem",
            }}
          >
            <span style={{ fontStyle: "italic" }}>by lenstedreal</span>
            <span className="qx-badge qx-badge-red" title="Marka tasarım yılı rozeti">
              2027
            </span>
          </div>
        </div>
      )}
    </header>
  );
}
