import assert from "node:assert/strict";
import test from "node:test";
import {
  chunkText,
  detectLanguage,
  liftCaptions,
  maskFences,
  protectTerms,
  restoreFences,
  restoreTerms,
} from "./text.ts";
import { isSupportedLanguage } from "./languages.ts";

test("supported language table rejects auto and accepts tr/en", () => {
  assert.equal(isSupportedLanguage("tr"), true);
  assert.equal(isSupportedLanguage("en"), true);
  assert.equal(isSupportedLanguage("auto"), false);
  assert.equal(isSupportedLanguage(""), false);
});

test("empty and short text is not a confident detection", () => {
  assert.deepEqual(detectLanguage("   "), { code: null, confident: false });
  assert.equal(detectLanguage("hi").confident, false);
});

test("turkish letters and english function words detect", () => {
  assert.equal(detectLanguage("Bugün hava çok güzel ve deniz sakindi.").code, "tr");
  const en = detectLanguage("This is the text that you asked for with the details.");
  assert.equal(en.code, "en");
  assert.equal(en.confident, true);
});

test("chunking keeps line boundaries and unicode", () => {
  const text = "Satır bir ğüşıöç\nSatır iki\n\n" + "木".repeat(20);
  const chunks = chunkText(text, 18);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(""), text);
});

test("glossary placeholders round-trip and report corruption", () => {
  const protectedText = protectTerms(
    "Qelixa is a studio in the city.",
    [
      {
        sourceTerm: "Qelixa",
        targetTerm: "Qelixa",
        sourceLang: "en",
        targetLang: "tr",
      },
    ],
    "en",
    "tr",
  );
  assert.match(protectedText.text, /⟦G0⟧/);
  const restored = restoreTerms(
    protectedText.text.replace("studio", "stüdyo"),
    protectedText.hits,
  );
  assert.equal(restored.intact, true);
  assert.match(restored.text, /Qelixa/);
  const broken = restoreTerms("stüdyo only", protectedText.hits);
  assert.equal(broken.intact, false);
});

test("srt timestamps stay put", () => {
  const srt = "1\n00:00:01,000 --> 00:00:03,000\nHello world\n\n2\n00:00:04,000 --> 00:00:05,000\nSecond line\n";
  const lifted = liftCaptions(srt, "srt");
  assert.equal(lifted.payload, "Hello world\nSecond line");
  const applied = lifted.apply("Merhaba dünya\nİkinci satır");
  assert.equal(applied.intact, true);
  assert.match(applied.text, /00:00:01,000 --> 00:00:03,000/);
  assert.match(applied.text, /Merhaba dünya/);
  assert.equal(lifted.apply("only one").intact, false);
});

test("vtt header is not translated", () => {
  const vtt = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nGood night\n";
  const lifted = liftCaptions(vtt, "vtt");
  assert.equal(lifted.payload, "Good night");
  const applied = lifted.apply("İyi geceler");
  assert.equal(applied.intact, true);
  assert.match(applied.text, /^WEBVTT/);
  assert.match(applied.text, /00:00:00.000 --> 00:00:02.000/);
});

test("markdown fences are masked", () => {
  const source = "Hello\n```\nconst x = 1\n```\nBye";
  const masked = maskFences(source);
  assert.match(masked.text, /⟦C0⟧/);
  assert.doesNotMatch(masked.text, /const x/);
  const back = restoreFences(masked.text.replace("Hello", "Merhaba").replace("Bye", "Hoşça"), masked.fences);
  assert.equal(back.intact, true);
  assert.match(back.text, /const x = 1/);
  assert.equal(restoreFences("no token", masked.fences).intact, false);
});
