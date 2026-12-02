export const TEXT_LIMIT = 4000;
export const CHUNK_LIMIT = 1400;

export type Language = {
  code: string;
  name: string;
  en: string;
  bcp47: string;
};

/** ISO codes accepted by the translator. M2M100-style codes; source is never omitted. */
export const LANGUAGES: Language[] = [
  { code: "tr", name: "Türkçe", en: "Turkish", bcp47: "tr-TR" },
  { code: "en", name: "İngilizce", en: "English", bcp47: "en-US" },
  { code: "de", name: "Almanca", en: "German", bcp47: "de-DE" },
  { code: "fr", name: "Fransızca", en: "French", bcp47: "fr-FR" },
  { code: "es", name: "İspanyolca", en: "Spanish", bcp47: "es-ES" },
  { code: "it", name: "İtalyanca", en: "Italian", bcp47: "it-IT" },
  { code: "pt", name: "Portekizce", en: "Portuguese", bcp47: "pt-PT" },
  { code: "nl", name: "Felemenkçe", en: "Dutch", bcp47: "nl-NL" },
  { code: "pl", name: "Lehçe", en: "Polish", bcp47: "pl-PL" },
  { code: "ru", name: "Rusça", en: "Russian", bcp47: "ru-RU" },
  { code: "uk", name: "Ukraynaca", en: "Ukrainian", bcp47: "uk-UA" },
  { code: "ar", name: "Arapça", en: "Arabic", bcp47: "ar" },
  { code: "fa", name: "Farsça", en: "Persian", bcp47: "fa-IR" },
  { code: "he", name: "İbranice", en: "Hebrew", bcp47: "he-IL" },
  { code: "hi", name: "Hintçe", en: "Hindi", bcp47: "hi-IN" },
  { code: "zh", name: "Çince", en: "Chinese", bcp47: "zh-CN" },
  { code: "ja", name: "Japonca", en: "Japanese", bcp47: "ja-JP" },
  { code: "ko", name: "Korece", en: "Korean", bcp47: "ko-KR" },
  { code: "id", name: "Endonezce", en: "Indonesian", bcp47: "id-ID" },
  { code: "vi", name: "Vietnamca", en: "Vietnamese", bcp47: "vi-VN" },
  { code: "th", name: "Tayca", en: "Thai", bcp47: "th-TH" },
  { code: "sv", name: "İsveççe", en: "Swedish", bcp47: "sv-SE" },
  { code: "el", name: "Yunanca", en: "Greek", bcp47: "el-GR" },
  { code: "ro", name: "Rumence", en: "Romanian", bcp47: "ro-RO" },
  { code: "cs", name: "Çekçe", en: "Czech", bcp47: "cs-CZ" },
  { code: "hu", name: "Macarca", en: "Hungarian", bcp47: "hu-HU" },
  { code: "bg", name: "Bulgarca", en: "Bulgarian", bcp47: "bg-BG" },
  { code: "az", name: "Azerbaycanca", en: "Azerbaijani", bcp47: "az-AZ" },
];

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

export function isSupportedLanguage(code: string): boolean {
  return byCode.has(code);
}

export function languageByCode(code: string): Language | undefined {
  return byCode.get(code);
}

export function languageLabel(code: string, ui: "tr" | "en"): string {
  const lang = byCode.get(code);
  if (!lang) return code;
  return ui === "en" ? lang.en : lang.name;
}
