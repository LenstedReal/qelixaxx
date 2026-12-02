import { TEXT_LIMIT } from "./languages";
import {
  chunkText,
  detectLanguage,
  liftCaptions,
  maskFences,
  protectTerms,
  restoreFences,
  restoreTerms,
  type GlossaryHit,
} from "./text";

export type TranslateCallResult =
  | {
      ok: true;
      data: {
        translatedText: string;
        sourceLanguage: string;
        targetLanguage: string;
        model: string;
      };
    }
  | { ok: false; error: { code: string; message: string } };

export type GlossaryRow = {
  sourceTerm: string;
  targetTerm: string;
  sourceLang: string;
  targetLang: string;
};

export type RunInput = {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
  glossary: GlossaryRow[];
  kind: "plain" | "md" | "srt" | "vtt";
  call: (input: {
    text: string;
    sourceLanguage: string;
    targetLanguage: string;
  }) => Promise<TranslateCallResult>;
  cancelled?: () => boolean;
};

export type RunOutput =
  | {
      ok: true;
      text: string;
      model: string;
      sourceLanguage: string;
      targetLanguage: string;
      warning?: string;
      save: boolean;
    }
  | {
      ok: false;
      error: { code: string; message: string };
      partialText?: string;
    };

async function translateChunks(
  payload: string,
  source: string,
  target: string,
  call: RunInput["call"],
  cancelled?: () => boolean,
): Promise<{ ok: true; text: string; model: string } | { ok: false; error: { code: string; message: string }; partial?: string }> {
  const chunks = chunkText(payload);
  const out: string[] = [];
  let model = "";
  for (const chunk of chunks) {
    if (cancelled?.()) {
      return {
        ok: false,
        error: { code: "CANCELLED", message: "Çeviri iptal edildi." },
        partial: out.join(""),
      };
    }
    const result = await call({
      text: chunk,
      sourceLanguage: source,
      targetLanguage: target,
    });
    if (!result.ok) {
      return { ok: false, error: result.error, partial: out.join("") || undefined };
    }
    model = result.data.model;
    out.push(result.data.translatedText);
  }
  return { ok: true, text: out.join(""), model };
}

export async function runTranslation(input: RunInput): Promise<RunOutput> {
  const trimmed = input.text.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: { code: "EMPTY", message: "Çevrilecek metin yok." },
    };
  }
  if (trimmed.length > TEXT_LIMIT) {
    return {
      ok: false,
      error: {
        code: "TOO_LARGE",
        message: `Metin ${TEXT_LIMIT} karakteri aşıyor.`,
      },
    };
  }

  let source = input.sourceLanguage;
  if (source === "auto") {
    const detected = detectLanguage(trimmed);
    if (!detected.code || !detected.confident) {
      return {
        ok: false,
        error: {
          code: "NEED_SOURCE",
          message: "Kaynak dil net değil. Listeden bir dil seçin.",
        },
      };
    }
    source = detected.code;
  }

  if (source === input.targetLanguage) {
    return {
      ok: true,
      text: input.text.trim(),
      model: "identity",
      sourceLanguage: source,
      targetLanguage: input.targetLanguage,
      warning: "Kaynak ve hedef dil aynı. Metin olduğu gibi bırakıldı.",
      save: false,
    };
  }

  let working = input.text;
  let captionApply: ((translated: string) => { text: string; intact: boolean }) | null = null;
  if (input.kind === "srt" || input.kind === "vtt") {
    const lifted = liftCaptions(input.text, input.kind);
    if (!lifted.payload.trim()) {
      return {
        ok: false,
        error: { code: "EMPTY", message: "Dosyada çevrilecek satır yok." },
      };
    }
    working = lifted.payload;
    captionApply = lifted.apply;
  }

  const fenced = input.kind === "md" || input.kind === "plain" ? maskFences(working) : { text: working, fences: [] as string[] };
  working = fenced.text;
  const protectedTerms = protectTerms(working, input.glossary, source, input.targetLanguage);
  working = protectedTerms.text;

  const translated = await translateChunks(
    working,
    source,
    input.targetLanguage,
    input.call,
    input.cancelled,
  );
  if (!translated.ok) {
    return {
      ok: false,
      error: translated.error,
      partialText: translated.partial,
    };
  }

  const warnings: string[] = [];
  let text = translated.text;
  const terms = restoreTerms(text, protectedTerms.hits);
  text = terms.text;
  if (!terms.intact) {
    warnings.push("Sözlük terimleri model tarafından bozuldu. Sonuç geçmişe yazılmadı.");
  }
  const fences = restoreFences(text, fenced.fences);
  text = fences.text;
  if (!fences.intact) {
    warnings.push("Kod bloğu yer tutucusu bozuldu. Sonuç geçmişe yazılmadı.");
  }
  if (captionApply) {
    const applied = captionApply(text);
    if (!applied.intact) {
      return {
        ok: false,
        error: {
          code: "CAPTION",
          message: "Altyazı satır sayısı değişti. Zaman damgaları korunamadığı için sonuç kaydedilmedi.",
        },
        partialText: translated.text,
      };
    }
    text = applied.text;
  }

  const save = terms.intact && fences.intact;
  return {
    ok: true,
    text,
    model: translated.model,
    sourceLanguage: source,
    targetLanguage: input.targetLanguage,
    warning: warnings.length ? warnings.join(" ") : undefined,
    save,
  };
}

export function glossaryHitsIntact(text: string, hits: GlossaryHit[]): boolean {
  return restoreTerms(text, hits).intact;
}
