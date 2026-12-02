"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bell,
  ChevronRight,
  CloudOff,
  Cpu,
  Database,
  Download,
  Globe,
  Info,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Sun,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { M2M100_MODEL_ID, SUPPORTED_LANGUAGES } from "@/lib/language/languages";
import {
  clearAllHistory,
  exportLocalBackupJson,
  type FontScalePreference,
  type ThemePreference,
} from "@/lib/storage/db";

const FONT_SCALES: readonly FontScalePreference[] = [90, 100, 115];

export default function SettingsPage() {
  const { preferences, setPreferencePatch } = useAppContext();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleTheme = async (theme: ThemePreference) => {
    await setPreferencePatch({ theme });
  };

  const handleFontStep = async (delta: -1 | 1) => {
    const idx = FONT_SCALES.indexOf(preferences.fontScale);
    const nextIdx = Math.max(0, Math.min(FONT_SCALES.length - 1, idx + delta));
    const nextScale = FONT_SCALES[nextIdx] ?? 100;
    await setPreferencePatch({ fontScale: nextScale });
  };

  const handleNotificationToggle = async () => {
    const next = !preferences.notificationsEnabled;
    if (next) {
      if (typeof window === "undefined" || !("Notification" in window)) {
        setNotice("Tarayıcınız Web Notification API'sini desteklemiyor.");
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setNotice("Bildirim izni verilmedi.");
        await setPreferencePatch({ notificationsEnabled: false });
        return;
      }
    }
    await setPreferencePatch({ notificationsEnabled: next });
    setNotice(next ? "Bildirimler etkinleştirildi." : "Bildirimler kapatıldı.");
  };

  const handleExport = async () => {
    const json = await exportLocalBackupJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qelixa-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Yerel veriler JSON olarak dışa aktarıldı.");
  };

  const handleClearHistory = async () => {
    await clearAllHistory();
    setConfirmClearOpen(false);
    setNotice("Tüm çeviri geçmişi cihazdan temizlendi.");
  };

  return (
    <>
      <BrandHeader title="Ayarlar" backHref="/" />

      {notice && (
        <div className="qx-alert qx-alert-info" role="status">
          <span>{notice}</span>
        </div>
      )}

      {/* Görünüm */}
      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Palette size={18} style={{ color: "var(--accent-red)" }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>Görünüm</strong>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "0.88rem" }}>Tema</span>
          <div style={{ display: "flex", gap: "4px" }} role="group" aria-label="Tema seçimi">
            {(
              [
                { id: "dark", label: "Koyu tema", icon: Moon },
                { id: "light", label: "Açık tema", icon: Sun },
                { id: "system", label: "Sistem teması", icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = preferences.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTheme(id)}
                  aria-label={label}
                  aria-pressed={active}
                  className="qx-icon-btn"
                  style={{
                    minWidth: "42px",
                    minHeight: "38px",
                    background: active ? "var(--accent-blue)" : undefined,
                    borderColor: active ? "var(--accent-blue)" : undefined,
                    color: active ? "#ffffff" : undefined,
                  }}
                >
                  <Icon size={17} />
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "0.88rem" }}>Yazı Boyutu</span>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              onClick={() => handleFontStep(-1)}
              disabled={preferences.fontScale <= 90}
              className="qx-btn-secondary"
              style={{ minHeight: "36px", padding: "0 10px" }}
              aria-label="Yazı boyutunu küçült"
            >
              A−
            </button>
            <span className="qx-mono">%{preferences.fontScale}</span>
            <button
              type="button"
              onClick={() => handleFontStep(1)}
              disabled={preferences.fontScale >= 115}
              className="qx-btn-secondary"
              style={{ minHeight: "36px", padding: "0 10px" }}
              aria-label="Yazı boyutunu büyüt"
            >
              A+
            </button>
          </div>
        </div>
      </section>

      {/* Çeviri Ayarları */}
      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Globe size={18} style={{ color: "var(--accent-red)" }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>Çeviri Ayarları</strong>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Varsayılan Kaynak
            <select
              className="qx-select"
              value={preferences.defaultSourceLanguage}
              onChange={(e) => setPreferencePatch({ defaultSourceLanguage: e.target.value })}
            >
              <option value="auto">Otomatik (Yerel)</option>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nameTr}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Varsayılan Hedef
            <select
              className="qx-select"
              value={preferences.defaultTargetLanguage}
              onChange={(e) => setPreferencePatch({ defaultTargetLanguage: e.target.value })}
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nameTr}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="qx-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Cpu size={17} style={{ color: "var(--text-silver)" }} />
            <div>
              <div style={{ fontSize: "0.86rem", fontWeight: 500 }}>Çeviri Motoru</div>
              <div className="qx-mono" style={{ color: "var(--text-muted)" }}>
                {M2M100_MODEL_ID}
              </div>
            </div>
          </div>
          <span className="qx-badge qx-badge-blue">Tek Model</span>
        </div>

        <Link
          href="/offline"
          className="qx-card"
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CloudOff size={17} style={{ color: "var(--text-silver)" }} />
            <span style={{ fontSize: "0.88rem" }}>Çevrimdışı ve Yerel Veri</span>
          </div>
          <ChevronRight size={17} style={{ color: "var(--text-muted)" }} />
        </Link>
      </section>

      {/* Uygulama Tercihleri */}
      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Bell size={18} style={{ color: "var(--accent-red)" }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>Uygulama</strong>
        </div>

        {[
          {
            label: "Çeviri Geçmişini Kaydet",
            checked: preferences.saveHistory,
            onToggle: () => setPreferencePatch({ saveHistory: !preferences.saveHistory }),
          },
          {
            label: "Otomatik Kopyalama",
            checked: preferences.autoCopy,
            onToggle: () => setPreferencePatch({ autoCopy: !preferences.autoCopy }),
          },
          {
            label: "Sözlük Yer Tutucu Koruması",
            checked: preferences.useGlossaryPlaceholders,
            onToggle: () =>
              setPreferencePatch({
                useGlossaryPlaceholders: !preferences.useGlossaryPlaceholders,
              }),
          },
          {
            label: "Bildirimler (Web Notification)",
            checked: preferences.notificationsEnabled,
            onToggle: handleNotificationToggle,
          },
        ].map((item) => (
          <label
            key={item.label}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              minHeight: "40px",
              cursor: "pointer",
            }}
          >
            <span style={{ fontSize: "0.88rem" }}>{item.label}</span>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={item.onToggle}
              style={{ width: "20px", height: "20px", accentColor: "var(--accent-blue)" }}
            />
          </label>
        ))}
      </section>

      {/* Veri, Gizlilik & Hakkında */}
      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Database size={18} style={{ color: "var(--accent-red)" }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.95rem" }}>
            Veri, Gizlilik ve Güvenlik
          </strong>
        </div>

        <button type="button" onClick={handleExport} className="qx-btn-secondary" style={{ justifyContent: "space-between" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <Download size={16} />
            Yerel Veriyi Dışa Aktar (JSON)
          </span>
          <ChevronRight size={16} />
        </button>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="qx-btn-secondary"
          style={{ justifyContent: "space-between", borderColor: "rgba(215, 38, 56, 0.45)" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "var(--accent-red)" }}>
            <Trash2 size={16} />
            Çeviri Geçmişini Temizle
          </span>
          <ChevronRight size={16} />
        </button>

        <Link href="/privacy" className="qx-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.88rem" }}>
            <ShieldCheck size={16} />
            Gizlilik Politikası
          </span>
          <ChevronRight size={16} style={{ color: "var(--text-muted)" }} />
        </Link>

        <Link href="/about" className="qx-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.88rem" }}>
            <Info size={16} />
            Qelixa Translate Pro
          </span>
          <span className="qx-mono" style={{ color: "var(--accent-red)" }}>
            v1.0.0 (2027)
          </span>
        </Link>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Çeviri geçmişi temizlensin mi?"
        description="Cihazınızdaki tüm çeviri geçmişi ve favori kayıtları kalıcı olarak silinecektir."
        confirmLabel="Tümünü Sil"
        onConfirm={handleClearHistory}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </>
  );
}
