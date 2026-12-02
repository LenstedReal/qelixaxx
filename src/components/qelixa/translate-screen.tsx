import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Camera,
  ChevronDown,
  CloudDownload,
  Copy,
  FileText,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Mic,
  RefreshCw,
  Star,
  Volume2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LANGUAGES, languageByCode, languageLabel } from "@/lib/qelixa/languages";
import { runTranslation } from "@/lib/qelixa/pipeline";
import { fileKind } from "@/lib/qelixa/text";
import { translateText, type EngineStatus } from "@/lib/qelixa/translate.functions";
import { getEngineStatus } from "@/lib/qelixa/translate.functions";
import { useQelixa } from "@/lib/qelixa/store";
import { useQelixaReady } from "./provider";
import { IconButton, Notice, useCopy } from "./chrome";

type SpeechCtor = new () => {
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
};

function speechCtor(): SpeechCtor | null {
  const w = window as Window & { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function TranslateScreen() {
  const copy = useCopy();
  const ready = useQelixaReady();
  const prefs = useQelixa((s) => s.prefs);
  const glossary = useQelixa((s) => s.glossary);
  const draft = useQelixa((s) => s.draft);
  const setDraft = useQelixa((s) => s.setDraft);
  const addHistory = useQelixa((s) => s.addHistory);
  const callTranslate = useServerFn(translateText);
  const callStatus = useServerFn(getEngineStatus);

  const [sourceLang, setSourceLang] = useState(prefs.defaultSource);
  const [targetLang, setTargetLang] = useState(prefs.defaultTarget);
  const [sourceText, setSourceText] = useState("");
  const [output, setOutput] = useState("");
  const [model, setModel] = useState("");
  const [warning, setWarning] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [full, setFull] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [engine, setEngine] = useState<EngineStatus | null>(null);
  const [booted, setBooted] = useState(false);
  const [listening, setListening] = useState(false);
  const cancelRef = useRef(false);
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!ready || booted) return;
    setSourceLang(prefs.defaultSource);
    setTargetLang(prefs.defaultTarget);
    setBooted(true);
  }, [ready, booted, prefs.defaultSource, prefs.defaultTarget]);

  useEffect(() => {
    if (!draft) return;
    setSourceText(draft.sourceText);
    setOutput(draft.translatedText);
    setSourceLang(draft.sourceLang);
    setTargetLang(draft.targetLang);
    setModel(draft.model);
    setWarning(draft.warning);
    setError("");
    setSavedId(null);
    setDraft(null);
  }, [draft, setDraft]);

  useEffect(() => {
    let alive = true;
    void callStatus()
      .then((status) => {
        if (alive) setEngine(status);
      })
      .catch(() => {
        if (alive) setEngine({ engine: "none", ready: false });
      });
    return () => {
      alive = false;
    };
  }, [callStatus]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const ui = prefs.uiLang;

  const flash = (message: string) => setToast(message);

  const remember = (text: string, translated: string, src: string, dst: string, usedModel: string, favorite = false) => {
    const id = addHistory({
      sourceText: text,
      translatedText: translated,
      sourceLang: src,
      targetLang: dst,
      favorite,
      model: usedModel,
    });
    setSavedId(favorite ? id : null);
    return id;
  };

  const translate = async (text = sourceText, kind: "plain" | "md" | "srt" | "vtt" = "plain") => {
    setBusy(true);
    setError("");
    setWarning("");
    cancelRef.current = false;
    const result = await runTranslation({
      text,
      sourceLanguage: sourceLang,
      targetLanguage: targetLang,
      glossary,
      kind,
      cancelled: () => cancelRef.current,
      call: async (input) => {
        try {
          return await callTranslate({ data: input });
        } catch {
          return { ok: false as const, error: { code: "UPSTREAM", message: copy.copyFail } };
        }
      },
    });
    setBusy(false);
    if (!result.ok) {
      setOutput(result.partialText ?? "");
      setError(result.error.message);
      return;
    }
    setOutput(result.text);
    setModel(result.model);
    setSourceLang(result.sourceLanguage);
    setWarning(result.warning ?? "");
    if (result.save && result.model !== "identity") {
      remember(text, result.text, result.sourceLanguage, result.targetLanguage, result.model);
    }
    if (
      prefs.notifications &&
      document.hidden &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification("Qelixa", { body: result.text.slice(0, 140) });
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const kind = fileKind(file.name);
    if (!kind) {
      setError(copy.fileBad);
      return;
    }
    if (file.size > 400_000) {
      setError(copy.fileBig);
      return;
    }
    const text = await file.text();
    setSourceText(text.slice(0, 4000));
    await translate(text.slice(0, 4000), kind === "txt" ? "plain" : kind);
  };

  const dictate = () => {
    const Ctor = speechCtor();
    if (!Ctor) {
      setError(copy.voiceMissing);
      return;
    }
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = languageByCode(sourceLang === "auto" ? "tr" : sourceLang)?.bcp47 ?? "tr-TR";
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript ?? "";
      setSourceText((prev) => (prev ? `${prev} ${said}` : said));
      setListening(false);
    };
    rec.onerror = () => {
      setListening(false);
      setError(copy.voiceDenied);
    };
    recRef.current = rec;
    setListening(true);
    setError("");
    rec.start();
  };

  const speak = () => {
    if (!output || !("speechSynthesis" in window)) {
      setError(copy.speakMissing);
      return;
    }
    const utter = new SpeechSynthesisUtterance(output);
    utter.lang = languageByCode(targetLang)?.bcp47 ?? "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const copyOut = async () => {
    try {
      await navigator.clipboard.writeText(output);
      flash(copy.copied);
    } catch {
      flash(copy.copyFail);
    }
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setSourceText(text);
    } catch {
      flash(copy.pasteFail);
    }
  };

  const star = () => {
    if (!output) return;
    if (savedId) {
      useQelixa.getState().toggleFavorite(savedId);
      setSavedId(null);
      return;
    }
    const id = remember(sourceText, output, sourceLang === "auto" ? "auto" : sourceLang, targetLang, model || "manual", true);
    setSavedId(id);
  };

  const engineLabel =
    engine?.engine === "m2m100" ? copy.engineM2m : engine?.engine === "grok" ? copy.engineGrok : copy.engineNone;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <LangSelect label={copy.source} value={sourceLang} ui={ui} allowAuto onChange={setSourceLang} />
        <button
          type="button"
          aria-label={copy.swap}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-on-brand"
          onClick={() => {
            if (sourceLang === "auto") return;
            setSourceLang(targetLang);
            setTargetLang(sourceLang);
            setSourceText(output);
            setOutput(sourceText);
          }}
        >
          <RefreshCw className="size-4" />
        </button>
        <LangSelect label={copy.target} value={targetLang} ui={ui} onChange={setTargetLang} />
      </div>

      <section className="rounded-3xl border border-line bg-surface-2 p-3">
        <label className="sr-only" htmlFor="qx-source">
          {copy.placeholder}
        </label>
        <textarea
          id="qx-source"
          value={sourceText}
          onChange={(event) => setSourceText(event.target.value)}
          placeholder={copy.placeholder}
          maxLength={4000}
          className="min-h-32 w-full resize-none bg-transparent text-base text-fg outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            <IconButton label={copy.soonImage} onClick={() => setError(copy.soonImage)}>
              <ImageIcon className="size-4" />
            </IconButton>
            <IconButton label={copy.soonImage} onClick={() => setError(copy.soonImage)}>
              <Camera className="size-4" />
            </IconButton>
            <IconButton label={listening ? copy.listening : copy.toolVoice} pressed={listening} onClick={dictate}>
              <Mic className="size-4" />
            </IconButton>
            <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface text-silver">
              <span className="sr-only">{copy.toolDoc}</span>
              <FileText className="size-4" />
              <input
                type="file"
                accept=".txt,.md,.srt,.vtt,text/plain"
                className="sr-only"
                onChange={(event) => {
                  void onFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
          <span className="text-xs text-muted">{sourceText.length}/4000</span>
        </div>
      </section>

      <div className="flex gap-2">
        <button type="button" onClick={() => void paste()} className="min-h-11 flex-1 rounded-full border border-line text-sm text-silver">
          {copy.paste}
        </button>
        <button
          type="button"
          onClick={() => {
            setSourceText("");
            setOutput("");
            setError("");
            setWarning("");
            setModel("");
          }}
          className="min-h-11 flex-1 rounded-full border border-line text-sm text-silver"
        >
          {copy.clear}
        </button>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void translate()}
        className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-on-brand disabled:opacity-60"
      >
        <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
        {busy ? copy.translating : copy.translate}
      </button>
      {busy ? (
        <button
          type="button"
          className="min-h-11 text-sm text-silver"
          onClick={() => {
            cancelRef.current = true;
          }}
        >
          {copy.cancelJob}
        </button>
      ) : null}

      <section className="rounded-3xl border border-line bg-surface p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="min-h-24 flex-1 whitespace-pre-wrap text-base text-fg">{output || <span className="text-muted">{copy.emptyOut}</span>}</p>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <IconButton label={copy.speak} onClick={speak}>
            <Volume2 className="size-4" />
          </IconButton>
          <IconButton label={savedId ? copy.savedItem : copy.favorite} pressed={Boolean(savedId)} onClick={star}>
            <Star className="size-4" />
          </IconButton>
          <IconButton label={copy.expand} onClick={() => output && setFull(true)}>
            <Maximize2 className="size-4" />
          </IconButton>
          <IconButton label={copy.copy} onClick={() => output && void copyOut()}>
            <Copy className="size-4" />
          </IconButton>
        </div>
      </section>

      {error ? <Notice>{error}</Notice> : null}
      {warning ? <Notice>{warning}</Notice> : null}
      {toast ? <p className="text-center text-sm text-accent">{toast}</p> : null}
      <p className="text-center text-xs text-muted">{engineLabel}{model ? ` · ${model}` : ""}</p>

      <div className="grid grid-cols-5 gap-2">
        <Shortcut to="/history" label={copy.history} icon={History} />
        <Shortcut to="/saved" label={copy.saved} icon={Star} />
        <Shortcut to="/offline" label={copy.offline} icon={CloudDownload} />
        <Shortcut to="/glossary" label={copy.glossary} icon={BookOpen} />
        <Shortcut to="/tools" label={copy.tools} icon={LayoutGrid} />
      </div>

      {full ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-bg p-5">
          <div className="mx-auto flex w-full max-w-md items-center justify-between">
            <h2 className="font-display text-lg">{copy.result}</h2>
            <button type="button" aria-label={copy.close} onClick={() => setFull(false)} className="min-h-11 min-w-11">
              <X className="mx-auto size-5" />
            </button>
          </div>
          <p className="mx-auto mt-4 w-full max-w-md flex-1 overflow-y-auto whitespace-pre-wrap text-lg">{output}</p>
        </div>
      ) : null}
    </div>
  );
}

function LangSelect({
  label,
  value,
  onChange,
  ui,
  allowAuto = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  ui: "tr" | "en";
  allowAuto?: boolean;
}) {
  const copy = useCopy();
  return (
    <label className="relative min-w-0 flex-1 text-xs text-muted">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-full appearance-none rounded-2xl border border-line bg-surface-2 px-3 pr-8 text-sm text-fg"
      >
        {allowAuto ? <option value="auto">{copy.auto}</option> : null}
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {languageLabel(lang.code, ui)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-silver" />
    </label>
  );
}

function Shortcut({
  to,
  label,
  icon: Icon,
}: {
  to: "/history" | "/saved" | "/offline" | "/glossary" | "/tools";
  label: string;
  icon: typeof Star;
}) {
  return (
    <Link to={to} aria-label={label} className="flex min-h-12 items-center justify-center rounded-2xl border border-line bg-surface text-silver">
      <Icon className="size-4" />
    </Link>
  );
}
