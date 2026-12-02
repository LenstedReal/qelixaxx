"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Link2,
  Mic,
  Pause,
  Play,
  Square,
  Type,
  Upload,
} from "lucide-react";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { requestTranslation } from "@/lib/api/translateClient";
import { SUPPORTED_LANGUAGES } from "@/lib/language/languages";
import {
  buildExportContent,
  isAllowedDocumentFile,
  MAX_DOCUMENT_FILE_BYTES,
  parseDocumentLines,
  type DocumentLineItem,
} from "@/lib/translation/documentParser";

type ActiveTool = "hub" | "document" | "batch";

export default function ToolsPage() {
  const [activeTool, setActiveTool] = useState<ActiveTool>("hub");
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("tr");

  // Document translation state
  const [fileName, setFileName] = useState<string>("");
  const [lines, setLines] = useState<DocumentLineItem[]>([]);
  const [docRunning, setDocRunning] = useState(false);
  const [docPaused, setDocPaused] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Batch translation state
  const [batchInput, setBatchInput] = useState("");
  const [batchResults, setBatchResults] = useState<
    Array<{ source: string; translated: string; error?: string }>
  >([]);
  const [batchRunning, setBatchRunning] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocError(null);

    if (!isAllowedDocumentFile(file.name)) {
      setDocError("İlk sürümde yalnızca .txt, .md, .srt ve .vtt dosyaları desteklenir.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_DOCUMENT_FILE_BYTES) {
      setDocError("Dosya boyutu 2 MB sınırını aşıyor.");
      e.target.value = "";
      return;
    }

    const content = await file.text();
    const parsed = parseDocumentLines(content);
    setFileName(file.name);
    setLines(parsed);
    e.target.value = "";
  };

  const handleStartDocumentTranslation = async () => {
    if (lines.length === 0) return;
    setDocRunning(true);
    setDocPaused(false);
    pausedRef.current = false;
    cancelledRef.current = false;
    setDocError(null);

    const working = [...lines];

    for (let i = 0; i < working.length; i++) {
      if (cancelledRef.current) break;

      while (pausedRef.current && !cancelledRef.current) {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (cancelledRef.current) break;

      const item = working[i];
      if (!item || !item.isTranslatable || item.status === "completed") {
        continue;
      }

      working[i] = { ...item, status: "translating", errorMessage: undefined };
      setLines([...working]);

      const controller = new AbortController();
      abortRef.current = controller;

      const res = await requestTranslation({
        text: item.sourceText,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
        signal: controller.signal,
      });

      if (cancelledRef.current) {
        working[i] = { ...item, status: "idle" };
        setLines([...working]);
        break;
      }

      if (res.ok) {
        working[i] = {
          ...item,
          translatedText: res.data.translatedText,
          status: "completed",
        };
      } else {
        working[i] = {
          ...item,
          status: "error",
          errorMessage: res.error.message,
        };
        setDocError(res.error.message);
        if (res.error.code === "RATE_LIMITED" || res.error.code === "QUOTA_EXCEEDED" || res.error.code === "CONFIG_MISSING") {
          setLines([...working]);
          break;
        }
      }
      setLines([...working]);
    }

    abortRef.current = null;
    setDocRunning(false);
    setDocPaused(false);
  };

  const handleTogglePause = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setDocPaused(next);
  };

  const handleCancelDocument = () => {
    cancelledRef.current = true;
    pausedRef.current = false;
    abortRef.current?.abort();
    setDocRunning(false);
    setDocPaused(false);
  };

  const handleExportDocument = (bilingual: boolean) => {
    const text = buildExportContent(lines, bilingual);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const base = fileName ? fileName.replace(/\.[^.]+$/, "") : "belge";
    const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".")) : ".txt";
    a.download = `${base}_${targetLang}${bilingual ? "_ciftdilli" : ""}${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunBatch = async () => {
    const rawItems = batchInput
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (rawItems.length === 0) return;

    setBatchRunning(true);
    const results: Array<{ source: string; translated: string; error?: string }> = [];

    for (const entry of rawItems) {
      const res = await requestTranslation({
        text: entry,
        sourceLanguage: sourceLang,
        targetLanguage: targetLang,
      });
      if (res.ok) {
        results.push({ source: entry, translated: res.data.translatedText });
      } else {
        results.push({ source: entry, translated: "", error: res.error.message });
      }
      setBatchResults([...results]);
    }

    setBatchRunning(false);
  };

  const translatableCount = lines.filter((l) => l.isTranslatable).length;
  const completedCount = lines.filter((l) => l.status === "completed").length;

  return (
    <>
      <BrandHeader title="Araçlar" backHref="/" />

      {/* 6-Card Grid matching 04_Ek_Ekranlar_UI_Kiti_Kolaji.png */}
      <section aria-label="Çeviri araçları" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        <Link href="/" className="qx-card" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 10px", textAlign: "center" }}>
          <Type size={24} style={{ color: "var(--accent-blue)" }} />
          <strong style={{ fontSize: "0.88rem" }}>Metin Çevirisi</strong>
          <span className="qx-badge qx-badge-blue">Aktif</span>
        </Link>

        <Link href="/" className="qx-card" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 10px", textAlign: "center" }}>
          <Mic size={24} style={{ color: "var(--accent-blue)" }} />
          <strong style={{ fontSize: "0.88rem" }}>Sesli Çeviri</strong>
          <span className="qx-badge">Tarayıcı Destekli</span>
        </Link>

        <button
          type="button"
          onClick={() => setActiveTool("document")}
          className="qx-card"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "8px",
            padding: "16px 10px",
            textAlign: "center",
            borderColor: activeTool === "document" ? "var(--accent-red)" : undefined,
          }}
        >
          <FileText size={24} style={{ color: "var(--text-primary)" }} />
          <strong style={{ fontSize: "0.88rem" }}>Belge Çevirisi</strong>
          <span className="qx-badge qx-badge-blue">TXT/MD/SRT/VTT</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTool("batch")}
          className="qx-card"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "8px",
            padding: "16px 10px",
            textAlign: "center",
            borderColor: activeTool === "batch" ? "var(--accent-red)" : undefined,
          }}
        >
          <Layers size={24} style={{ color: "var(--text-primary)" }} />
          <strong style={{ fontSize: "0.88rem" }}>Toplu Çeviri</strong>
          <span className="qx-badge qx-badge-blue">Aktif</span>
        </button>

        <button
          type="button"
          disabled
          id="ocr"
          className="qx-card"
          title="Görsel OCR (Tesseract.js dinamik worker) Faz 2'de etkinleştirilecektir."
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 10px", textAlign: "center" }}
        >
          <ImageIcon size={24} style={{ color: "var(--text-muted)" }} />
          <strong style={{ fontSize: "0.88rem" }}>Görsel Çeviri (OCR)</strong>
          <span className="qx-badge">Yakında • Faz 2</span>
        </button>

        <button
          type="button"
          disabled
          className="qx-card"
          title="URL çevirisi SSRF güvenlik katmanı doğrulandıktan sonra Faz 2'de açılacaktır."
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 10px", textAlign: "center" }}
        >
          <Link2 size={24} style={{ color: "var(--text-muted)" }} />
          <strong style={{ fontSize: "0.88rem" }}>URL Çevirisi</strong>
          <span className="qx-badge">Yakında • SSRF</span>
        </button>
      </section>

      {/* Shared language selector for Document / Batch */}
      {activeTool !== "hub" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
          <select
            className="qx-select"
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            aria-label="Araç kaynak dili"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                Kaynak: {l.nameTr}
              </option>
            ))}
          </select>
          <select
            className="qx-select"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            aria-label="Araç hedef dili"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                Hedef: {l.nameTr}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Document Translation Workspace */}
      {activeTool === "document" && (
        <section id="document" className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <strong style={{ fontFamily: "var(--font-display)" }}>
            Belge Çevirisi (.txt, .md, .srt, .vtt)
          </strong>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
            SRT/VTT zaman damgaları, Markdown başlık önekleri ve kod blokları korunur. Yarıda
            kesilirse tamamlanan satırlar kaybolmaz.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.srt,.vtt,text/plain"
            onChange={handleFileSelect}
            className="qx-sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="qx-btn-secondary"
            disabled={docRunning}
          >
            <Upload size={16} />
            <span>{fileName ? `Dosya: ${fileName}` : "Belge Seç (.txt, .md, .srt, .vtt)"}</span>
          </button>

          {docError && (
            <div className="qx-alert qx-alert-error" role="alert">
              <span>{docError}</span>
            </div>
          )}

          {lines.length > 0 && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="qx-mono" style={{ color: "var(--text-silver)" }}>
                  İlerleme: {completedCount} / {translatableCount} satır
                </span>
                <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
                  Toplam {lines.length} satır
                </span>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {!docRunning ? (
                  <button
                    type="button"
                    onClick={handleStartDocumentTranslation}
                    className="qx-btn-primary"
                    style={{ flex: 1 }}
                  >
                    <Play size={16} />
                    <span>Satır Satır Çevir</span>
                  </button>
                ) : (
                  <>
                    <button type="button" onClick={handleTogglePause} className="qx-btn-secondary" style={{ flex: 1 }}>
                      {docPaused ? <Play size={16} /> : <Pause size={16} />}
                      <span>{docPaused ? "Devam Et" : "Duraklat"}</span>
                    </button>
                    <button type="button" onClick={handleCancelDocument} className="qx-btn-secondary">
                      <Square size={15} />
                      <span>Durdur</span>
                    </button>
                  </>
                )}
              </div>

              {completedCount > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button type="button" onClick={() => handleExportDocument(false)} className="qx-btn-secondary">
                    <Download size={15} />
                    <span>Hedef Dil İndir</span>
                  </button>
                  <button type="button" onClick={() => handleExportDocument(true)} className="qx-btn-secondary">
                    <Download size={15} />
                    <span>Çift Dilli İndir</span>
                  </button>
                </div>
              )}

              <div style={{ maxHeight: "260px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px" }}>
                {lines.slice(0, 60).map((line) => (
                  <div key={line.lineNumber} className="qx-card" style={{ padding: "8px 10px", fontSize: "0.82rem" }}>
                    <div className="qx-mono" style={{ color: "var(--text-muted)" }}>
                      #{line.lineNumber} {line.metadataLabel ? `• ${line.metadataLabel}` : ""} • {line.status}
                    </div>
                    <div style={{ color: "var(--text-silver)" }}>{line.sourceText || "(boş)"}</div>
                    {line.translatedText && line.isTranslatable && (
                      <div style={{ color: "var(--text-primary)", marginTop: "3px", fontWeight: 500 }}>
                        {line.translatedText}
                      </div>
                    )}
                    {line.errorMessage && (
                      <div style={{ color: "var(--accent-red)", marginTop: "3px" }}>{line.errorMessage}</div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Batch Translation Workspace */}
      {activeTool === "batch" && (
        <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <strong style={{ fontFamily: "var(--font-display)" }}>Toplu Satır Çevirisi</strong>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)" }}>
            Her satıra bir ifade yazın. İstekler kontrollü sıra ile <code>/api/translate</code> üzerinden gönderilir.
          </p>
          <textarea
            className="qx-textarea"
            value={batchInput}
            onChange={(e) => setBatchInput(e.target.value)}
            placeholder={"Hello world\nGood morning\nThank you"}
            rows={4}
            aria-label="Toplu çevrilecek satırlar"
          />
          <button
            type="button"
            onClick={handleRunBatch}
            disabled={batchRunning || !batchInput.trim()}
            className="qx-btn-primary"
          >
            {batchRunning ? "Sırayla çevriliyor…" : "Toplu Çeviriyi Başlat"}
          </button>

          {batchResults.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {batchResults.map((row, idx) => (
                <div key={idx} className="qx-card" style={{ fontSize: "0.85rem" }}>
                  <div style={{ color: "var(--text-silver)" }}>{row.source}</div>
                  {row.error ? (
                    <div style={{ color: "var(--accent-red)", marginTop: "2px" }}>{row.error}</div>
                  ) : (
                    <div style={{ color: "var(--text-primary)", fontWeight: 500, marginTop: "2px" }}>
                      {row.translated}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}
