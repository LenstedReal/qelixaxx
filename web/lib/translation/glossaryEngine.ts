export interface GlossaryEntry {
  id: string;
  sourceTerm: string;
  targetTerm: string;
  sourceLang: string;
  targetLang: string;
  category: "word" | "phrase" | "translation";
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface PlaceholderSubstitution {
  maskedText: string;
  tokens: Array<{
    placeholder: string;
    sourceTerm: string;
    targetTerm: string;
  }>;
}

export interface PlaceholderRestoreResult {
  restoredText: string;
  integrityOk: boolean;
  missingTokens: string[];
  appliedTerms: Array<{ sourceTerm: string; targetTerm: string }>;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Replaces matching glossary terms with structured placeholders before sending
 * text to M2M100. Longer terms are replaced first to avoid partial collisions.
 */
export function applyGlossaryPlaceholders(
  text: string,
  entries: readonly GlossaryEntry[],
  sourceLang: string,
  targetLang: string
): PlaceholderSubstitution {
  const matching = entries
    .filter(
      (e) =>
        e.sourceLang.toLowerCase() === sourceLang.toLowerCase() &&
        e.targetLang.toLowerCase() === targetLang.toLowerCase() &&
        e.sourceTerm.trim().length > 0 &&
        e.targetTerm.trim().length > 0
    )
    .sort((a, b) => b.sourceTerm.length - a.sourceTerm.length);

  let maskedText = text;
  const tokens: PlaceholderSubstitution["tokens"] = [];

  for (const entry of matching) {
    const escaped = escapeRegExp(entry.sourceTerm.trim());
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "giu");
    if (pattern.test(maskedText)) {
      const placeholder = `QXT${tokens.length}X`;
      maskedText = maskedText.replace(pattern, placeholder);
      tokens.push({
        placeholder,
        sourceTerm: entry.sourceTerm.trim(),
        targetTerm: entry.targetTerm.trim(),
      });
    }
  }

  return { maskedText, tokens };
}

/**
 * Restores glossary placeholders after M2M100 returns translated output.
 * Performs a strict integrity check: if the model altered or dropped any token,
 * integrityOk is set to false so the UI warns the user instead of silently saving corrupted text.
 */
export function restoreGlossaryPlaceholders(
  translatedText: string,
  tokens: PlaceholderSubstitution["tokens"]
): PlaceholderRestoreResult {
  if (tokens.length === 0) {
    return {
      restoredText: translatedText,
      integrityOk: true,
      missingTokens: [],
      appliedTerms: [],
    };
  }

  let restoredText = translatedText;
  const missingTokens: string[] = [];
  const appliedTerms: Array<{ sourceTerm: string; targetTerm: string }> = [];

  for (const token of tokens) {
    const tokenRegex = new RegExp(escapeRegExp(token.placeholder), "g");
    if (!tokenRegex.test(restoredText)) {
      missingTokens.push(token.sourceTerm);
      continue;
    }
    restoredText = restoredText.replace(tokenRegex, token.targetTerm);
    appliedTerms.push({
      sourceTerm: token.sourceTerm,
      targetTerm: token.targetTerm,
    });
  }

  return {
    restoredText,
    integrityOk: missingTokens.length === 0,
    missingTokens,
    appliedTerms,
  };
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
}

export function exportGlossaryToCsv(entries: readonly GlossaryEntry[]): string {
  const header = "sourceTerm,targetTerm,sourceLang,targetLang,category,note";
  const rows = entries.map((e) =>
    [
      escapeCsvCell(e.sourceTerm),
      escapeCsvCell(e.targetTerm),
      escapeCsvCell(e.sourceLang),
      escapeCsvCell(e.targetLang),
      escapeCsvCell(e.category),
      escapeCsvCell(e.note),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseGlossaryCsv(
  csvText: string,
  defaultSourceLang = "en",
  defaultTargetLang = "tr"
): Array<Omit<GlossaryEntry, "id" | "createdAt" | "updatedAt">> {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const startIndex = lines[0]?.toLowerCase().includes("sourceterm") ? 1 : 0;
  const parsed: Array<Omit<GlossaryEntry, "id" | "createdAt" | "updatedAt">> = [];

  for (let i = startIndex; i < lines.length; i++) {
    const row = parseCsvRow(lines[i] ?? "");
    const sourceTerm = row[0] ?? "";
    const targetTerm = row[1] ?? "";
    if (!sourceTerm || !targetTerm) continue;

    const rawCat = (row[4] ?? "word").toLowerCase();
    const category: GlossaryEntry["category"] =
      rawCat === "phrase" || rawCat === "translation" ? rawCat : "word";

    parsed.push({
      sourceTerm,
      targetTerm,
      sourceLang: (row[2] || defaultSourceLang).toLowerCase(),
      targetLang: (row[3] || defaultTargetLang).toLowerCase(),
      category,
      note: row[5] ?? "",
    });
  }

  return parsed;
}
