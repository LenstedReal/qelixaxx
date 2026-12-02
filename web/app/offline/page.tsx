"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CloudOff, Database, Download, Info } from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { BrandHeader } from "@/components/ui/BrandHeader";
import {
  exportLocalBackupJson,
  listFavorites,
  listGlossaryEntries,
  listHistory,
} from "@/lib/storage/db";

export default function OfflinePage() {
  const { isOnline } = useAppContext();
  const [counts, setCounts] = useState({ history: 0, favorites: 0, glossary: 0 });

  useEffect(() => {
    Promise.all([listHistory(), listFavorites(), listGlossaryEntries()])
      .then(([h, f, g]) => {
        setCounts({ history: h.length, favorites: f.length, glossary: g.length });
      })
      .catch(() => {});
  }, []);

  const handleExportBackup = async () => {
    const json = await exportLocalBackupJson();
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qelixa-yerel-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <BrandHeader title="Çevrimdışı ve Yerel Veri" backHref="/" />

      <div className="qx-alert qx-alert-info" role="note">
        <Info size={18} style={{ flexShrink: 0, marginTop: "2px", color: "var(--accent-blue)" }} />
        <div>
          <strong>Dürüst Çevrimdışı Bilgilendirmesi:</strong> Qelixa çeviri motoru olarak
          sunucu tarafında çalışan <code>@cf/meta/m2m100-1.2b</code> modelini kullanır. İnternet
          bağlantısı olmadan yeni model çevirisi yapılmaz ve sahte çevrimdışı dil paketi sunulmaz.
        </div>
      </div>

      <section className="qx-card" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 600 }}>Bağlantı Durumu</span>
          <span className={`qx-badge ${isOnline ? "qx-badge-blue" : "qx-badge-red"}`}>
            {isOnline ? "Çevrimiçi" : "Çevrimdışı"}
          </span>
        </div>
        <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--text-silver)" }}>
          İnternet bağlantınız koptuğunda daha önce cihazınıza kaydedilmiş geçmiş kayıtlarını,
          favorileri ve terim sözlüğünüzü görüntülemeye devam edebilirsiniz.
        </p>
      </section>

      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <Database size={18} style={{ color: "var(--text-silver)" }} />
          <strong style={{ fontFamily: "var(--font-display)" }}>Cihazdaki Yerel Kayıtlar</strong>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
          <Link href="/history" className="qx-card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, fontFamily: "var(--font-display)" }}>
              {counts.history}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Geçmiş</div>
          </Link>
          <Link href="/saved" className="qx-card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, fontFamily: "var(--font-display)" }}>
              {counts.favorites}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Favori</div>
          </Link>
          <Link href="/glossary" className="qx-card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: "1.25rem", fontWeight: 700, fontFamily: "var(--font-display)" }}>
              {counts.glossary}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Sözlük</div>
          </Link>
        </div>

        <button type="button" onClick={handleExportBackup} className="qx-btn-secondary">
          <Download size={16} />
          <span>Yerel Veriyi JSON Olarak Dışa Aktar</span>
        </button>
      </section>

      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <CloudOff size={17} style={{ color: "var(--text-muted)" }} />
            <strong style={{ fontSize: "0.9rem" }}>Cihaz İçi Dil Paketleri</strong>
          </div>
          <span className="qx-badge">Yakında</span>
        </div>
        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-muted)" }}>
          Tarayıcı içi çevrimdışı model paketleri bu sürümde desteklenmemektedir.
        </p>
      </section>
    </>
  );
}
