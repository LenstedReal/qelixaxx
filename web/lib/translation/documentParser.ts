export type LineTranslationStatus =
  | "idle"
  | "skipped"
  | "translating"
  | "completed"
  | "error";

export interface DocumentLineItem {
  lineNumber: number;
  rawLine: string;
  isTranslatable: boolean;
  metadataLabel: string | null;
  prefix: string;
  sourceText: string;
  translatedText: string;
  status: LineTranslationStatus;
  errorMessage?: string;
}

const SRT_TIMESTAMP_REGEX =
  /^\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}.*$/;
const VTT_SHORT_TIMESTAMP_REGEX =
  /^\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}[,.]\d{3}.*$/;
const PURE_NUMBER_REGEX = /^\d+$/;
const MARKDOWN_PREFIX_REGEX = /^(\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+|>\s+))(.*)$/;

export const ALLOWED_DOCUMENT_EXTENSIONS = [".txt", ".md", ".srt", ".vtt"] as const;
export const MAX_DOCUMENT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export function isAllowedDocumentFile(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return ALLOWED_DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Parses TXT, MD, SRT, and VTT files line by line while preserving UTF-8 BOM,
 * SRT/VTT timestamps, cue indices, WEBVTT headers, Markdown prefixes, and fenced code blocks.
 */
export function parseDocumentLines(content: string): DocumentLineItem[] {
  if (!content) return [];
  const rawLines = content.replace(/\r\n/g, "\n").split("\n");
  const items: DocumentLineItem[] = [];
  let insideCodeBlock = false;

  for (let i = 0; i < rawLines.length; i++) {
    const rawOriginal = rawLines[i] ?? "";
    const lineNumber = i + 1;
    const raw = i === 0 ? rawOriginal.replace(/^\uFEFF/, "") : rawOriginal;
    const trimmed = raw.trim();

    if (trimmed.startsWith("```")) {
      insideCodeBlock = !insideCodeBlock;
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "KOD BLOĞU",
        prefix: "",
        sourceText: raw,
        translatedText: raw,
        status: "skipped",
      });
      continue;
    }

    if (insideCodeBlock) {
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "KOD SATIRI",
        prefix: "",
        sourceText: raw,
        translatedText: raw,
        status: "skipped",
      });
      continue;
    }

    if (trimmed.length === 0) {
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "BOŞ SATIR",
        prefix: "",
        sourceText: "",
        translatedText: "",
        status: "skipped",
      });
      continue;
    }

    if (trimmed.toUpperCase() === "WEBVTT") {
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "VTT BAŞLIK",
        prefix: "",
        sourceText: trimmed,
        translatedText: trimmed,
        status: "skipped",
      });
      continue;
    }

    if (SRT_TIMESTAMP_REGEX.test(trimmed) || VTT_SHORT_TIMESTAMP_REGEX.test(trimmed)) {
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "ZAMAN DAMGASI",
        prefix: "",
        sourceText: trimmed,
        translatedText: trimmed,
        status: "skipped",
      });
      continue;
    }

    if (PURE_NUMBER_REGEX.test(trimmed)) {
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: false,
        metadataLabel: "SIRA NO",
        prefix: "",
        sourceText: trimmed,
        translatedText: trimmed,
        status: "skipped",
      });
      continue;
    }

    const mdMatch = MARKDOWN_PREFIX_REGEX.exec(raw);
    if (mdMatch) {
      const prefix = mdMatch[1] ?? "";
      const body = (mdMatch[2] ?? "").trim();
      const translatable = body.length > 0;
      items.push({
        lineNumber,
        rawLine: raw,
        isTranslatable: translatable,
        metadataLabel: prefix.trim(),
        prefix,
        sourceText: translatable ? body : raw,
        translatedText: translatable ? "" : raw,
        status: translatable ? "idle" : "skipped",
      });
      continue;
    }

    items.push({
      lineNumber,
      rawLine: raw,
      isTranslatable: true,
      metadataLabel: null,
      prefix: "",
      sourceText: trimmed,
      translatedText: "",
      status: "idle",
    });
  }

  return items;
}

/**
 * Reconstructs translated document preserving timestamps, Markdown prefixes,
 * blank lines, and fenced code blocks.
 */
export function buildExportContent(lines: readonly DocumentLineItem[], bilingual: boolean): string {
  const out: string[] = [];

  for (const item of lines) {
    if (!item.isTranslatable) {
      out.push(item.rawLine);
      continue;
    }
    const translated = item.translatedText.trim().length > 0 ? item.translatedText : item.sourceText;
    if (bilingual) {
      out.push(`[#${item.lineNumber}] ${item.prefix}${item.sourceText}`);
      out.push(`   -> ${item.prefix}${translated}`);
      out.push("");
    } else {
      out.push(`${item.prefix}${translated}`);
    }
  }

  return out.join("\n").trimEnd();
}
