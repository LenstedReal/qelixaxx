import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { GlossaryEntry } from "@/lib/translation/glossaryEngine";

export interface TranslationHistoryRecord {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  createdAt: number;
  isFavorite: boolean;
  model: string;
  errorState?: string;
}

export type ThemePreference = "dark" | "light" | "system";
export type FontScalePreference = 90 | 100 | 115;

export interface AppPreferences {
  id: "default";
  theme: ThemePreference;
  fontScale: FontScalePreference;
  interfaceLanguage: "tr";
  defaultSourceLanguage: string;
  defaultTargetLanguage: string;
  saveHistory: boolean;
  autoCopy: boolean;
  notificationsEnabled: boolean;
  useGlossaryPlaceholders: boolean;
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  id: "default",
  theme: "dark",
  fontScale: 100,
  interfaceLanguage: "tr",
  defaultSourceLanguage: "en",
  defaultTargetLanguage: "tr",
  saveHistory: true,
  autoCopy: false,
  notificationsEnabled: false,
  useGlossaryPlaceholders: true,
};

interface QelixaDbSchema extends DBSchema {
  translationHistory: {
    key: string;
    value: TranslationHistoryRecord;
    indexes: { "by-createdAt": number; "by-favorite": number };
  };
  glossaryEntries: {
    key: string;
    value: GlossaryEntry;
    indexes: { "by-updatedAt": number };
  };
  appPreferences: {
    key: string;
    value: AppPreferences;
  };
}

const DB_NAME = "qelixa-translate-db";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<QelixaDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<QelixaDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<QelixaDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("translationHistory")) {
          const store = db.createObjectStore("translationHistory", { keyPath: "id" });
          store.createIndex("by-createdAt", "createdAt");
          store.createIndex("by-favorite", "isFavorite");
        }
        if (!db.objectStoreNames.contains("glossaryEntries")) {
          const store = db.createObjectStore("glossaryEntries", { keyPath: "id" });
          store.createIndex("by-updatedAt", "updatedAt");
        }
        if (!db.objectStoreNames.contains("appPreferences")) {
          db.createObjectStore("appPreferences", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export function generateRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// --- History CRUD ---

export async function listHistory(searchQuery = ""): Promise<TranslationHistoryRecord[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex("translationHistory", "by-createdAt");
  const sorted = all.sort((a, b) => b.createdAt - a.createdAt);
  const q = searchQuery.trim().toLowerCase();
  if (!q) return sorted;
  return sorted.filter(
    (item) =>
      item.sourceText.toLowerCase().includes(q) ||
      item.translatedText.toLowerCase().includes(q) ||
      item.sourceLang.toLowerCase().includes(q) ||
      item.targetLang.toLowerCase().includes(q)
  );
}

export async function listFavorites(searchQuery = ""): Promise<TranslationHistoryRecord[]> {
  const items = await listHistory(searchQuery);
  return items.filter((item) => item.isFavorite);
}

export async function addHistoryRecord(
  record: Omit<TranslationHistoryRecord, "id" | "createdAt">
): Promise<TranslationHistoryRecord> {
  const db = await getDb();
  const full: TranslationHistoryRecord = {
    ...record,
    id: generateRecordId(),
    createdAt: Date.now(),
  };
  await db.put("translationHistory", full);
  return full;
}

export async function toggleHistoryFavorite(id: string): Promise<TranslationHistoryRecord | null> {
  const db = await getDb();
  const existing = await db.get("translationHistory", id);
  if (!existing) return null;
  const updated: TranslationHistoryRecord = {
    ...existing,
    isFavorite: !existing.isFavorite,
  };
  await db.put("translationHistory", updated);
  return updated;
}

export async function deleteHistoryRecord(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("translationHistory", id);
}

export async function clearAllHistory(): Promise<void> {
  const db = await getDb();
  await db.clear("translationHistory");
}

// --- Glossary CRUD ---

export async function listGlossaryEntries(searchQuery = ""): Promise<GlossaryEntry[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex("glossaryEntries", "by-updatedAt");
  const sorted = all.sort((a, b) => b.updatedAt - a.updatedAt);
  const q = searchQuery.trim().toLowerCase();
  if (!q) return sorted;
  return sorted.filter(
    (entry) =>
      entry.sourceTerm.toLowerCase().includes(q) ||
      entry.targetTerm.toLowerCase().includes(q) ||
      entry.note.toLowerCase().includes(q)
  );
}

export async function saveGlossaryEntry(
  entry: Omit<GlossaryEntry, "id" | "createdAt" | "updatedAt"> & { id?: string }
): Promise<GlossaryEntry> {
  const db = await getDb();
  const now = Date.now();
  const existing = entry.id ? await db.get("glossaryEntries", entry.id) : undefined;
  const record: GlossaryEntry = {
    id: existing?.id ?? entry.id ?? generateRecordId(),
    sourceTerm: entry.sourceTerm.trim(),
    targetTerm: entry.targetTerm.trim(),
    sourceLang: entry.sourceLang.toLowerCase(),
    targetLang: entry.targetLang.toLowerCase(),
    category: entry.category,
    note: entry.note.trim(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.put("glossaryEntries", record);
  return record;
}

export async function deleteGlossaryEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("glossaryEntries", id);
}

export async function clearGlossaryEntries(): Promise<void> {
  const db = await getDb();
  await db.clear("glossaryEntries");
}

// --- Preferences ---

export async function getPreferences(): Promise<AppPreferences> {
  try {
    const db = await getDb();
    const stored = await db.get("appPreferences", "default");
    return stored ? { ...DEFAULT_PREFERENCES, ...stored } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function updatePreferences(
  patch: Partial<Omit<AppPreferences, "id">>
): Promise<AppPreferences> {
  const current = await getPreferences();
  const next: AppPreferences = { ...current, ...patch, id: "default" };
  const db = await getDb();
  await db.put("appPreferences", next);
  return next;
}

// --- Export All Local Data ---

export async function exportLocalBackupJson(): Promise<string> {
  const [history, glossary, preferences] = await Promise.all([
    listHistory(),
    listGlossaryEntries(),
    getPreferences(),
  ]);
  return JSON.stringify(
    {
      app: "Qelixa Translate Pro",
      exportedAt: new Date().toISOString(),
      schemaVersion: DB_VERSION,
      preferences,
      history,
      glossary,
    },
    null,
    2
  );
}
