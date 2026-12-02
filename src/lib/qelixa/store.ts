import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type HistoryItem = {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  createdAt: number;
  favorite: boolean;
  model: string;
};

export type GlossaryEntry = {
  id: string;
  sourceTerm: string;
  targetTerm: string;
  sourceLang: string;
  targetLang: string;
  note: string;
  createdAt: number;
  updatedAt: number;
};

export type ThemeMode = "dark" | "light" | "system";

export type Prefs = {
  theme: ThemeMode;
  uiLang: "tr" | "en";
  defaultSource: string;
  defaultTarget: string;
  notifications: boolean;
  splashSeen: boolean;
};

export type Draft = {
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  model: string;
  warning: string;
};

type QelixaState = {
  history: HistoryItem[];
  glossary: GlossaryEntry[];
  prefs: Prefs;
  draft: Draft | null;
  setPrefs: (patch: Partial<Prefs>) => void;
  setDraft: (draft: Draft | null) => void;
  addHistory: (item: Omit<HistoryItem, "id" | "createdAt">) => string;
  toggleFavorite: (id: string) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;
  upsertGlossary: (
    entry: Omit<GlossaryEntry, "id" | "createdAt" | "updatedAt"> & { id?: string },
  ) => void;
  removeGlossary: (id: string) => void;
  replaceGlossary: (entries: GlossaryEntry[]) => void;
  clearGlossary: () => void;
};

const emptyStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const defaultPrefs: Prefs = {
  theme: "dark",
  uiLang: "tr",
  defaultSource: "tr",
  defaultTarget: "en",
  notifications: false,
  splashSeen: false,
};

export const useQelixa = create<QelixaState>()(
  persist(
    (set, get) => ({
      history: [],
      glossary: [],
      prefs: defaultPrefs,
      draft: null,
      setPrefs: (patch) => set({ prefs: { ...get().prefs, ...patch } }),
      setDraft: (draft) => set({ draft }),
      addHistory: (item) => {
        const id = uid();
        const row: HistoryItem = { ...item, id, createdAt: Date.now() };
        set({ history: [row, ...get().history].slice(0, 200) });
        return id;
      },
      toggleFavorite: (id) =>
        set({
          history: get().history.map((row) =>
            row.id === id ? { ...row, favorite: !row.favorite } : row,
          ),
        }),
      removeHistory: (id) => set({ history: get().history.filter((row) => row.id !== id) }),
      clearHistory: () => set({ history: [] }),
      upsertGlossary: (entry) => {
        const now = Date.now();
        if (entry.id) {
          set({
            glossary: get().glossary.map((row) =>
              row.id === entry.id ? { ...row, ...entry, id: row.id, updatedAt: now } : row,
            ),
          });
          return;
        }
        const row: GlossaryEntry = {
          id: uid(),
          sourceTerm: entry.sourceTerm,
          targetTerm: entry.targetTerm,
          sourceLang: entry.sourceLang,
          targetLang: entry.targetLang,
          note: entry.note,
          createdAt: now,
          updatedAt: now,
        };
        set({ glossary: [row, ...get().glossary] });
      },
      removeGlossary: (id) => set({ glossary: get().glossary.filter((row) => row.id !== id) }),
      replaceGlossary: (entries) => set({ glossary: entries }),
      clearGlossary: () => set({ glossary: [] }),
    }),
    {
      name: "qelixa-translate-pro",
      version: 1,
      skipHydration: true,
      partialize: (state) => ({
        history: state.history,
        glossary: state.glossary,
        prefs: state.prefs,
      }),
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? emptyStorage : localStorage,
      ),
    },
  ),
);

export function exportGlossaryCsv(entries: GlossaryEntry[]): string {
  const header = "sourceLang,targetLang,sourceTerm,targetTerm,note";
  const lines = entries.map((entry) =>
    [entry.sourceLang, entry.targetLang, entry.sourceTerm, entry.targetTerm, entry.note]
      .map(csvCell)
      .join(","),
  );
  return [header, ...lines].join("\n");
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function parseGlossaryCsv(csv: string): GlossaryEntry[] {
  const rows = parseCsv(csv);
  if (!rows.length) return [];
  const header = rows[0]?.map((cell) => cell.trim()) ?? [];
  const start = header.includes("sourceTerm") ? 1 : 0;
  const index = (name: string, fallback: number) => {
    const found = header.indexOf(name);
    return found >= 0 ? found : fallback;
  };
  const now = Date.now();
  const out: GlossaryEntry[] = [];
  for (let i = start; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const sourceTerm = row[index("sourceTerm", 2)]?.trim() ?? "";
    const targetTerm = row[index("targetTerm", 3)]?.trim() ?? "";
    if (!sourceTerm || !targetTerm) continue;
    out.push({
      id: uid(),
      sourceLang: row[index("sourceLang", 0)]?.trim() || "en",
      targetLang: row[index("targetLang", 1)]?.trim() || "tr",
      sourceTerm,
      targetTerm,
      note: row[index("note", 4)]?.trim() ?? "",
      createdAt: now,
      updatedAt: now,
    });
  }
  return out;
}

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char === '"') {
        if (csv[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char !== "\r") cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((item) => item.some((value) => value.trim().length > 0));
}
