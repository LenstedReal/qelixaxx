import { Link, useRouterState } from "@tanstack/react-router";
import {
  BookOpen, CloudDownload, History, Info, Languages, LayoutGrid, Menu,
  Settings, Shield, Star, X, ChevronLeft
} from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { messages, type Copy } from "@/lib/qelixa/copy";
import { useQelixa } from "@/lib/qelixa/store";
import { useQelixaReady } from "./provider";

export function useCopy(): Copy {
  const lang = useQelixa((s) => s.prefs.uiLang);
  return messages(lang);
}

const DRAWER = [
  { to: "/", key: "home", icon: Languages },
  { to: "/history", key: "history", icon: History },
  { to: "/saved", key: "saved", icon: Star },
  { to: "/offline", key: "offline", icon: CloudDownload },
  { to: "/glossary", key: "glossary", icon: BookOpen },
  { to: "/tools", key: "tools", icon: LayoutGrid },
] as const;
const FOOT = [
  { to: "/settings", key: "settings", icon: Settings },
  { to: "/about", key: "about", icon: Info },
  { to: "/privacy", key: "privacy", icon: Shield },
] as const;

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 68" className={className} aria-hidden="true" fill="none">
      <path d="M8 17.5C8 11.7 12.7 7 18.5 7h21C45.3 7 50 11.7 50 17.5v17C50 40.3 45.3 45 39.5 45H28l-11 10V45h-.5C10.7 45 6 40.3 6 34.5v-17Z" fill="#DDE1E7"/>
      <path d="M54 25.5C54 19.7 58.7 15 64.5 15h11C81.3 15 86 19.7 86 25.5v15C86 46.3 81.3 51 75.5 51H68L57 60V51h-.5C50.7 51 46 46.3 46 40.5v-15Z" fill="#171B22" stroke="#AEB7C3" strokeWidth="1.5"/>
      <text x="27.5" y="32.5" textAnchor="middle" fill="#171B22" fontSize="19" fontWeight="700" fontFamily="serif">文</text>
      <text x="66.5" y="39" textAnchor="middle" fill="#E8EDF3" fontSize="20" fontWeight="700" fontFamily="sans-serif">A</text>
      <path d="M39 17c5 0 9 2.4 12 6.5" stroke="#D72638" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="m47.5 20.8 4 3.2-5.1 1.2" fill="#D72638"/>
      <path d="M54 48c-3.2 4.2-8.4 6.1-13.3 5.3" stroke="#2875B8" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="m44.1 50.1-4.2 3.1 5.1 1.4" fill="#2875B8"/>
    </svg>
  );
}

function Wordmark({ compact = false }: { compact?: boolean }) {
  return <div className={compact ? "leading-none" : "text-center leading-none"}>
    <div className="font-display text-2xl font-semibold tracking-[0.16em] text-silver">QELIXA</div>
    <div className="mt-1 text-[10px] tracking-[0.28em] text-muted">TRANSLATE <b className="text-brand">PRO</b></div>
  </div>;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Globe({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const points = Array.from({ length: 520 }, (_, i) => {
      const y = 1 - (i / 519) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = Math.PI * (3 - Math.sqrt(5)) * i;
      return { x: Math.cos(a) * r, y, z: Math.sin(a) * r };
    });
    let raf = 0, start = 0, w = 0, h = 0;
    const resize = () => {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = box.width; h = box.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (now: number) => {
      if (!start) start = now;
      const t = (now - start) / 1000;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) resize();
      if (w < 2 || h < 2) return;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * .51, R = Math.min(w, h) * .34;
      const merge = reduced ? 1 : Math.min(1, t / 1.3);
      const split = (1 - merge) * R * .43;
      const spin = reduced ? .45 : t * .34;
      const tilt = 23.5 * Math.PI / 180;
      const glow = ctx.createRadialGradient(cx, cy, R * .3, cx, cy, R * 1.3);
      glow.addColorStop(0, "rgba(40,117,184,.13)");
      glow.addColorStop(1, "rgba(40,117,184,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.15, R * .38, -tilt, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(215,38,56,.72)"; ctx.lineWidth = 1.4; ctx.stroke();
      const projected = points.map(p => {
        const x = p.x * Math.cos(spin) + p.z * Math.sin(spin);
        const z = -p.x * Math.sin(spin) + p.z * Math.cos(spin);
        return { x, y: p.y * Math.cos(tilt) - z * Math.sin(tilt), z: p.y * Math.sin(tilt) + z * Math.cos(tilt) };
      }).sort((a,b) => a.z - b.z);
      for (const p of projected) {
        const front = (p.z + 1) / 2;
        ctx.fillStyle = `rgba(220,226,234,${.12 + front * .72})`;
        ctx.beginPath(); ctx.arc(cx + p.x * R + (p.x >= 0 ? 1 : -1) * split, cy - p.y * R, .7 + front, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduced && t < 3.8) raf = requestAnimationFrame(draw);
    };
    resize();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); observer?.disconnect(); window.removeEventListener("resize", resize); };
  }, [reduced]);
  return <canvas ref={ref} className="h-full w-full" aria-hidden="true"/>;
}

function Splash({ onDone }: { onDone: () => void }) {
  const copy = useCopy();
  const reduced = useReducedMotion();
  useEffect(() => {
    const timer = window.setTimeout(onDone, reduced ? 700 : 3800);
    return () => window.clearTimeout(timer);
  }, [onDone, reduced]);
  return <section className="absolute inset-0 z-50 flex flex-col overflow-hidden bg-bg px-6 pb-8 pt-5" aria-label="Qelixa Translate Pro">
    <div className="flex items-center justify-between">
      <span className="font-display text-[9px] tracking-[.28em] text-muted">LANGUAGE WITHOUT BORDERS</span>
      <button onClick={onDone} className="min-h-11 rounded-full px-3 text-sm text-silver">{copy.skip}</button>
    </div>
    <div className="relative mx-auto mt-5 h-64 w-full max-w-xs">
      <Globe reduced={reduced}/>
      <div className="absolute right-0 top-2 flex size-14 flex-col items-center justify-center rounded-full border border-line bg-surface text-silver">
        <span className="text-[9px] tracking-widest">EST.</span><b className="font-display text-sm">{copy.year}</b>
      </div>
    </div>
    <div className="mt-3 flex flex-col items-center gap-3">
      <Mark className="h-16 w-24"/>
      <Wordmark/>
      <span className="mt-1 font-display text-sm italic text-silver">{copy.byline}</span>
    </div>
    <div className="mt-auto px-5">
      <div className="h-px overflow-hidden bg-line"><div className="qx-bar h-full bg-brand"/></div>
      <p className="mt-3 text-center font-display text-[9px] tracking-[.24em] text-muted">PRECISION IN EVERY WORD</p>
    </div>
  </section>;
}

function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const copy = useCopy();
  const path = useRouterState({ select: s => s.location.pathname });
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); previous?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  const nav = (items: readonly {to:string; key:keyof Copy; icon:React.ComponentType<{className?:string}>}[]) => items.map(item => {
    const Icon = item.icon, active = path === item.to;
    return <Link key={item.key} to={item.to} onClick={onClose} aria-current={active ? "page" : undefined}
      className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${active ? "border border-brand/30 bg-brand/10 text-fg" : "text-silver hover:bg-surface"}`}>
      <Icon className={`size-5 ${active ? "text-brand" : "text-muted"}`}/><span>{copy[item.key]}</span>
      {active ? <span className="ml-auto size-1.5 rounded-full bg-brand"/> : null}
    </Link>;
  });
  return <div className="absolute inset-0 z-40">
    <button className="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-label={copy.close} onClick={onClose}/>
    <aside ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} className="absolute inset-y-0 left-0 flex w-[86%] max-w-[340px] flex-col border-r border-line bg-bg px-4 pb-5 shadow-2xl">
      <div className="flex items-center justify-between border-b border-line pb-4 pt-5">
        <div id={titleId} className="flex items-center gap-3"><Mark className="h-10 w-14"/><Wordmark compact/></div>
        <button type="button" onClick={onClose} aria-label={copy.close} className="flex size-11 items-center justify-center rounded-xl text-silver hover:bg-surface"><X className="size-5"/></button>
      </div>
      <p className="mb-2 mt-5 px-3 font-display text-[9px] tracking-[.25em] text-muted">WORKSPACE</p>
      <nav className="flex flex-col gap-1">{nav(DRAWER)}</nav>
      <div className="my-4 h-px bg-line"/>
      <nav className="flex flex-col gap-1">{nav(FOOT)}</nav>
      <div className="mt-auto border-t border-line pt-4">
        <p className="font-display text-[10px] tracking-[.2em] text-muted">QELIXA / 2027.1</p>
        <p className="mt-2 text-xs italic text-silver">{copy.byline}</p>
      </div>
    </aside>
  </div>;
}

export function AppShell({ children, title }: { children: ReactNode; title?: keyof Copy }) {
  const copy = useCopy();
  const ready = useQelixaReady();
  const splashSeen = useQelixa(s => s.prefs.splashSeen);
  const setPrefs = useQelixa(s => s.setPrefs);
  const path = useRouterState({ select: s => s.location.pathname });
  const [menu, setMenu] = useState(false);
  const [splash, setSplash] = useState(false);
  useEffect(() => { if (ready) setSplash(!splashSeen); }, [ready, splashSeen]);
  const finish = useCallback(() => { setSplash(false); setPrefs({ splashSeen: true }); }, [setPrefs]);
  return <div className="qx-stage">
    <div className="qx-device">
      <div className="pointer-events-none absolute inset-0 opacity-[.08]" aria-hidden="true">
        <div className="h-full w-full bg-[radial-gradient(circle_at_20%_0%,#2875b8_0,transparent_35%),radial-gradient(circle_at_100%_80%,#d72638_0,transparent_25%)]"/>
      </div>
      <header className="qx-header relative z-10 flex items-center gap-2 border-b border-line/70">
        {title ? <Link to="/" aria-label={copy.back} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-silver hover:bg-surface"><ChevronLeft className="size-5"/></Link> :
          <button type="button" aria-label={copy.menu} onClick={() => setMenu(true)} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-silver hover:bg-surface"><Menu className="size-5"/></button>}
        <div className="flex min-w-0 flex-1 flex-col items-center">
          {title ? <h1 className="font-display text-sm font-semibold tracking-wide text-fg">{copy[title]}</h1> :
            <div className="flex items-center gap-2"><Mark className="h-8 w-11"/><Wordmark compact/></div>}
        </div>
        {title ? <span className="min-w-11"/> : <Link to="/settings" aria-label={copy.settings} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-silver hover:bg-surface"><Settings className="size-5"/></Link>}
      </header>
      <main className="qx-scroll relative z-[1]">{children}</main>
      <nav className="qx-nav relative z-10" aria-label="Qelixa navigation">
        <Link to="/" aria-current={path === "/" ? "page" : undefined} className={`qx-nav-link ${path === "/" ? "is-active" : ""}`}><Languages className="size-5"/><span>{copy.translate}</span></Link>
        <Link to="/history" aria-current={path === "/history" ? "page" : undefined} className={`qx-nav-link ${path === "/history" ? "is-active" : ""}`}><History className="size-5"/><span>{copy.history}</span></Link>
        <Link to="/saved" aria-current={path === "/saved" ? "page" : undefined} className={`qx-nav-link ${path === "/saved" ? "is-active" : ""}`}><Star className="size-5"/><span>{copy.saved}</span></Link>
      </nav>
      <Drawer open={menu} onClose={() => setMenu(false)}/>
      {splash ? <Splash onDone={finish}/> : null}
    </div>
  </div>;
}

export function IconButton({ label, onClick, children, pressed }: { label:string; onClick?:()=>void; children:ReactNode; pressed?:boolean }) {
  return <button type="button" aria-label={label} aria-pressed={pressed} onClick={onClick} className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line text-silver transition-colors hover:bg-surface ${pressed ? "border-brand/50 bg-brand/10 text-brand" : ""}`}>{children}</button>;
}

export function Field({ label, value, onChange, placeholder }: { label:string; value:string; onChange:(value:string)=>void; placeholder?:string }) {
  return <label className="flex flex-col gap-2 text-xs font-medium text-silver">{label}<input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} className="min-h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-fg outline-none transition focus:border-brand"/></label>;
}

export function Notice({ children }: { children:ReactNode }) {
  return <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed text-muted">{children}</p>;
}

export function ConfirmDialog({ open, body, onConfirm, onClose }: { open:boolean; body:string; onConfirm:()=>void; onClose:()=>void }) {
  const copy = useCopy();
  if (!open) return null;
  return <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm">
    <section role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-line bg-bg p-5 shadow-2xl">
      <p className="font-display text-[10px] tracking-[.24em] text-brand">QELIXA / CONFIRM</p>
      <p className="mt-4 text-sm leading-relaxed text-fg">{body}</p>
      <div className="mt-5 flex gap-2"><button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-xl border border-line text-sm text-silver">{copy.cancel}</button><button type="button" onClick={onConfirm} className="min-h-11 flex-1 rounded-xl bg-brand text-sm font-semibold text-on-brand">{copy.confirm}</button></div>
    </section>
  </div>;
}
