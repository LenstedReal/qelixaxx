import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen,
  CloudDownload,
  History,
  Home,
  Info,
  Languages,
  LayoutGrid,
  Menu,
  Settings,
  Shield,
  Star,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { messages, type Copy } from "@/lib/qelixa/copy";
import { useQelixa } from "@/lib/qelixa/store";
import { useQelixaReady } from "./provider";

export function useCopy(): Copy {
  const lang = useQelixa((s) => s.prefs.uiLang);
  return messages(lang);
}

const NAV = [
  { to: "/", key: "home", icon: Home },
  { to: "/", key: "translate", icon: Languages, focus: true },
  { to: "/settings", key: "settings", icon: Settings },
] as const;

const DRAWER = [
  { to: "/", key: "home", icon: Home },
  { to: "/history", key: "history", icon: History },
  { to: "/saved", key: "saved", icon: Star },
  { to: "/offline", key: "offline", icon: CloudDownload },
  { to: "/glossary", key: "glossary", icon: BookOpen },
  { to: "/tools", key: "tools", icon: LayoutGrid },
] as const;

const DRAWER_FOOT = [
  { to: "/settings", key: "settings", icon: Settings },
  { to: "/about", key: "about", icon: Info },
  { to: "/privacy", key: "privacy", icon: Shield },
] as const;

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 68" className={className} aria-hidden="true">
      <path
        d="M8 18c0-6 5-11 12-11h22c7 0 12 5 12 12v16c0 6-5 11-12 11H28l-10 10v-10c-6 0-10-4-10-10V18z"
        fill="#d5d8de"
      />
      <path d="M18 16h18l-4 22h-6l1-6h-6l-1 6h-6l4-22zm7 5-2 8h5l-1-8h-2z" fill="#12151b" />
      <path
        d="M46 26c0-6 5-11 12-11h16c6 0 11 5 11 11v14c0 6-5 11-11 11H62l-8 9V51c-5-1-8-5-8-11V26z"
        fill="#1a1f26"
        stroke="#bfc5ce"
        strokeWidth="1.4"
      />
      <path d="M58 22h14l-2 20h-4l1-7h-4l-1 7h-4l0-20zm6 4 0 6h3l-1-6h-2z" fill="#e6eaf0" />
      <path d="M40 20c8 2 12 8 12 8" fill="none" stroke="#bfc5ce" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M50 26l4 3-5 1" fill="#bfc5ce" />
      <path d="M28 48c8 4 16 2 20-2" fill="none" stroke="#bfc5ce" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M30 44l-3 6 6-1" fill="#bfc5ce" />
    </svg>
  );
}

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "leading-none" : "text-center leading-none"}>
      <div className="font-display text-2xl font-semibold tracking-wide text-silver">
        QELI<span className="text-brand">X</span>A
      </div>
      <div className="mt-1 text-xs tracking-widest text-muted">
        TRANSLATE <span className="text-brand">PRO</span>
      </div>
    </div>
  );
}

function Globe({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const count = 820;
    const pts = Array.from({ length: count }, (_, i) => {
      const y = 1 - (i / (count - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = Math.PI * (3 - Math.sqrt(5)) * i;
      return { x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius };
    });
    let frame = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w < 2 || h < 2) {
        frame = requestAnimationFrame(draw);
        return;
      }
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.56;
      const R = Math.min(w, h) * 0.34;
      const merge = reduced ? 1 : Math.min(1, t / 1.15);
      const split = (1 - merge) * R * 0.62;
      const spin = reduced ? 0.6 : t * 0.45;
      const tilt = (23.5 * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(40,117,184,0.45)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(215,38,56,0.92)";
      ctx.lineWidth = 3;
      ctx.arc(cx - 6, cy, R * 1.18, Math.PI * 1.15, Math.PI * 1.72);
      ctx.stroke();
      const projected = pts
        .map((p) => {
          const x1 = p.x * Math.cos(spin) + p.z * Math.sin(spin);
          const z1 = -p.x * Math.sin(spin) + p.z * Math.cos(spin);
          const y2 = p.y * Math.cos(tilt) - z1 * Math.sin(tilt);
          const z2 = p.y * Math.sin(tilt) + z1 * Math.cos(tilt);
          return { x: x1, y: y2, z: z2 };
        })
        .sort((a, b) => a.z - b.z);
      for (const p of projected) {
        const side = p.x >= 0 ? 1 : -1;
        const px = cx + p.x * R + side * split;
        const py = cy - p.y * R;
        const front = (p.z + 1) / 2;
        ctx.fillStyle = `rgba(214,220,228,${0.12 + front * 0.78})`;
        ctx.beginPath();
        ctx.arc(px, py, 0.7 + front * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);
  return <canvas ref={ref} className="h-full w-full" />;
}

function Splash({ onDone }: { onDone: () => void }) {
  const copy = useCopy();
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const timer = window.setTimeout(onDone, reduced ? 900 : 3400);
    return () => window.clearTimeout(timer);
  }, [onDone, reduced]);
  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-bg px-6 pb-8 pt-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onDone}
          className="min-h-11 rounded-full px-4 text-sm text-silver"
        >
          {copy.skip}
        </button>
      </div>
      <div className="relative mx-auto h-64 w-full max-w-xs">
        <Globe reduced={reduced} />
        <div className="absolute top-3 right-2 flex h-16 w-16 flex-col items-center justify-center rounded-full bg-brand text-on-brand shadow-md">
          <span className="text-lg leading-none">✓</span>
          <span className="font-display text-xs font-semibold">{copy.year}</span>
        </div>
      </div>
      <div className="mt-2 flex flex-col items-center gap-3">
        <Mark className="h-16 w-24" />
        <Wordmark />
        <div className="mt-2 flex w-40 items-center gap-3 text-silver">
          <span className="h-px flex-1 bg-line" />
          <span className="font-display text-sm italic text-fg">{copy.byline}</span>
          <span className="h-px flex-1 bg-line" />
        </div>
      </div>
      <div className="mt-auto px-6">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface">
          <div className="qx-bar h-full rounded-full bg-brand" />
        </div>
        <div className="mt-4 flex justify-center gap-2" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-brand" />
          <span className="h-2 w-2 rounded-full bg-line" />
          <span className="h-2 w-2 rounded-full bg-line" />
        </div>
      </div>
    </div>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return reduced;
}

function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const copy = useCopy();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const previously = document.activeElement as HTMLElement | null;
    panel?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>("button, a")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previously?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  const itemClass = (active: boolean) =>
    `flex min-h-12 items-center gap-4 rounded-2xl px-4 text-base ${
      active ? "bg-brand text-on-brand" : "text-fg"
    }`;

  return (
    <div className="absolute inset-0 z-40">
      <button type="button" className="absolute inset-0 bg-stage/70" aria-label={copy.close} onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col border-l border-line bg-bg px-4 pb-6"
      >
        <div className="flex items-start justify-between pt-4">
          <div id={titleId} className="mx-auto pr-8 text-center">
            <Mark className="mx-auto h-16 w-24" />
            <Wordmark />
          </div>
          <button type="button" className="min-h-11 min-w-11 text-silver" onClick={onClose} aria-label={copy.close}>
            <X className="mx-auto size-6" />
          </button>
        </div>
        <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto" aria-label={copy.menu}>
          {DRAWER.map((item) => {
            const Icon = item.icon;
            const active = path === item.to;
            return (
              <Link key={item.key} to={item.to} onClick={onClose} className={itemClass(active)} aria-current={active ? "page" : undefined}>
                <Icon className="size-5" />
                {copy[item.key]}
              </Link>
            );
          })}
          <div className="my-3 h-px bg-line" />
          {DRAWER_FOOT.map((item) => {
            const Icon = item.icon;
            const active = path === item.to;
            return (
              <Link key={item.key} to={item.to} onClick={onClose} className={itemClass(active)} aria-current={active ? "page" : undefined}>
                <Icon className="size-5" />
                {copy[item.key]}
              </Link>
            );
          })}
        </nav>
        <p className="pt-4 text-center font-display text-lg italic text-silver">{copy.byline}</p>
      </div>
    </div>
  );
}

export function AppShell({ children, title }: { children: ReactNode; title?: keyof Copy }) {
  const copy = useCopy();
  const ready = useQelixaReady();
  const splashSeen = useQelixa((s) => s.prefs.splashSeen);
  const setPrefs = useQelixa((s) => s.setPrefs);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);
  const [splash, setSplash] = useState(false);

  useEffect(() => {
    if (!ready) return;
    setSplash(!splashSeen);
  }, [ready, splashSeen]);

  const finishSplash = () => {
    setSplash(false);
    setPrefs({ splashSeen: true });
  };

  return (
    <div className="qx-stage">
      <div className="qx-device">
        <div className="pointer-events-none absolute inset-0 opacity-20" aria-hidden="true">
          <svg viewBox="0 0 400 800" className="h-full w-full">
            {Array.from({ length: 80 }, (_, i) => (
              <circle key={i} cx={(i * 47) % 400} cy={(i * 91) % 800} r={(i % 3) + 0.6} fill="currentColor" className="text-accent" />
            ))}
          </svg>
        </div>
        <header className="qx-header relative z-10 flex items-center gap-2 pb-2">
          {title ? (
            <Link to="/" className="min-h-11 min-w-11 text-sm text-silver" aria-label={copy.back}>
              <span aria-hidden="true">‹</span> {copy.back}
            </Link>
          ) : (
            <button type="button" className="min-h-11 min-w-11 text-fg" onClick={() => setMenu(true)} aria-label={copy.menu}>
              <Menu className="mx-auto size-6" />
            </button>
          )}
          <div className="flex flex-1 flex-col items-center">
            {title ? (
              <h1 className="font-display text-lg font-semibold">{copy[title]}</h1>
            ) : (
              <div className="flex items-center gap-2">
                <Mark className="h-10 w-14" />
                <Wordmark compact />
              </div>
            )}
          </div>
          <div className="min-w-11" />
        </header>
        <main className="qx-scroll relative z-10">{children}</main>
        <nav className="qx-nav relative z-10 grid grid-cols-3 border-t border-line bg-bg/95 pt-2" aria-label="Qelixa">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = item.key === "settings" ? path === "/settings" : item.key === "home" ? path === "/" : false;
            const label = item.key === "translate" ? copy.translate : copy[item.key];
            return (
              <Link
                key={item.key}
                to={item.to}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  if ("focus" in item && item.focus) {
                    window.setTimeout(() => document.getElementById("qx-source")?.focus(), 50);
                  }
                }}
                className="flex min-h-12 flex-col items-center justify-center gap-1 text-xs text-silver"
              >
                <span className={active ? "flex h-9 w-14 items-center justify-center rounded-full bg-brand text-on-brand" : ""}>
                  <Icon className="size-5" />
                </span>
              </Link>
            );
          })}
        </nav>
        <Drawer open={menu} onClose={() => setMenu(false)} />
        {splash ? <Splash onDone={finishSplash} /> : null}
      </div>
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  children,
  pressed,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line ${
        pressed ? "bg-soft text-brand" : "bg-surface text-silver"
      }`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-fg"
      />
    </label>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-line bg-surface px-3 py-2 text-sm text-silver">{children}</p>;
}

export function ConfirmDialog({
  open,
  body,
  onConfirm,
  onClose,
}: {
  open: boolean;
  body: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const copy = useCopy();
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center bg-stage/70 p-4">
      <div role="dialog" aria-modal="true" className="w-full rounded-3xl border border-line bg-surface p-4">
        <p className="text-sm text-fg">{body}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-full border border-line text-silver">
            {copy.cancel}
          </button>
          <button type="button" onClick={onConfirm} className="min-h-11 flex-1 rounded-full bg-brand text-on-brand">
            {copy.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
