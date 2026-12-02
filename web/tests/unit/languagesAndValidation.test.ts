import { describe, expect, it } from "vitest";
import { detectLocalLanguage } from "@/lib/language/detectLanguage";
import {
  isSupportedLanguage,
  M2M100_MODEL_ID,
  SUPPORTED_LANGUAGES,
} from "@/lib/language/languages";
import { createTranslateRequestSchema } from "@/lib/validation/translateSchema";

describe("Language table & request validation", () => {
  it("exposes only M2M100 model id and never includes 'auto' in supported languages", () => {
    expect(M2M100_MODEL_ID).toBe("@cf/meta/m2m100-1.2b");
    expect(isSupportedLanguage("tr")).toBe(true);
    expect(isSupportedLanguage("en")).toBe(true);
    expect(isSupportedLanguage("auto")).toBe(false);
    expect(isSupportedLanguage("xx-invalid")).toBe(false);
    expect(SUPPORTED_LANGUAGES.some((l) => l.code === "auto")).toBe(false);
  });

  it("rejects empty or whitespace-only text", () => {
    const schema = createTranslateRequestSchema(4000);
    const res = schema.safeParse({
      text: "    \n\t  ",
      sourceLanguage: "en",
      targetLanguage: "tr",
    });
    expect(res.success).toBe(false);
  });

  it("rejects text exceeding configured limit", () => {
    const schema = createTranslateRequestSchema(20);
    const res = schema.safeParse({
      text: "This sentence is longer than twenty characters.",
      sourceLanguage: "en",
      targetLanguage: "tr",
    });
    expect(res.success).toBe(false);
  });

  it("rejects 'auto' or unsupported language codes", () => {
    const schema = createTranslateRequestSchema(4000);
    expect(
      schema.safeParse({ text: "Hello", sourceLanguage: "auto", targetLanguage: "tr" }).success
    ).toBe(false);
    expect(
      schema.safeParse({ text: "Hello", sourceLanguage: "en", targetLanguage: "klingon" }).success
    ).toBe(false);
  });

  it("detects Turkish, Japanese, Arabic locally and stays honest on short ambiguous strings", () => {
    expect(
      detectLocalLanguage("Merhaba dünya, bugün hava çok güzel ve çeviri çalışıyor.").language
    ).toBe("tr");
    expect(detectLocalLanguage("こんにちは世界").language).toBe("ja");
    expect(detectLocalLanguage("مرحبا بالعالم").language).toBe("ar");

    const ambiguous = detectLocalLanguage("ok");
    expect(ambiguous.language).toBeNull();
    expect(ambiguous.confidence).toBe("low");
  });
});
