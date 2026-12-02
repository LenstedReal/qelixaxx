"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  ClipboardPaste,
  CloudOff,
  Copy,
  FileText,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  RefreshCw,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/app-shell/AppProvider";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { SplashWorld } from "@/components/splash/SplashWorld";
import { requestTranslation } from "@/lib/api/translateClient";
import { detectLocalLanguage } from "@/lib/language/detectLanguage";
import {
  getLanguageByCode,
  getLanguageLabelTr,
  M2M100_MODEL_ID,
  SUPPORTED_LANGUAGES,
} from "@/lib/language/languages";
import {
  addHistoryRecord,
  listGlossaryEntries,
  toggleHistoryFavorite,
} from "@/lib/storage/db";
import {
  applyGlossaryPlaceholders,
  restoreGlossaryPlaceholders,
} from "@/lib/translation/glossaryEngine";
import { DEFAULT_MAX_TRANSLATION_CHARS } from "@/lib/validation/translateSchema";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const SPLASH_SESSION_KEY = "qelixa_splash_seen_v1";

export function TranslatorWorkbench() {
  const {
    preferences,
    preferencesLoaded,
    isOnline,
    pendingRestore,
    setPendingRestore,
  } = useAppContext();

  const [showSplash, setShowSplash] = useState(false);
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("tr");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [detectedInfo, setDetectedInfo] = useState<string | null>(null);
  const [glossaryWarning, setGlossaryWarning] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    retryable: boolean;
  } | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [currentRecordId, setCurrentRecordId] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [copiedState, setCopiedState] = useState<"source" | "target" | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Feature-detected browser voice input
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!sessionStorage.getItem(SPLASH_SESSION_KEY)) {
      setShowSplash(true);
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    setSourceLang(preferences.defaultSourceLanguage);
    setTargetLang(preferences.defaultTargetLanguage);
  }, [preferencesLoaded, preferences.defaultSourceLanguage, preferences.defaultTargetLanguage]);

  useEffect(() => {
    if (!pendingRestore) return;
    setSourceLang(pendingRestore.sourceLang);
    setTargetLang(pendingRestore.targetLang);
    setSourceText(pendingRestore.sourceText);
    setTranslatedText(pendingRestore.translatedText);
    setErrorBanner(null);
    setGlossaryWarning(null);
    setPendingRestore(null);
  }, [pendingRestore, setPendingRestore]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSplashDone = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    }
    setShowSplash(false);
  }, []);

  const handleSwap = () => {
    if (sourceLang === "auto") {
      setErrorBanner({
        message: "Otomatik algılama seçiliyken diller takas edilemez; önce kaynak dili seçin.",
        retryable: false,
      });
      return;
    }
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
    if (translatedText.trim().length > 0) {
      setSourceText(translatedText);
      setTranslatedText(sourceText);
    }
    setErrorBanner(null);
  };

  const handleCancelTranslation = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsTranslating(false);
  };

  const handleTranslate = async () => {
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setErrorBanner({ message: "Çevirmek için bir metin girin.", retryable: false });
      return;
    }
    if (trimmed.length > DEFAULT_MAX_TRANSLATION_CHARS) {
      setErrorBanner({
        message: `Metin ${DEFAULT_MAX_TRANSLATION_CHARS} karakter sınırını aşıyor. Uzun metinler için Araçlar > Belge Çevirisi bölümünü kullanın.`,
        retryable: false,
      });
      return;
    }
    if (!isOnline) {
      setErrorBanner({
        message:
          "İnternet bağlantısı yok. @cf/meta/m2m100-1.2b modeli sunucu tarafında çalıştığı için çevrimdışı çeviri yapılamaz.",
        retryable: true,
      });
      return;
    }

    let resolvedSource = sourceLang;
    setDetectedInfo(null);

    if (sourceLang === "auto") {
      const detection = detectLocalLanguage(trimmed);
      if (!detection.language) {
        setErrorBanner({
          message: detection.reason,
          retryable: false,
        });
        return;
      }
      resolvedSource = detection.language;
      setDetectedInfo(
        `Yerel algılama: ${getLanguageLabelTr(detection.language)} (${
          detection.confidence === "high" ? "yüksek güven" : "orta güven — gerekirse elle seçin"
        })`
      );
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsTranslating(true);
    setErrorBanner(null);
    setGlossaryWarning(null);
    setCurrentRecordId(null);
    setIsFavorite(false);

    try {
      let textToSend = trimmed;
      let placeholderTokens: ReturnType<typeof applyGlossaryPlaceholders>["tokens"] = [];

      if (preferences.useGlossaryPlaceholders) {
        const glossary = await listGlossaryEntries();
        const sub = applyGlossaryPlaceholders(trimmed, glossary, resolvedSource, targetLang);
        textToSend = sub.maskedText;
        placeholderTokens = sub.tokens;
      }

      const response = await requestTranslation({
        text: textToSend,
        sourceLanguage: resolvedSource,
        targetLanguage: targetLang,
        signal: controller.signal,
      });

      if (controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        setErrorBanner({
          message: response.error.message,
          retryable: Boolean(response.error.retryable),
        });
        return;
      }

      const restored = restoreGlossaryPlaceholders(
        response.data.translatedText,
        placeholderTokens
      );

      if (!restored.integrityOk) {
        setGlossaryWarning(
          `Model bazı sözlük yer tutucularını koruyamadı (${restored.missingTokens.join(
            ", "
          )}). Sonuç kontrol edilmeden geçmişe kaydedilmedi.`
        );
        setTranslatedText(restored.restoredText);
        return;
      }

      const finalOutput = restored.restoredText;
      setTranslatedText(finalOutput);

      if (preferences.autoCopy && typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard.writeText(finalOutput).catch(() => {});
      }

      if (preferences.saveHistory) {
        const saved = await addHistoryRecord({
          sourceText: trimmed,
          translatedText: finalOutput,
          sourceLang: resolvedSource,
          targetLang,
          isFavorite: false,
          model: M2M100_MODEL_ID,
        });
        setCurrentRecordId(saved.id);
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsTranslating(false);
    }
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setSourceText(clip);
        setErrorBanner(null);
      }
    } catch {
      setErrorBanner({
        message: "Pano erişimine izin verilmedi. Metni doğrudan kutuya yapıştırabilirsiniz.",
        retryable: false,
      });
    }
  };

  const handleCopy = async (kind: "source" | "target") => {
    const content = kind === "source" ? sourceText : translatedText;
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedState(kind);
      window.setTimeout(() => setCopiedState(null), 1600);
    } catch {
      setErrorBanner({ message: "Metin panoya kopyalanamadı.", retryable: false });
    }
  };

  const handleSpeakOutput = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setErrorBanner({
        message: "Tarayıcınız sesli okuma (SpeechSynthesis) API'sini desteklemiyor.",
        retryable: false,
      });
      return;
    }
    if (!translatedText.trim()) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(translatedText);
    const langMeta = getLanguageByCode(targetLang);
    utterance.lang = langMeta?.localeTag ?? targetLang;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const recognition = new Ctor();
      const langMeta = getLanguageByCode(sourceLang === "auto" ? "tr" : sourceLang);
      recognition.lang = langMeta?.localeTag ?? "tr-TR";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript ?? "";
        if (transcript) {
          setSourceText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setErrorBanner({
            message: "Mikrofon izni reddedildi. Tarayıcı izinlerinden mikrofonu etkinleştirin.",
            retryable: false,
          });
        } else {
          setErrorBanner({
            message: `Sesli giriş tamamlanamadı (${event.error}).`,
            retryable: false,
          });
        }
      };
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      setIsListening(true);
      setErrorBanner(null);
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorBanner({
        message: "Sesli giriş başlatılamadı.",
        retryable: false,
      });
    }
  };

  const handleToggleFavorite = async () => {
    if (!translatedText.trim()) return;
    if (currentRecordId) {
      const updated = await toggleHistoryFavorite(currentRecordId);
      if (updated) setIsFavorite(updated.isFavorite);
      return;
    }
    const created = await addHistoryRecord({
      sourceText: sourceText.trim(),
      translatedText: translatedText.trim(),
      sourceLang: sourceLang === "auto" ? "en" : sourceLang,
      targetLang,
      isFavorite: true,
      model: M2M100_MODEL_ID,
    });
    setCurrentRecordId(created.id);
    setIsFavorite(true);
  };

  const charCount = sourceText.length;
  const overLimit = charCount > DEFAULT_MAX_TRANSLATION_CHARS;

  return (
    <>
      {showSplash && <SplashWorld onComplete={handleSplashDone} />}

      <BrandHeader />

      {!isOnline && (
        <div className="qx-alert qx-alert-warning" role="status">
          <CloudOff size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>
            Çevrimdışısınız. M2M100 çevirisi için internet bağlantısı gerekir; geçmiş ve
            sözlüğünüze erişmeye devam edebilirsiniz.
          </span>
        </div>
      )}

      {/* Language Selector Row */}
      <section aria-label="Dil seçimi" style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: "8px", alignItems: "center" }}>
        <div>
          <label htmlFor="source-lang" className="qx-sr-only">
            Kaynak Dil
          </label>
          <select
            id="source-lang"
            className="qx-select"
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
          >
            <option value="auto">Otomatik (Yerel)</option>
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nameTr}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          className="qx-icon-btn"
          aria-label="Kaynak ve hedef dili değiştir"
          style={{
            borderColor: "rgba(40, 117, 184, 0.5)",
            color: "var(--accent-blue)",
          }}
        >
          <ArrowLeftRight size={19} />
        </button>

        <div>
          <label htmlFor="target-lang" className="qx-sr-only">
            Hedef Dil
          </label>
          <select
            id="target-lang"
            className="qx-select"
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nameTr}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Source Text Panel */}
      <section className="qx-panel" aria-label="Kaynak metin alanı" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <label htmlFor="source-text" className="qx-mono" style={{ color: "var(--text-muted)" }}>
            {getLanguageLabelTr(sourceLang)}
          </label>
          <span
            className="qx-mono"
            style={{ color: overLimit ? "var(--accent-red)" : "var(--text-muted)" }}
          >
            {charCount} / {DEFAULT_MAX_TRANSLATION_CHARS}
          </span>
        </div>

        <textarea
          id="source-text"
          className="qx-textarea"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="Çevirmek istediğiniz metni yazın veya yapıştırın…"
          rows={4}
          style={{ border: "none", padding: "2px 0", background: "transparent", minHeight: "98px" }}
        />

        {detectedInfo && (
          <div className="qx-mono" style={{ color: "var(--accent-blue)" }}>
            {detectedInfo}
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid var(--border-silver)",
            paddingTop: "8px",
            gap: "4px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "2px" }}>
            <Link
              href="/tools#ocr"
              className="qx-icon-btn-ghost"
              aria-label="Görselden metin tara (Araçlar)"
              title="Görsel Çeviri (Araçlar)"
            >
              <ImageIcon size={18} />
            </Link>
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={!speechSupported}
              className="qx-icon-btn-ghost"
              aria-label={
                speechSupported
                  ? isListening
                    ? "Sesli girişi durdur"
                    : "Mikrofonla metin gir"
                  : "Tarayıcı sesli girişi desteklemiyor"
              }
              title={
                speechSupported
                  ? "Sesli giriş"
                  : "Bu tarayıcı Web SpeechRecognition desteklemiyor"
              }
              style={isListening ? { color: "var(--accent-red)" } : undefined}
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            <Link
              href="/tools#document"
              className="qx-icon-btn-ghost"
              aria-label="Belge çevirisi (TXT, MD, SRT, VTT)"
              title="Belge Çevirisi"
            >
              <FileText size={18} />
            </Link>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "2px" }}>
            <button
              type="button"
              onClick={handlePaste}
              className="qx-icon-btn-ghost"
              aria-label="Panodan yapıştır"
              title="Yapıştır"
            >
              <ClipboardPaste size={17} />
            </button>
            <button
              type="button"
              onClick={() => handleCopy("source")}
              disabled={!sourceText.trim()}
              className="qx-icon-btn-ghost"
              aria-label="Kaynak metni kopyala"
              title="Kopyala"
            >
              {copiedState === "source" ? <Check size={17} /> : <Copy size={17} />}
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceText("");
                setTranslatedText("");
                setErrorBanner(null);
                setGlossaryWarning(null);
                setDetectedInfo(null);
              }}
              disabled={!sourceText && !translatedText}
              className="qx-icon-btn-ghost"
              aria-label="Metni temizle"
              title="Temizle"
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      </section>

      {/* Primary Translate CTA */}
      <div style={{ display: "flex", justifyContent: "center", gap: "8px" }}>
        <button
          type="button"
          onClick={handleTranslate}
          disabled={isTranslating || !sourceText.trim() || overLimit}
          className="qx-btn-primary"
          style={{ minWidth: "184px" }}
        >
          {isTranslating ? (
            <>
              <Loader2 size={18} className="qx-spin" />
              <span>Çevriliyor…</span>
            </>
          ) : (
            <>
              <RefreshCw size={18} />
              <span>Çevir</span>
            </>
          )}
        </button>

        {isTranslating && (
          <button
            type="button"
            onClick={handleCancelTranslation}
            className="qx-btn-secondary"
            aria-label="Çeviriyi iptal et"
          >
            <X size={16} />
            <span>İptal</span>
          </button>
        )}
      </div>

      {/* Error & Warning States */}
      {errorBanner && (
        <div className="qx-alert qx-alert-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "2px", color: "var(--accent-red)" }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px" }}>
            <span>{errorBanner.message}</span>
            {errorBanner.retryable && (
              <div>
                <button
                  type="button"
                  onClick={handleTranslate}
                  className="qx-btn-secondary"
                  style={{ minHeight: "34px", fontSize: "0.78rem", padding: "0 10px" }}
                >
                  Yeniden Dene
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {glossaryWarning && (
        <div className="qx-alert qx-alert-warning" role="status">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: "2px" }} />
          <span>{glossaryWarning}</span>
        </div>
      )}

      {/* Output Panel */}
      <section className="qx-panel" aria-label="Çeviri sonucu" style={{ display: "flex", flexDirection: "column", gap: "8px", minHeight: "126px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
            {getLanguageLabelTr(targetLang)}
          </span>
          <span className="qx-mono" style={{ color: "var(--text-muted)" }}>
            M2M100 1.2B
          </span>
        </div>

        <div
          aria-live="polite"
          style={{
            flex: 1,
            minHeight: "62px",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            color: translatedText ? "var(--text-primary)" : "var(--text-muted)",
            fontSize: "0.96rem",
          }}
        >
          {translatedText || "Çeviri sonucu burada görünecek."}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "4px",
            borderTop: "1px solid var(--border-silver)",
            paddingTop: "6px",
          }}
        >
          <button
            type="button"
            onClick={() => handleCopy("target")}
            disabled={!translatedText.trim()}
            className="qx-icon-btn-ghost"
            aria-label="Çeviriyi kopyala"
            title="Kopyala"
          >
            {copiedState === "target" ? <Check size={18} /> : <Copy size={18} />}
          </button>
          <button
            type="button"
            onClick={handleSpeakOutput}
            disabled={!translatedText.trim()}
            className="qx-icon-btn-ghost"
            aria-label={isSpeaking ? "Seslendirmeyi durdur" : "Çeviriyi seslendir"}
            title="Seslendir"
          >
            {isSpeaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button
            type="button"
            onClick={handleToggleFavorite}
            disabled={!translatedText.trim()}
            className="qx-icon-btn-ghost"
            aria-label={isFavorite ? "Favorilerden çıkar" : "Favorilere ekle"}
            title="Favori"
            style={isFavorite ? { color: "var(--accent-red)" } : undefined}
          >
            <Star size={18} fill={isFavorite ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            disabled={!translatedText.trim()}
            className="qx-icon-btn-ghost"
            aria-label="Çeviriyi tam ekran göster"
            title="Tam ekran"
          >
            <Maximize2 size={18} />
          </button>
        </div>
      </section>

      {/* 5 Quick Shortcut Tiles (matching reference skeleton) */}
      <section aria-label="Hızlı kısayollar" style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "8px" }}>
        {[
          { href: "/history", label: "Geçmiş", icon: History },
          { href: "/saved", label: "Kaydedilen", icon: Star },
          { href: "/offline", label: "Çevrimdışı", icon: CloudOff },
          { href: "/glossary", label: "Sözlük", icon: BookOpen },
          { href: "/tools", label: "Araçlar", icon: LayoutGrid },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="qx-card"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
              padding: "10px 4px",
              minHeight: "62px",
              textAlign: "center",
            }}
          >
            <Icon size={19} strokeWidth={1.75} style={{ color: "var(--text-silver)" }} />
            <span style={{ fontSize: "0.66rem", color: "var(--text-silver)" }}>{label}</span>
          </Link>
        ))}
      </section>

      {/* Fullscreen Reader Modal */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tam ekran çeviri görünümü"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 75,
            background: "var(--bg-canvas)",
            padding:
              "calc(env(safe-area-inset-top, 0px) + 18px) 20px calc(env(safe-area-inset-bottom, 0px) + 24px)",
            display: "flex",
            flexDirection: "column",
            gap: "16px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="qx-mono" style={{ color: "var(--text-silver)" }}>
              {getLanguageLabelTr(targetLang)} — Tam Ekran
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="qx-icon-btn"
              aria-label="Tam ekrandan çık"
            >
              <X size={20} />
            </button>
          </div>
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              fontSize: "1.35rem",
              lineHeight: 1.55,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {translatedText}
          </div>
        </div>
      )}
    </>
  );
}
