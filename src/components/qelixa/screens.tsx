import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  List,
  CloudDownload,
  FileText,
  Image as ImageIcon,
  Link2,
  Mic,
  Search,
  Star,
  Trash2,
  Type,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LANGUAGES, languageLabel } from "@/lib/qelixa/languages";
import { runTranslation } from "@/lib/qelixa/pipeline";
import { fileKind } from "@/lib/qelixa/text";
import { translateText } from "@/lib/qelixa/translate.functions";
import {
  exportGlossaryCsv,
  parseGlossaryCsv,
  useQelixa,
  type GlossaryEntry,
  type HistoryItem,
  type ThemeMode,
} from "@/lib/qelixa/store";
import { ConfirmDialog, Field, Notice, useCopy } from "./chrome";

function formatWhen(stamp: number, ui: "tr" | "en"): string {
  return new Intl.DateTimeFormat(ui === "tr" ? "tr-TR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(stamp);
}

function HistoryList({ onlySaved = false }: { onlySaved?: boolean }) {
  const copy = useCopy();
  const ui = useQelixa((s) => s.prefs.uiLang);
  const history = useQelixa((s) => s.history);
  const toggleFavorite = useQelixa((s) => s.toggleFavorite);
  const removeHistory = useQelixa((s) => s.removeHistory);
  const clearHistory = useQelixa((s) => s.clearHistory);
  const setDraft = useQelixa((s) => s.setDraft);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [ask, setAsk] = useState(false);
  const rows = history.filter((row) => (onlySaved ? row.favorite : true));
  const visible = rows.filter((row) => {
    const blob = `${row.sourceText} ${row.translatedText}`.toLowerCase();
    return blob.includes(query.trim().toLowerCase());
  });

  const open = (row: HistoryItem) => {
    setDraft({
      sourceText: row.sourceText,
      translatedText: row.translatedText,
      sourceLang: row.sourceLang,
      targetLang: row.targetLang,
      model: row.model,
      warning: "",
    });
    void navigate({ to: "/" });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{copy.search}</span>
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.search}
            className="min-h-11 w-full rounded-2xl border border-line bg-surface-2 pr-3 pl-10 text-sm text-fg"
          />
        </label>
        {rows.length > 0 && !onlySaved ? (
          <button type="button" className="min-h-11 min-w-11 rounded-2xl border border-line text-silver" aria-label={copy.clearAll} onClick={() => setAsk(true)}>
            <Trash2 className="mx-auto size-4" />
          </button>
        ) : null}
      </div>
      {rows.length === 0 ? <Notice>{onlySaved ? copy.noSaved : copy.noHistory}</Notice> : null}
      {rows.length > 0 && visible.length === 0 ? <Notice>{copy.emptySearch}</Notice> : null}
      <ul className="flex flex-col gap-2">
        {visible.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-surface p-3">
            <button type="button" onClick={() => open(row)} className="w-full text-left">
              <p className="line-clamp-2 text-sm text-fg">{row.sourceText}</p>
              <p className="mt-1 line-clamp-2 text-sm text-silver">{row.translatedText}</p>
              <p className="mt-2 text-xs text-muted">
                {languageLabel(row.sourceLang, ui)} → {languageLabel(row.targetLang, ui)} · {formatWhen(row.createdAt, ui)}
              </p>
            </button>
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" aria-label={copy.favorite} aria-pressed={row.favorite} className="min-h-11 min-w-11 text-silver" onClick={() => toggleFavorite(row.id)}>
                <Star className={`mx-auto size-4 ${row.favorite ? "fill-brand text-brand" : ""}`} />
              </button>
              <button type="button" aria-label={copy.remove} className="min-h-11 min-w-11 text-silver" onClick={() => removeHistory(row.id)}>
                <Trash2 className="mx-auto size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={ask}
        body={copy.confirmHistory}
        onClose={() => setAsk(false)}
        onConfirm={() => {
          clearHistory();
          setAsk(false);
        }}
      />
    </div>
  );
}

export function HistoryScreen() {
  return <HistoryList />;
}

export function SavedScreen() {
  return <HistoryList onlySaved />;
}

export function GlossaryScreen() {
  const copy = useCopy();
  const ui = useQelixa((s) => s.prefs.uiLang);
  const glossary = useQelixa((s) => s.glossary);
  const upsert = useQelixa((s) => s.upsertGlossary);
  const remove = useQelixa((s) => s.removeGlossary);
  const replace = useQelixa((s) => s.replaceGlossary);
  const clear = useQelixa((s) => s.clearGlossary);
  const [query, setQuery] = useState("");
  const [pair, setPair] = useState("all");
  const [editing, setEditing] = useState<GlossaryEntry | null>(null);
  const [sourceTerm, setSourceTerm] = useState("");
  const [targetTerm, setTargetTerm] = useState("");
  const [note, setNote] = useState("");
  const [sourceLang, setSourceLang] = useState("en");
  const [targetLang, setTargetLang] = useState("tr");
  const [ask, setAsk] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pairs = useMemo(() => {
    const set = new Set(glossary.map((row) => `${row.sourceLang}:${row.targetLang}`));
    return [...set];
  }, [glossary]);

  const visible = glossary.filter((row) => {
    if (pair !== "all" && `${row.sourceLang}:${row.targetLang}` !== pair) return false;
    const blob = `${row.sourceTerm} ${row.targetTerm} ${row.note}`.toLowerCase();
    return blob.includes(query.trim().toLowerCase());
  });

  const reset = () => {
    setEditing(null);
    setSourceTerm("");
    setTargetTerm("");
    setNote("");
  };

  const save = () => {
    if (!sourceTerm.trim() || !targetTerm.trim()) return;
    upsert({
      id: editing?.id,
      sourceTerm: sourceTerm.trim(),
      targetTerm: targetTerm.trim(),
      sourceLang,
      targetLang,
      note: note.trim(),
    });
    reset();
  };

  const download = () => {
    const blob = new Blob([exportGlossaryCsv(glossary)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "qelixa-glossary.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{copy.search}</span>
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={copy.search} className="min-h-11 w-full rounded-2xl border border-line bg-surface-2 pr-3 pl-10 text-sm" />
        </label>
        <select aria-label={copy.pairs} value={pair} onChange={(e) => setPair(e.target.value)} className="min-h-11 max-w-36 rounded-2xl border border-line bg-surface-2 px-2 text-sm">
          <option value="all">{copy.allPairs}</option>
          {pairs.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>
      <form
        className="flex flex-col gap-2 rounded-3xl border border-line bg-surface p-3"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <p className="text-sm text-silver">{editing ? copy.editTerm : copy.addTerm}</p>
        <div className="grid grid-cols-2 gap-2">
          <LangPick label={copy.source} value={sourceLang} ui={ui} onChange={setSourceLang} />
          <LangPick label={copy.target} value={targetLang} ui={ui} onChange={setTargetLang} />
        </div>
        <Field label={copy.sourceTerm} value={sourceTerm} onChange={setSourceTerm} />
        <Field label={copy.targetTerm} value={targetTerm} onChange={setTargetTerm} />
        <Field label={copy.note} value={note} onChange={setNote} />
        <button type="submit" className="min-h-11 rounded-full bg-brand text-on-brand">
          {copy.save}
        </button>
      </form>
      {glossary.length === 0 ? <Notice>{copy.noGlossary}</Notice> : null}
      <ul className="flex flex-col gap-2">
        {visible.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-surface-2 p-3">
            <p className="text-sm text-fg">
              {row.sourceTerm} → {row.targetTerm}
            </p>
            <p className="text-xs text-muted">
              {languageLabel(row.sourceLang, ui)} → {languageLabel(row.targetLang, ui)}
              {row.note ? ` · ${row.note}` : ""}
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="min-h-11 flex-1 rounded-full border border-line text-sm"
                onClick={() => {
                  setEditing(row);
                  setSourceTerm(row.sourceTerm);
                  setTargetTerm(row.targetTerm);
                  setNote(row.note);
                  setSourceLang(row.sourceLang);
                  setTargetLang(row.targetLang);
                }}
              >
                {copy.editTerm}
              </button>
              <button type="button" aria-label={copy.remove} className="min-h-11 min-w-11 rounded-full border border-line" onClick={() => remove(row.id)}>
                <Trash2 className="mx-auto size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={download} className="min-h-11 rounded-full border border-line text-sm">
          {copy.exportCsv}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="min-h-11 rounded-full border border-line text-sm">
          {copy.importCsv}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const text = await file.text();
            const incoming = parseGlossaryCsv(text);
            replace([...incoming, ...glossary]);
          }}
        />
      </div>
      {glossary.length > 0 ? (
        <button type="button" className="min-h-11 text-sm text-brand" onClick={() => setAsk(true)}>
          {copy.clearAll}
        </button>
      ) : null}
      <ConfirmDialog
        open={ask}
        body={copy.confirmGlossary}
        onClose={() => setAsk(false)}
        onConfirm={() => {
          clear();
          setAsk(false);
        }}
      />
    </div>
  );
}

function LangPick({
  label,
  value,
  onChange,
  ui,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  ui: "tr" | "en";
}) {
  return (
    <label className="text-xs text-muted">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-2 px-2 text-sm text-fg">
        {LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {languageLabel(lang.code, ui)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ToolsScreen() {
  const copy = useCopy();
  const navigate = useNavigate();
  const prefs = useQelixa((s) => s.prefs);
  const glossary = useQelixa((s) => s.glossary);
  const setDraft = useQelixa((s) => s.setDraft);
  const addHistory = useQelixa((s) => s.addHistory);
  const callTranslate = useServerFn(translateText);
  const [note, setNote] = useState("");
  const [batch, setBatch] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileText, setFileText] = useState("");
  const [fileType, setFileType] = useState<"plain" | "md" | "srt" | "vtt">("plain");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const cancelRef = useRef(false);

  const dictate = () => {
    const w = window as Window & {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setNote(copy.voiceMissing);
      return;
    }
    const rec = new Ctor();
    rec.lang = "tr-TR";
    rec.onresult = (event) => {
      const said = event.results[0]?.[0]?.transcript ?? "";
      setDraft({
        sourceText: said,
        translatedText: "",
        sourceLang: prefs.defaultSource,
        targetLang: prefs.defaultTarget,
        model: "",
        warning: "",
      });
      void navigate({ to: "/" });
    };
    rec.onerror = () => setNote(copy.voiceDenied);
    rec.start();
    setNote(copy.listening);
  };

  const runFile = async () => {
    if (!fileText.trim()) return;
    setBusy(true);
    cancelRef.current = false;
    setProgress(copy.translating);
    const result = await runTranslation({
      text: fileText.slice(0, 4000),
      sourceLanguage: prefs.defaultSource,
      targetLanguage: prefs.defaultTarget,
      glossary,
      kind: fileType,
      cancelled: () => cancelRef.current,
      call: (input) => callTranslate({ data: input }),
    });
    setBusy(false);
    if (!result.ok) {
      setNote(result.error.message);
      setProgress("");
      return;
    }
    setDraft({
      sourceText: fileText.slice(0, 4000),
      translatedText: result.text,
      sourceLang: result.sourceLanguage,
      targetLang: result.targetLanguage,
      model: result.model,
      warning: result.warning ?? "",
    });
    if (result.save && result.model !== "identity") {
      addHistory({
        sourceText: fileText.slice(0, 4000),
        translatedText: result.text,
        sourceLang: result.sourceLanguage,
        targetLang: result.targetLanguage,
        model: result.model,
        favorite: false,
      });
    }
    void navigate({ to: "/" });
  };

  const runBatch = async () => {
    const lines = batch.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 20);
    if (!lines.length) return;
    setBusy(true);
    cancelRef.current = false;
    const done: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      if (cancelRef.current) break;
      setProgress(`${i + 1}/${lines.length}`);
      const line = lines[i] ?? "";
      const result = await runTranslation({
        text: line,
        sourceLanguage: prefs.defaultSource,
        targetLanguage: prefs.defaultTarget,
        glossary,
        kind: "plain",
        call: (input) => callTranslate({ data: input }),
      });
      if (!result.ok) {
        setNote(result.error.message);
        break;
      }
      done.push(result.text);
      if (result.save && result.model !== "identity") {
        addHistory({
          sourceText: line,
          translatedText: result.text,
          sourceLang: result.sourceLanguage,
          targetLang: result.targetLanguage,
          model: result.model,
          favorite: false,
        });
      }
    }
    setBusy(false);
    setProgress("");
    if (done.length) {
      setDraft({
        sourceText: lines.slice(0, done.length).join("\n"),
        translatedText: done.join("\n"),
        sourceLang: prefs.defaultSource,
        targetLang: prefs.defaultTarget,
        model: "",
        warning: "",
      });
      void navigate({ to: "/" });
    }
  };

  const cards = [
    { key: "text", label: copy.toolText, icon: Type, onClick: () => void navigate({ to: "/" }) },
    { key: "voice", label: copy.toolVoice, icon: Mic, onClick: dictate },
    { key: "image", label: copy.toolImage, icon: ImageIcon, soon: true, onClick: () => setNote(copy.soonImage) },
    { key: "doc", label: copy.toolDoc, icon: FileText, onClick: () => document.getElementById("qx-doc")?.click() },
    { key: "url", label: copy.toolUrl, icon: Link2, soon: true, onClick: () => setNote(copy.soonUrl) },
    { key: "batch", label: copy.toolBatch, icon: List, onClick: () => document.getElementById("qx-batch")?.focus() },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button key={card.key} type="button" onClick={card.onClick} className="flex min-h-24 flex-col items-start justify-between rounded-3xl border border-line bg-surface p-3 text-left">
              <Icon className="size-5 text-silver" />
              <span className="text-sm text-fg">{card.label}</span>
              {card.soon ? <span className="text-xs text-brand">{copy.soon}</span> : <span className="text-xs text-muted"> </span>}
            </button>
          );
        })}
      </div>
      {note ? <Notice>{note}</Notice> : null}
      <section className="rounded-3xl border border-line bg-surface p-3">
        <h2 className="text-sm text-silver">{copy.toolDoc}</h2>
        <p className="mt-1 text-xs text-muted">{copy.docHint}</p>
        <input
          id="qx-doc"
          type="file"
          accept=".txt,.md,.srt,.vtt,text/plain"
          className="mt-3 block w-full text-sm"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const kind = fileKind(file.name);
            if (!kind) {
              setNote(copy.fileBad);
              return;
            }
            if (file.size > 400_000) {
              setNote(copy.fileBig);
              return;
            }
            setFileName(file.name);
            setFileText(await file.text());
            setFileType(kind === "txt" ? "plain" : kind);
          }}
        />
        {fileName ? <p className="mt-2 text-xs text-silver">{fileName}</p> : null}
        <button type="button" disabled={busy || !fileText} onClick={() => void runFile()} className="mt-3 min-h-11 w-full rounded-full bg-brand text-on-brand disabled:opacity-50">
          {copy.runFile}
        </button>
      </section>
      <section className="rounded-3xl border border-line bg-surface p-3">
        <h2 className="text-sm text-silver">{copy.toolBatch}</h2>
        <p className="mt-1 text-xs text-muted">{copy.batchHint}</p>
        <textarea id="qx-batch" value={batch} onChange={(e) => setBatch(e.target.value)} className="mt-3 min-h-28 w-full rounded-2xl border border-line bg-surface-2 p-3 text-sm" />
        <button type="button" disabled={busy || !batch.trim()} onClick={() => void runBatch()} className="mt-3 min-h-11 w-full rounded-full bg-accent text-on-brand disabled:opacity-50">
          {busy ? progress || copy.translating : copy.runBatch}
        </button>
        {busy ? (
          <button type="button" className="mt-2 min-h-11 w-full text-sm text-silver" onClick={() => (cancelRef.current = true)}>
            {copy.cancelJob}
          </button>
        ) : null}
      </section>
    </div>
  );
}

type SpeechRec = {
  lang: string;
  start: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
};

export function OfflineScreen() {
  const copy = useCopy();
  const history = useQelixa((s) => s.history.length);
  const glossary = useQelixa((s) => s.glossary.length);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-3xl border border-line bg-surface p-4">
        <CloudDownload className="size-6 text-accent" />
        <div>
          <h2 className="font-display text-lg">{copy.offlineTitle}</h2>
          <p className="text-sm text-silver">{copy.offlineBody}</p>
        </div>
      </div>
      <Notice>
        {copy.history}: {history} · {copy.glossary}: {glossary}
      </Notice>
      <Link to="/glossary" className="flex min-h-12 items-center gap-3 rounded-2xl border border-line px-3">
        <BookOpen className="size-4" /> {copy.glossary}
      </Link>
      <Link to="/saved" className="flex min-h-12 items-center gap-3 rounded-2xl border border-line px-3">
        <Star className="size-4" /> {copy.saved}
      </Link>
    </div>
  );
}

export function SettingsScreen() {
  const copy = useCopy();
  const prefs = useQelixa((s) => s.prefs);
  const setPrefs = useQelixa((s) => s.setPrefs);
  const history = useQelixa((s) => s.history);
  const clearHistory = useQelixa((s) => s.clearHistory);
  const ui = prefs.uiLang;
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");

  const setTheme = (theme: ThemeMode) => setPrefs({ theme });

  const toggleNotif = async () => {
    if (prefs.notifications) {
      setPrefs({ notifications: false });
      return;
    }
    if (!("Notification" in window)) {
      setNote(copy.notifDenied);
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setNote(copy.notifDenied);
      setPrefs({ notifications: false });
      return;
    }
    setPrefs({ notifications: true });
    setNote(copy.notifAsk);
  };

  const exportHistory = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "qelixa-history.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-3">
      <section className="rounded-3xl border border-line bg-surface p-3">
        <p className="text-sm text-muted">{copy.theme}</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(
            [
              ["dark", copy.dark],
              ["light", copy.light],
              ["system", copy.system],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={prefs.theme === id}
              onClick={() => setTheme(id)}
              className={`min-h-11 rounded-full text-sm ${prefs.theme === id ? "bg-accent text-on-brand" : "border border-line text-silver"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <section className="rounded-3xl border border-line bg-surface p-3">
        <label className="text-sm text-muted">
          {copy.appLang}
          <select
            value={prefs.uiLang}
            onChange={(e) => setPrefs({ uiLang: e.target.value === "en" ? "en" : "tr" })}
            className="mt-2 min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-fg"
          >
            <option value="tr">Türkçe</option>
            <option value="en">English</option>
          </select>
        </label>
      </section>
      <section className="rounded-3xl border border-line bg-surface p-3">
        <p className="text-sm text-muted">{copy.defaults}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <LangPick label={copy.source} ui={ui} value={prefs.defaultSource} onChange={(defaultSource) => setPrefs({ defaultSource })} />
          <LangPick label={copy.target} ui={ui} value={prefs.defaultTarget} onChange={(defaultTarget) => setPrefs({ defaultTarget })} />
        </div>
      </section>
      <button type="button" onClick={() => void toggleNotif()} className="flex min-h-14 items-center justify-between rounded-3xl border border-line bg-surface px-4">
        <span>{copy.notifications}</span>
        <span className={`h-7 w-12 rounded-full p-1 ${prefs.notifications ? "bg-accent" : "bg-surface-2"}`}>
          <span className={`block h-5 w-5 rounded-full bg-fg ${prefs.notifications ? "ml-auto" : ""}`} />
        </span>
      </button>
      {note ? <Notice>{note}</Notice> : null}
      <section className="rounded-3xl border border-line bg-surface p-3">
        <p className="text-sm text-muted">{copy.data}</p>
        <p className="mt-1 text-xs text-silver">
          {copy.history}: {history.length}
        </p>
        <div className="mt-3 flex flex-col gap-2">
          <button type="button" onClick={exportHistory} className="min-h-11 rounded-full border border-line text-sm">
            {copy.exportHistory}
          </button>
          <button type="button" onClick={() => setAsk(true)} className="min-h-11 rounded-full border border-line text-sm text-brand">
            {copy.clearAll}
          </button>
        </div>
      </section>
      <Link to="/about" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-sm">
        {copy.about} <span aria-hidden="true">›</span>
      </Link>
      <Link to="/privacy" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-3 text-sm">
        {copy.privacy} <span aria-hidden="true">›</span>
      </Link>
      <p className="text-center text-xs text-muted">
        {copy.version} 2027.1 · {copy.byline}
      </p>
      <ConfirmDialog
        open={ask}
        body={copy.confirmHistory}
        onClose={() => setAsk(false)}
        onConfirm={() => {
          clearHistory();
          setAsk(false);
        }}
      />
    </div>
  );
}

export function AboutScreen() {
  const copy = useCopy();
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <img src="/brand/mark.png" alt="Qelixa" className="h-40 w-40 rounded-3xl object-cover" />
      <p className="text-sm text-silver">{copy.aboutLead}</p>
      <p className="text-sm text-silver">{copy.aboutEngine}</p>
      <p className="text-sm text-silver">{copy.aboutBadge}</p>
      <p className="text-sm text-silver">{copy.aboutLocal}</p>
      <p className="text-sm text-muted">{copy.aboutQuota}</p>
      <p className="font-display text-lg italic text-silver">{copy.byline}</p>
      <p className="text-xs text-muted">© Lenstedreal</p>
    </div>
  );
}

export function PrivacyScreen() {
  const copy = useCopy();
  return (
    <div className="flex flex-col gap-3 text-sm text-silver">
      <p>{copy.privacyLead}</p>
      <p>{copy.privacyLocal}</p>
      <p>{copy.privacySecret}</p>
    </div>
  );
}
