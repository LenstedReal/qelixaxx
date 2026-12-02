"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Search, Star, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { getLanguageLabelTr } from "@/lib/language/languages";
import {
  clearAllHistory,
  deleteHistoryRecord,
  listHistory,
  toggleHistoryFavorite,
  type TranslationHistoryRecord,
} from "@/lib/storage/db";

export default function HistoryPage() {
  const router = useRouter();
  const { setPendingRestore } = useAppContext();
  const [items, setItems] = useState<TranslationHistoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const load = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const rows = await listHistory(query);
      setItems(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(search);
  }, [load, search]);

  const handleRestore = (record: TranslationHistoryRecord) => {
    setPendingRestore({
      sourceText: record.sourceText,
      translatedText: record.translatedText,
      sourceLang: record.sourceLang,
      targetLang: record.targetLang,
    });
    router.push("/");
  };

  const handleToggleFav = async (id: string) => {
    await toggleHistoryFavorite(id);
    await load(search);
  };

  const handleDelete = async (id: string) => {
    await deleteHistoryRecord(id);
    await load(search);
  };

  const handleClearAll = async () => {
    await clearAllHistory();
    setConfirmClearOpen(false);
    await load("");
  };

  return (
    <>
      <BrandHeader title="Geçmiş" backHref="/" />

      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: "12px",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
            }}
          />
          <label htmlFor="history-search" className="qx-sr-only">
            Geçmişte ara
          </label>
          <input
            id="history-search"
            type="search"
            className="qx-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Geçmişte ara…"
            style={{ paddingLeft: "36px" }}
          />
        </div>
        <button
          type="button"
          className="qx-icon-btn"
          disabled={items.length === 0}
          onClick={() => setConfirmClearOpen(true)}
          aria-label="Tüm geçmişi temizle"
          title="Tüm geçmişi temizle"
        >
          <Trash2 size={18} />
        </button>
      </div>

      {loading ? (
        <div className="qx-panel" style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          Geçmiş yükleniyor…
        </div>
      ) : items.length === 0 ? (
        <div
          className="qx-panel"
          style={{
            textAlign: "center",
            padding: "28px 16px",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          }}
        >
          <strong style={{ fontFamily: "var(--font-display)" }}>
            {search ? "Eşleşen kayıt bulunamadı" : "Henüz çeviri geçmişi yok"}
          </strong>
          <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
            {search
              ? "Farklı bir arama terimi deneyin."
              : "Yaptığınız çeviriler yalnızca bu cihazda (IndexedDB) saklanır."}
          </span>
        </div>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          {items.map((item) => (
            <li key={item.id} className="qx-card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
                  {getLanguageLabelTr(item.sourceLang)} → {getLanguageLabelTr(item.targetLang)}
                </span>
                <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
                  {new Date(item.createdAt).toLocaleDateString("tr-TR", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              <div style={{ fontSize: "0.9rem", color: "var(--text-silver)", wordBreak: "break-word" }}>
                {item.sourceText}
              </div>
              <div style={{ fontSize: "0.94rem", color: "var(--text-primary)", fontWeight: 500, wordBreak: "break-word" }}>
                {item.translatedText}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => handleToggleFav(item.id)}
                  className="qx-icon-btn-ghost"
                  aria-label={item.isFavorite ? "Favorilerden çıkar" : "Favorilere ekle"}
                  style={item.isFavorite ? { color: "var(--accent-red)" } : undefined}
                >
                  <Star size={17} fill={item.isFavorite ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  onClick={() => handleRestore(item)}
                  className="qx-icon-btn-ghost"
                  aria-label="Çeviricide aç"
                  title="Çeviricide aç"
                >
                  <ArrowUpRight size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="qx-icon-btn-ghost"
                  aria-label="Kaydı sil"
                  title="Sil"
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Tüm geçmiş silinsin mi?"
        description="Bu işlem cihazınızdaki tüm yerel çeviri geçmişini kalıcı olarak temizler."
        confirmLabel="Geçmişi Temizle"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </>
  );
}
