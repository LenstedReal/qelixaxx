"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { getLanguageLabelTr, SUPPORTED_LANGUAGES } from "@/lib/language/languages";
import {
  deleteGlossaryEntry,
  listGlossaryEntries,
  saveGlossaryEntry,
} from "@/lib/storage/db";
import {
  exportGlossaryToCsv,
  parseGlossaryCsv,
  type GlossaryEntry,
} from "@/lib/translation/glossaryEngine";

type CategoryFilter = "all" | GlossaryEntry["category"];

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "Tümü" },
  { id: "word", label: "Kelime" },
  { id: "phrase", label: "İfade" },
  { id: "translation", label: "Çeviri" },
];

export default function GlossaryPage() {
  const [entries, setEntries] = useState<GlossaryEntry[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [pairFilter, setPairFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceTerm, setSourceTerm] = useState("");
  const [targetTerm, setTargetTerm] = useState("");
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("tr");
  const [category, setCategory] = useState<GlossaryEntry["category"]>("word");
  const [note, setNote] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    const rows = await listGlossaryEntries(search);
    setEntries(rows);
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setSourceTerm("");
    setTargetTerm("");
    setNote("");
    setCategory("word");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceTerm.trim() || !targetTerm.trim()) {
      setStatusMessage("Kaynak terim ve hedef karşılık boş bırakılamaz.");
      return;
    }
    await saveGlossaryEntry({
      id: editingId ?? undefined,
      sourceTerm,
      targetTerm,
      sourceLang,
      targetLang,
      category,
      note,
    });
    setStatusMessage(editingId ? "Terim güncellendi." : "Yeni terim sözlüğe eklendi.");
    resetForm();
    await load();
  };

  const handleEdit = (entry: GlossaryEntry) => {
    setEditingId(entry.id);
    setSourceTerm(entry.sourceTerm);
    setTargetTerm(entry.targetTerm);
    setSourceLang(entry.sourceLang);
    setTargetLang(entry.targetLang);
    setCategory(entry.category);
    setNote(entry.note);
  };

  const handleDelete = async (id: string) => {
    await deleteGlossaryEntry(id);
    if (editingId === id) resetForm();
    await load();
  };

  const handleExportCsv = () => {
    const csv = exportGlossaryToCsv(entries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qelixa-sozluk.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseGlossaryCsv(text, sourceLang, targetLang);
    for (const row of parsed) {
      await saveGlossaryEntry(row);
    }
    setStatusMessage(`${parsed.length} terim CSV dosyasından içe aktarıldı.`);
    e.target.value = "";
    await load();
  };

  const visibleEntries = entries.filter((entry) => {
    if (categoryFilter !== "all" && entry.category !== categoryFilter) return false;
    if (pairFilter !== "all" && `${entry.sourceLang}-${entry.targetLang}` !== pairFilter) {
      return false;
    }
    return true;
  });

  const uniquePairs = Array.from(
    new Set(entries.map((e) => `${e.sourceLang}-${e.targetLang}`))
  );

  return (
    <>
      <BrandHeader title="Sözlük" backHref="/" />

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
        <label htmlFor="glossary-search" className="qx-sr-only">
          Sözlükte ara
        </label>
        <input
          id="glossary-search"
          type="search"
          className="qx-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Terim veya not ara…"
          style={{ paddingLeft: "36px" }}
        />
      </div>

      {/* Category Filter Pills (Tümü / Kelime / İfade / Çeviri) */}
      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }} role="tablist" aria-label="Sözlük kategorisi">
        {CATEGORY_TABS.map((tab) => {
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategoryFilter(tab.id)}
              style={{
                minHeight: "34px",
                padding: "0 12px",
                borderRadius: "var(--radius-pill)",
                border: active
                  ? "1px solid var(--accent-red)"
                  : "1px solid var(--border-silver)",
                background: active ? "var(--accent-red-soft)" : "var(--bg-surface)",
                color: active ? "var(--text-primary)" : "var(--text-silver)",
                fontSize: "0.8rem",
                fontWeight: active ? 600 : 500,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {uniquePairs.length > 0 && (
        <div>
          <label htmlFor="glossary-pair-filter" className="qx-sr-only">
            Dil çiftine göre filtrele
          </label>
          <select
            id="glossary-pair-filter"
            className="qx-select"
            value={pairFilter}
            onChange={(e) => setPairFilter(e.target.value)}
          >
            <option value="all">Tüm dil çiftleri</option>
            {uniquePairs.map((pair) => {
              const [s, t] = pair.split("-");
              return (
                <option key={pair} value={pair}>
                  {getLanguageLabelTr(s ?? "")} → {getLanguageLabelTr(t ?? "")}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {/* Add / Edit Term Form */}
      <form onSubmit={handleSubmit} className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.92rem" }}>
          {editingId ? "Terimi Düzenle" : "Yeni Terim Ekle"}
        </strong>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <input
            type="text"
            className="qx-input"
            value={sourceTerm}
            onChange={(e) => setSourceTerm(e.target.value)}
            placeholder="Kaynak terim"
            aria-label="Kaynak terim"
          />
          <input
            type="text"
            className="qx-input"
            value={targetTerm}
            onChange={(e) => setTargetTerm(e.target.value)}
            placeholder="Hedef karşılık"
            aria-label="Hedef karşılık"
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "6px" }}>
          <select
            className="qx-select"
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            aria-label="Terim kaynak dili"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nameTr}
              </option>
            ))}
          </select>
          <select
            className="qx-select"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            aria-label="Terim hedef dili"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nameTr}
              </option>
            ))}
          </select>
          <select
            className="qx-select"
            value={category}
            onChange={(e) => setCategory(e.target.value as GlossaryEntry["category"])}
            aria-label="Terim türü"
          >
            <option value="word">Kelime</option>
            <option value="phrase">İfade</option>
            <option value="translation">Çeviri</option>
          </select>
        </div>

        <input
          type="text"
          className="qx-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Not (isteğe bağlı)"
          aria-label="Terim notu"
        />

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="submit" className="qx-btn-primary" style={{ flex: 1 }}>
            <Plus size={17} />
            <span>{editingId ? "Güncelle" : "Ekle"}</span>
          </button>
          {editingId && (
            <button type="button" className="qx-btn-secondary" onClick={resetForm}>
              İptal
            </button>
          )}
        </div>
      </form>

      {/* CSV Import / Export */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleImportCsv}
          className="qx-sr-only"
          aria-label="CSV dosyası seç"
        />
        <button
          type="button"
          className="qx-btn-secondary"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={16} />
          <span>CSV İçe Aktar</span>
        </button>
        <button
          type="button"
          className="qx-btn-secondary"
          disabled={entries.length === 0}
          onClick={handleExportCsv}
        >
          <Download size={16} />
          <span>CSV Dışa Aktar</span>
        </button>
      </div>

      {statusMessage && (
        <div className="qx-alert qx-alert-info" role="status">
          <span>{statusMessage}</span>
        </div>
      )}

      {visibleEntries.length === 0 ? (
        <div className="qx-panel" style={{ textAlign: "center", padding: "22px 14px", color: "var(--text-muted)", fontSize: "0.86rem" }}>
          Kayıtlı terim bulunmuyor. Eklediğiniz terimler çeviri öncesi yer tutucu bütünlük kontrolüyle uygulanır.
        </div>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
          {visibleEntries.map((entry) => (
            <li key={entry.id} className="qx-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: "0.92rem", wordBreak: "break-word" }}>
                  {entry.sourceTerm} → {entry.targetTerm}
                </div>
                <div className="qx-mono" style={{ color: "var(--text-muted)", marginTop: "2px" }}>
                  {entry.sourceLang.toUpperCase()} → {entry.targetLang.toUpperCase()}
                  {entry.note ? ` • ${entry.note}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: "2px", flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => handleEdit(entry)}
                  className="qx-icon-btn-ghost"
                  aria-label={`${entry.sourceTerm} terimini düzenle`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(entry.id)}
                  className="qx-icon-btn-ghost"
                  aria-label={`${entry.sourceTerm} terimini sil`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
