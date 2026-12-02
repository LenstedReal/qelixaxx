"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CloudOff,
  History,
  Home,
  Info,
  LayoutGrid,
  Settings,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";

interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
}

const PRIMARY_ITEMS = [
  { href: "/", label: "Ana Sayfa", icon: Home },
  { href: "/history", label: "Geçmiş", icon: History },
  { href: "/saved", label: "Kaydedilenler", icon: Star },
  { href: "/offline", label: "Çevrimdışı", icon: CloudOff },
  { href: "/glossary", label: "Sözlük", icon: BookOpen },
  { href: "/tools", label: "Araçlar", icon: LayoutGrid },
] as const;

const SECONDARY_ITEMS = [
  { href: "/settings", label: "Ayarlar", icon: Settings },
  { href: "/about", label: "Hakkında", icon: Info },
  { href: "/privacy", label: "Gizlilik", icon: ShieldCheck },
] as const;

export function SideDrawer({ open, onClose }: SideDrawerProps) {
  const pathname = usePathname();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(5, 5, 7, 0.72)",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "var(--stage-max-width)",
          height: "100%",
          display: "flex",
        }}
      >
        <aside
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Qelixa yan menü"
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "84%",
            maxWidth: "330px",
            height: "100%",
            background: "var(--bg-canvas)",
            borderRight: "1px solid var(--border-silver)",
            display: "flex",
            flexDirection: "column",
            padding: "calc(env(safe-area-inset-top, 0px) + 14px) 16px calc(env(safe-area-inset-bottom, 0px) + 18px)",
            overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="qx-icon-btn-ghost"
              aria-label="Menüyü kapat"
            >
              <X size={22} />
            </button>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "4px 0 18px",
              borderBottom: "1px solid var(--border-silver)",
              marginBottom: "14px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/qelixa-logo.webp"
              alt="Qelixa Translate Pro"
              width={84}
              height={84}
              style={{ objectFit: "contain", borderRadius: "16px" }}
            />
          </div>

          <nav aria-label="Ana menü" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {PRIMARY_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    minHeight: "46px",
                    padding: "0 14px",
                    borderRadius: "var(--radius-sm)",
                    border: active
                      ? "1px solid rgba(215, 38, 56, 0.55)"
                      : "1px solid transparent",
                    background: active
                      ? "linear-gradient(90deg, rgba(215, 38, 56, 0.34), rgba(215, 38, 56, 0.06))"
                      : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-silver)",
                    fontWeight: active ? 600 : 500,
                    fontSize: "0.95rem",
                  }}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div
            style={{
              borderTop: "1px solid var(--border-silver)",
              margin: "14px 0",
            }}
          />

          <nav aria-label="Diğer sayfalar" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            {SECONDARY_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    minHeight: "44px",
                    padding: "0 14px",
                    borderRadius: "var(--radius-sm)",
                    border: active
                      ? "1px solid rgba(215, 38, 56, 0.55)"
                      : "1px solid transparent",
                    background: active ? "var(--accent-red-soft)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-silver)",
                    fontWeight: active ? 600 : 500,
                    fontSize: "0.92rem",
                  }}
                >
                  <Icon size={20} strokeWidth={1.8} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div
            style={{
              marginTop: "auto",
              paddingTop: "20px",
              textAlign: "center",
              fontStyle: "italic",
              color: "var(--text-silver)",
              fontSize: "0.88rem",
              letterSpacing: "0.02em",
            }}
          >
            by lenstedreal
          </div>
        </aside>
      </div>
    </div>
  );
}
