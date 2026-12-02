import assert from "node:assert/strict";
import test from "node:test";
import { runTranslation } from "./pipeline.ts";
import { parseWorkerPayload, workerErrorCode } from "./worker-parse.ts";

test("empty text is rejected before any call", async () => {
  let calls = 0;
  const result = await runTranslation({
    text: "   ",
    sourceLanguage: "en",
    targetLanguage: "tr",
    glossary: [],
    kind: "plain",
    call: async () => {
      calls += 1;
      return {
        ok: true,
        data: { translatedText: "x", sourceLanguage: "en", targetLanguage: "tr", model: "test" },
      };
    },
  });
  assert.equal(result.ok, false);
  assert.equal(calls, 0);
});

test("same language skips the model and is not saved as a translation", async () => {
  const result = await runTranslation({
    text: "Merhaba",
    sourceLanguage: "tr",
    targetLanguage: "tr",
    glossary: [],
    kind: "plain",
    call: async () => {
      throw new Error("should not call");
    },
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.text, "Merhaba");
    assert.equal(result.save, false);
    assert.equal(result.model, "identity");
  }
});

test("cancelled chunk does not count as success", async () => {
  const flag = { cancelled: false };
  const result = await runTranslation({
    text: `${"a".repeat(1500)}\n${"b".repeat(1500)}`,
    sourceLanguage: "en",
    targetLanguage: "tr",
    glossary: [],
    kind: "plain",
    cancelled: () => flag.cancelled,
    call: async () => {
      flag.cancelled = true;
      return {
        ok: true,
        data: { translatedText: "x", sourceLanguage: "en", targetLanguage: "tr", model: "test" },
      };
    },
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, "CANCELLED");
});

test("worker payload parser and status map", () => {
  assert.equal(parseWorkerPayload({ data: { translated_text: "Merhaba" } }), "Merhaba");
  assert.equal(parseWorkerPayload({ translatedText: "Hi" }), "Hi");
  assert.equal(parseWorkerPayload({ ok: false }), null);
  assert.equal(parseWorkerPayload("nope"), null);
  assert.equal(workerErrorCode(429), "RATE_LIMITED");
  assert.equal(workerErrorCode(500), "UPSTREAM");
  assert.equal(workerErrorCode(422), "UNSUPPORTED_LANGUAGE");
});
