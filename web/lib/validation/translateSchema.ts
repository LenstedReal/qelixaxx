import { z } from "zod";
import { isSupportedLanguage, M2M100_MODEL_ID, normalizeLanguageCode } from "@/lib/language/languages";

export const DEFAULT_MAX_TRANSLATION_CHARS = 4000;

export type TranslationErrorCode =
  | "INVALID_REQUEST"
  | "EMPTY_TEXT"
  | "TEXT_TOO_LONG"
  | "UNSUPPORTED_LANGUAGE"
  | "SOURCE_LANGUAGE_REQUIRED"
  | "CONFIG_MISSING"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "UPSTREAM_ERROR"
  | "TIMEOUT"
  | "MALFORMED_UPSTREAM"
  | "NETWORK_ERROR"
  | "CANCELLED";

export interface TranslateSuccessResponse {
  ok: true;
  data: {
    translatedText: string;
    sourceLanguage: string;
    targetLanguage: string;
    model: typeof M2M100_MODEL_ID;
    unchanged?: boolean;
  };
}

export interface TranslateErrorResponse {
  ok: false;
  error: {
    code: TranslationErrorCode;
    message: string;
    retryable?: boolean;
  };
}

export type TranslateApiResponse = TranslateSuccessResponse | TranslateErrorResponse;

export function createTranslateRequestSchema(maxChars: number = DEFAULT_MAX_TRANSLATION_CHARS) {
  return z.object({
    text: z
      .string({ required_error: "Çevrilecek metin gereklidir." })
      .transform((val) => val.trim())
      .refine((val) => val.length > 0, {
        message: "Çevrilecek metin boş olamaz.",
      })
      .refine((val) => val.length <= maxChars, {
        message: `Metin en fazla ${maxChars} karakter olabilir.`,
      }),
    sourceLanguage: z
      .string({ required_error: "Kaynak dil gereklidir." })
      .transform(normalizeLanguageCode)
      .refine((code) => code !== "auto" && code.length > 0, {
        message: "M2M100 modeli için kaynak dil açıkça belirtilmelidir.",
      })
      .refine(isSupportedLanguage, {
        message: "Desteklenmeyen kaynak dil kodu.",
      }),
    targetLanguage: z
      .string({ required_error: "Hedef dil gereklidir." })
      .transform(normalizeLanguageCode)
      .refine(isSupportedLanguage, {
        message: "Desteklenmeyen hedef dil kodu.",
      }),
  });
}

export type ValidatedTranslateRequest = z.infer<ReturnType<typeof createTranslateRequestSchema>>;
