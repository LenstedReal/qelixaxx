import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQelixa, type ThemeMode } from "@/lib/qelixa/store";

const ReadyContext = createContext(false);

export function useQelixaReady(): boolean {
  return useContext(ReadyContext);
}

function resolveTheme(mode: ThemeMode): "dark" | "light" {
  if (mode === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return mode;
}

export function QelixaProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const apply = () => {
      const theme = resolveTheme(useQelixa.getState().prefs.theme);
      document.documentElement.dataset.theme = theme;
      setReady(true);
    };
    const unsubHydrate = useQelixa.persist.onFinishHydration(apply);
    void useQelixa.persist.rehydrate();
    if (useQelixa.persist.hasHydrated()) apply();
    const unsub = useQelixa.subscribe((state) => {
      document.documentElement.dataset.theme = resolveTheme(state.prefs.theme);
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMedia = () => {
      if (useQelixa.getState().prefs.theme === "system") {
        document.documentElement.dataset.theme = resolveTheme("system");
      }
    };
    media.addEventListener("change", onMedia);
    return () => {
      unsubHydrate();
      unsub();
      media.removeEventListener("change", onMedia);
    };
  }, []);

  return <ReadyContext.Provider value={ready}>{children}</ReadyContext.Provider>;
}
