"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  updatePreferences,
  type AppPreferences,
} from "@/lib/storage/db";

export interface PendingRestorePayload {
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
}

interface AppContextValue {
  preferences: AppPreferences;
  preferencesLoaded: boolean;
  setPreferencePatch: (patch: Partial<Omit<AppPreferences, "id">>) => Promise<void>;
  isOnline: boolean;
  pendingRestore: PendingRestorePayload | null;
  setPendingRestore: (payload: PendingRestorePayload | null) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function applyThemeToDocument(theme: AppPreferences["theme"]): void {
  if (typeof document === "undefined") return;
  if (theme === "system") {
    const prefersLight =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: light)").matches;
    document.documentElement.setAttribute("data-theme", prefersLight ? "light" : "dark");
    return;
  }
  document.documentElement.setAttribute("data-theme", theme);
}

function applyFontScaleToDocument(scale: AppPreferences["fontScale"]): void {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty("--font-scale", String(scale / 100));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingRestore, setPendingRestore] = useState<PendingRestorePayload | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getPreferences()
      .then((prefs) => {
        if (!active) return;
        setPreferences(prefs);
        applyThemeToDocument(prefs.theme);
        applyFontScaleToDocument(prefs.fontScale);
        setPreferencesLoaded(true);
      })
      .catch(() => {
        if (active) setPreferencesLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const setPreferencePatch = useCallback(
    async (patch: Partial<Omit<AppPreferences, "id">>) => {
      const next = await updatePreferences(patch);
      setPreferences(next);
      applyThemeToDocument(next.theme);
      applyFontScaleToDocument(next.fontScale);
    },
    []
  );

  const value = useMemo<AppContextValue>(
    () => ({
      preferences,
      preferencesLoaded,
      setPreferencePatch,
      isOnline,
      pendingRestore,
      setPendingRestore,
      drawerOpen,
      setDrawerOpen,
    }),
    [
      preferences,
      preferencesLoaded,
      setPreferencePatch,
      isOnline,
      pendingRestore,
      drawerOpen,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
