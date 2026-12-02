import { CHUNK_LIMIT, isSupportedLanguage } from "./languages";

const TIMESTAMP =
  /\d{2}:\d{2}:\d{2}[,.]\d{3}\s+-->\s+\d{2}:\d{2}:\d{2}[,.]\d{3}/;

export type DetectResult = { code: string | null; confident: boolean };

const WORD_LISTS: Record<string, string[]> = {
  en: ["the", "and", "to", "of", "is", "in", "that", "it", "you", "for", "with", "this", "are", "was"],
  de: ["der", "die", "und", "ist", "nicht", "ein", "eine", "das", "ich", "zu", "den", "mit"],
  fr: ["le", "la", "les", "des", "une", "est", "pas", "que", "dans", "pour", "avec", "vous"],
  es: ["el", "los", "las", "que", "de", "en", "una", "por", "con", "para", "es", "del"],
  it: ["che", "non", "di", "per", "una", "sono", "con", "come", "questo", "della"],
  pt: ["não", "que", "uma", "para", "com", "você", "são", "dos", "das", "pelo"],
  tr: ["bir", "ve", "bu", "için", "ile", "değil", "çok", "ama", "olan", "daha"],
};

export function detectLanguage(text: string): DetectResult {
  const trimmed = text.trim();
  if (trimmed.length < 12) return { code: null, confident: false };

  if (/[\u0600-\u06FF]/.test(trimmed)) return { code: "ar", confident: true };
  if (/[\u0590-\u05FF]/.test(trimmed)) return { code: "he", confident: true };
  if (/[\u0400-\u04FF]/.test(trimmed)) return { code: "ru", confident: true };
  if (/[\u3040-\u30FF]/.test(trimmed)) return { code: "ja", confident: true };
  if (/[\u4E00-\u9FFF]/.test(trimmed)) return { code: "zh", confident: true };
  if (/[\uAC00-\uD7AF]/.test(trimmed)) return { code: "ko", confident: true };
  if (/[\u0370-\u03FF]/.test(trimmed)) return { code: "el", confident: true };
  if (/[\u0E00-\u0E7F]/.test(trimmed)) return { code: "th", confident: true };
  if (/[\u0900-\u097F]/.test(trimmed)) return { code: "hi", confident: true };

  const lower = trimmed.toLowerCase();
  const turkishMarks = (lower.match(/[ğıüşöç]/g) ?? []).length;
  if (turkishMarks >= 1) return { code: "tr", confident: turkishMarks >= 1 };

  const words = lower.split(/[^\p{L}]+/u).filter((w) => w.length > 1);
  let bestCode: string | null = null;
  let best = 0;
  for (const [code, list] of Object.entries(WORD_LISTS)) {
    if (!isSupportedLanguage(code)) continue;
    const hits = words.filter((w) => list.includes(w)).length;
    if (hits > best) {
      best = hits;
      bestCode = code;
    }
  }
  if (best >= 2 && bestCode) return { code: bestCode, confident: true };
  if (/[a-z]/i.test(trimmed)) return { code: "en", confident: false };
  return { code: null, confident: false };
}

export function chunkText(text: string, limit = CHUNK_LIMIT): string[] {
  if (text.length <= limit) return [text];
  const chunks: string[] = [];
  let buf = "";
  const push = () => {
    if (buf.length) chunks.push(buf);
    buf = "";
  };
  const pieces = text.split(/(\n)/);
  for (const piece of pieces) {
    if (buf.length + piece.length <= limit) {
      buf += piece;
      continue;
    }
    push();
    if (piece.length <= limit) {
      buf = piece;
      continue;
    }
    for (let i = 0; i < piece.length; i += limit) {
      chunks.push(piece.slice(i, i + limit));
    }
  }
  push();
  return chunks.filter((c) => c.length > 0);
}

export type GlossaryHit = { token: string; target: string };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function protectTerms(
  text: string,
  entries: { sourceTerm: string; targetTerm: string; sourceLang: string; targetLang: string }[],
  sourceLang: string,
  targetLang: string,
): { text: string; hits: GlossaryHit[] } {
  const hits: GlossaryHit[] = [];
  let next = text;
  const relevant = entries
    .filter(
      (e) =>
        e.sourceLang === sourceLang &&
        e.targetLang === targetLang &&
        e.sourceTerm.trim().length > 0,
    )
    .sort((a, b) => b.sourceTerm.length - a.sourceTerm.length);

  relevant.forEach((entry) => {
    const token = `⟦G${hits.length}⟧`;
    const re = new RegExp(escapeRegExp(entry.sourceTerm), "gi");
    if (!re.test(next)) return;
    next = next.replace(re, token);
    hits.push({ token, target: entry.targetTerm });
  });
  return { text: next, hits };
}

export function restoreTerms(
  text: string,
  hits: GlossaryHit[],
): { text: string; intact: boolean } {
  let next = text;
  let intact = true;
  for (const hit of hits) {
    if (!next.includes(hit.token)) {
      intact = false;
      continue;
    }
    next = next.split(hit.token).join(hit.target);
  }
  return { text: next, intact };
}

export function maskFences(text: string): { text: string; fences: string[] } {
  const fences: string[] = [];
  const masked = text.replace(/```[\s\S]*?```/g, (block) => {
    const token = `⟦C${fences.length}⟧`;
    fences.push(block);
    return token;
  });
  return { text: masked, fences };
}

export function restoreFences(
  text: string,
  fences: string[],
): { text: string; intact: boolean } {
  let next = text;
  let intact = true;
  fences.forEach((block, i) => {
    const token = `⟦C${i}⟧`;
    if (!next.includes(token)) {
      intact = false;
      return;
    }
    next = next.split(token).join(block);
  });
  return { text: next, intact };
}

export type CaptionKind = "srt" | "vtt";

function isSkippableCaptionLine(line: string, kind: CaptionKind): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (TIMESTAMP.test(trimmed)) return true;
  if (kind === "srt" && /^\d+$/.test(trimmed)) return true;
  if (kind === "vtt") {
    if (trimmed.startsWith("WEBVTT") || trimmed.startsWith("NOTE") || trimmed.startsWith("STYLE") || trimmed.startsWith("REGION")) {
      return true;
    }
  }
  return false;
}

/** Pull caption dialogue out so timestamps and indexes are never sent as prose. */
export function liftCaptions(text: string, kind: CaptionKind): {
  payload: string;
  apply: (translated: string) => { text: string; intact: boolean };
} {
  const lines = text.split("\n");
  const indexes: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (isSkippableCaptionLine(lines[i] ?? "", kind)) continue;
    indexes.push(i);
  }
  const payload = indexes.map((i) => lines[i] ?? "").join("\n");
  return {
    payload,
    apply: (translated: string) => {
      const parts = translated.split("\n");
      if (parts.length !== indexes.length) {
        return { text, intact: false };
      }
      const copy = lines.slice();
      indexes.forEach((lineIndex, i) => {
        copy[lineIndex] = parts[i] ?? "";
      });
      return { text: copy.join("\n"), intact: true };
    },
  };
}

export function fileKind(name: string): "txt" | "md" | "srt" | "vtt" | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".txt")) return "txt";
  if (lower.endsWith(".md")) return "md";
  if (lower.endsWith(".srt")) return "srt";
  if (lower.endsWith(".vtt")) return "vtt";
  return null;
}
