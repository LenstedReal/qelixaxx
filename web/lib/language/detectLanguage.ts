import { isSupportedLanguage } from "./languages";

export interface DetectionResult {
  language: string | null;
  confidence: "high" | "medium" | "low";
  reason: string;
}

const SCRIPT_PATTERNS: ReadonlyArray<{ code: string; regex: RegExp; minRatio: number }> = [
  { code: "ko", regex: /[\uAC00-\uD7AF\u1100-\u11FF]/g, minRatio: 0.2 },
  { code: "ja", regex: /[\u3040-\u309F\u30A0-\u30FF]/g, minRatio: 0.12 },
  { code: "zh", regex: /[\u4E00-\u9FFF]/g, minRatio: 0.25 },
  { code: "el", regex: /[\u0370-\u03FF]/g, minRatio: 0.2 },
  { code: "hi", regex: /[\u0900-\u097F]/g, minRatio: 0.2 },
  { code: "fa", regex: /[\u067E\u0686\u0698\u06AF\u06CC\u06A9]/g, minRatio: 0.04 },
  { code: "ar", regex: /[\u0600-\u06FF]/g, minRatio: 0.2 },
  { code: "uk", regex: /[\u0404\u0406\u0407\u0490\u0454\u0456\u0457\u0491]/g, minRatio: 0.03 },
  { code: "ru", regex: /[\u0400-\u04FF]/g, minRatio: 0.2 },
];

const LATIN_MARKERS: Record<string, { chars?: RegExp; words: ReadonlySet<string> }> = {
  tr: {
    chars: /[ğĞşŞıİçÇöÖüÜ]/g,
    words: new Set([
      "ve", "bir", "bu", "için", "ile", "olarak", "daha", "çok", "değil",
      "ama", "fakat", "ancak", "olan", "gibi", "kadar", "sonra", "önce",
      "merhaba", "teşekkür", "nasıl", "çeviri", "uygulama", "belge", "sözlük",
    ]),
  },
  az: {
    chars: /[əƏ]/g,
    words: new Set(["və", "üçün", "ilə", "olan", "deyil", "salam", "necə"]),
  },
  en: {
    words: new Set([
      "the", "and", "is", "are", "was", "were", "have", "has", "with", "that",
      "this", "from", "for", "not", "you", "your", "hello", "world", "please",
      "translate", "language", "document", "about", "which", "their", "would",
    ]),
  },
  de: {
    chars: /[äÄöÖüÜß]/g,
    words: new Set([
      "der", "die", "das", "und", "ist", "nicht", "mit", "ein", "eine",
      "für", "auf", "den", "dem", "von", "sich", "auch", "hallo", "danke",
    ]),
  },
  fr: {
    chars: /[éèêëàâçùûôîïœæ]/gi,
    words: new Set([
      "le", "la", "les", "des", "est", "dans", "pour", "pas", "une",
      "avec", "que", "qui", "bonjour", "merci", "vous", "nous", "sur",
    ]),
  },
  es: {
    chars: /[ñÑ¿¡áéíóúÁÉÍÓÚ]/g,
    words: new Set([
      "el", "la", "los", "las", "que", "con", "por", "para", "una",
      "como", "pero", "hola", "gracias", "está", "son", "este", "esta",
    ]),
  },
  it: {
    chars: /[àèéìòù]/gi,
    words: new Set([
      "il", "lo", "gli", "che", "non", "per", "con", "una", "sono",
      "ciao", "grazie", "della", "nella", "questo", "questa", "anche",
    ]),
  },
  pt: {
    chars: /[ãõçáéíóúâêô]/gi,
    words: new Set([
      "que", "não", "com", "uma", "para", "por", "mais", "como", "olá",
      "obrigado", "você", "está", "isso", "pelo", "pela", "dos", "das",
    ]),
  },
  nl: {
    words: new Set([
      "de", "het", "een", "van", "en", "in", "op", "dat", "niet", "voor",
      "met", "zijn", "voor", "hallo", "dank", "maar", "ook", "naar",
    ]),
  },
  pl: {
    chars: /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g,
    words: new Set(["jest", "nie", "się", "że", "jak", "ale", "dla", "cześć", "dziękuję"]),
  },
  sv: {
    chars: /[åÅäÄöÖ]/g,
    words: new Set(["och", "att", "det", "som", "för", "med", "inte", "hej", "tack"]),
  },
};

/**
 * Lightweight local language detector restricted to M2M100 supported languages.
 * Honest about uncertainty: returns null + low confidence on short or ambiguous inputs
 * so the UI asks the user to choose the source language explicitly.
 */
export function detectLocalLanguage(rawText: string): DetectionResult {
  const text = rawText.trim();
  if (!text) {
    return { language: null, confidence: "low", reason: "Boş metin algılanamadı." };
  }

  const lettersOnly = text.replace(/[\s\d\p{P}\p{S}]/gu, "");
  if (lettersOnly.length === 0) {
    return { language: null, confidence: "low", reason: "Yalnızca sayı veya noktalama işareti içeriyor." };
  }

  // 1. Check non-Latin scripts first (high reliability even on short strings)
  for (const script of SCRIPT_PATTERNS) {
    const matches = lettersOnly.match(script.regex);
    if (matches && matches.length / lettersOnly.length >= script.minRatio) {
      if (isSupportedLanguage(script.code)) {
        return {
          language: script.code,
          confidence: "high",
          reason: `Alfabe örüntüsü eşleşti (${script.code.toUpperCase()}).`,
        };
      }
    }
  }

  // 2. For Latin-script text, require minimum length to avoid false guesses
  if (lettersOnly.length < 10) {
    return {
      language: null,
      confidence: "low",
      reason: "Metin otomatik algılama için çok kısa; lütfen kaynak dili manuel seçin.",
    };
  }

  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  const scores: Array<{ code: string; score: number }> = [];

  for (const [code, profile] of Object.entries(LATIN_MARKERS)) {
    let score = 0;
    if (profile.chars) {
      const charMatches = text.match(profile.chars);
      if (charMatches) {
        // Distinctive diacritics carry strong signal (e.g., ğ, ş, ı, ß, ñ, ə)
        score += charMatches.length * 2.2;
      }
    }
    for (const token of tokens) {
      if (profile.words.has(token)) {
        score += 3;
      }
    }
    if (score > 0 && isSupportedLanguage(code)) {
      scores.push({ code, score });
    }
  }

  scores.sort((a, b) => b.score - a.score);
  const top = scores[0];
  const runnerUp = scores[1];

  if (!top || top.score < 3) {
    return {
      language: null,
      confidence: "low",
      reason: "Kaynak dil kesinleştirilemedi; lütfen kaynak dili seçin.",
    };
  }

  const margin = runnerUp ? top.score - runnerUp.score : top.score;
  if (margin < 2 && top.score < 8) {
    return {
      language: null,
      confidence: "low",
      reason: "Birden fazla dil olası görünüyor; lütfen kaynak dili manuel seçin.",
    };
  }

  return {
    language: top.code,
    confidence: top.score >= 9 && margin >= 4 ? "high" : "medium",
    reason: `Yerel dil algılayıcı tahmini (${top.code.toUpperCase()}).`,
  };
}
