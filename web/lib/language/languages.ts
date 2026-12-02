export interface LanguageOption {
  /** ISO 639-1 language code verified for @cf/meta/m2m100-1.2b */
  readonly code: string;
  readonly nameTr: string;
  readonly nameEn: string;
  readonly nativeName: string;
  readonly localeTag: string;
  readonly rtl?: boolean;
}

export const M2M100_MODEL_ID = "@cf/meta/m2m100-1.2b" as const;

/**
 * Validated language table for Meta M2M100 1.2B on Cloudflare Workers AI.
 * Only codes explicitly supported by M2M100 are listed.
 * Do not add "auto" here — M2M100 requires an explicit source_lang.
 */
export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: "tr", nameTr: "Türkçe", nameEn: "Turkish", nativeName: "Türkçe", localeTag: "tr-TR" },
  { code: "en", nameTr: "İngilizce", nameEn: "English", nativeName: "English", localeTag: "en-US" },
  { code: "de", nameTr: "Almanca", nameEn: "German", nativeName: "Deutsch", localeTag: "de-DE" },
  { code: "fr", nameTr: "Fransızca", nameEn: "French", nativeName: "Français", localeTag: "fr-FR" },
  { code: "es", nameTr: "İspanyolca", nameEn: "Spanish", nativeName: "Español", localeTag: "es-ES" },
  { code: "ar", nameTr: "Arapça", nameEn: "Arabic", nativeName: "العربية", localeTag: "ar-SA", rtl: true },
  { code: "ru", nameTr: "Rusça", nameEn: "Russian", nativeName: "Русский", localeTag: "ru-RU" },
  { code: "ja", nameTr: "Japonca", nameEn: "Japanese", nativeName: "日本語", localeTag: "ja-JP" },
  { code: "zh", nameTr: "Çince", nameEn: "Chinese", nativeName: "中文", localeTag: "zh-CN" },
  { code: "it", nameTr: "İtalyanca", nameEn: "Italian", nativeName: "Italiano", localeTag: "it-IT" },
  { code: "pt", nameTr: "Portekizce", nameEn: "Portuguese", nativeName: "Português", localeTag: "pt-PT" },
  { code: "ko", nameTr: "Korece", nameEn: "Korean", nativeName: "한국어", localeTag: "ko-KR" },
  { code: "nl", nameTr: "Felemenkçe", nameEn: "Dutch", nativeName: "Nederlands", localeTag: "nl-NL" },
  { code: "az", nameTr: "Azerbaycan Türkçesi", nameEn: "Azerbaijani", nativeName: "Azərbaycan", localeTag: "az-AZ" },
  { code: "pl", nameTr: "Lehçe", nameEn: "Polish", nativeName: "Polski", localeTag: "pl-PL" },
  { code: "uk", nameTr: "Ukraynaca", nameEn: "Ukrainian", nativeName: "Українська", localeTag: "uk-UA" },
  { code: "el", nameTr: "Yunanca", nameEn: "Greek", nativeName: "Ελληνικά", localeTag: "el-GR" },
  { code: "sv", nameTr: "İsveççe", nameEn: "Swedish", nativeName: "Svenska", localeTag: "sv-SE" },
  { code: "hi", nameTr: "Hintçe", nameEn: "Hindi", nativeName: "हिन्दी", localeTag: "hi-IN" },
  { code: "fa", nameTr: "Farsça", nameEn: "Persian", nativeName: "فارسی", localeTag: "fa-IR", rtl: true },
] as const;

const LANGUAGE_MAP = new Map<string, LanguageOption>(
  SUPPORTED_LANGUAGES.map((lang) => [lang.code.toLowerCase(), lang])
);

export function normalizeLanguageCode(code: string): string {
  return code.trim().toLowerCase();
}

export function isSupportedLanguage(code: string): boolean {
  return LANGUAGE_MAP.has(normalizeLanguageCode(code));
}

export function getLanguageByCode(code: string): LanguageOption | undefined {
  return LANGUAGE_MAP.get(normalizeLanguageCode(code));
}

export function getLanguageLabelTr(code: string): string {
  if (normalizeLanguageCode(code) === "auto") {
    return "Otomatik Algıla (Yerel)";
  }
  return getLanguageByCode(code)?.nameTr ?? code.toUpperCase();
}
