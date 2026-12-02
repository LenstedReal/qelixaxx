"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Search, Star } from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { getLanguageLabelTr } from "@/lib/language/languages";
import {
  listFavorites,
  toggleHistoryFavorite,
  type TranslationHistoryRecord,
} from "@/lib/storage/db";

export default function SavedPage() {
  const router = useRouter();
  const { setPendingRestore } = useAppContext();
  const [items, setItems] = useState<TranslationHistoryRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const rows = await listFavorites(query);
      setItems(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(search);
  }, [load, search]);

  const handleUnfavorite = async (id: string) => {
    await toggleHistoryFavorite(id);
    await load(search);
  };

  const handleOpen = (record: TranslationHistoryRecord) => {
    setPendingRestore({
      sourceText: record.sourceText,
      translatedText: record.translatedText,
      sourceLang: record.sourceLang,
      targetLang: record.targetLang,
    });
    router.push("/");
  };

  return (
    <>
      <BrandHeader title="Kaydedilenler" backHref="/" />

      <div style={{ position: "relative" }}>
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
        <label htmlFor="saved-search" className="qx-sr-only">
          Kaydedilenlerde ara
        </label>
        <input
          id="saved-search"
          type="search"
          className="qx-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Kaydedilen çevirilerde ara…"
          style={{ paddingLeft: "36px" }}
        />
      </div>

      {loading ? (
        <div className="qx-panel" style={{ color: "var(--text-muted)", fontSize: "0.88rem" }}>
          Kaydedilenler yükleniyor…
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
            {search ? "Eşleşen favori yok" : "Henüz kaydedilmiş çeviri yok"}
          </strong>
          <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
            Çeviri sonuçlarında yıldız ikonuna dokunarak sık kullandığınız ifadeleri cihazınızda saklayabilirsiniz.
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
              <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
                {getLanguageLabelTr(item.sourceLang)} → {getLanguageLabelTr(item.targetLang)}
              </span>
              <div style={{ fontSize: "0.9rem", color: "var(--text-silver)", wordBreak: "break-word" }}>
                {item.sourceText}
              </div>
              <div style={{ fontSize: "0.94rem", color: "var(--text-primary)", fontWeight: 500, wordBreak: "break-word" }}>
                {item.translatedText}
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => handleUnfavorite(item.id)}
                  className="qx-icon-btn-ghost"
                  aria-label="Favorilerden çıkar"
                  style={{ color: "var(--accent-red)" }}
                >
                  <Star size={17} fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpen(item)}
                  className="qx-icon-btn-ghost"
                  aria-label="Çeviricide aç"
                >
                  <ArrowUpRight size={17} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
