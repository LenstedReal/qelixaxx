import { describe, expect, it } from "vitest";
import {
  parseWorkerTranslationPayload,
  translateViaCloudflareWorker,
} from "@/lib/cloudflare/workerAdapter";

describe("Cloudflare Worker M2M100 adapter (injected mock fetch)", () => {
  it("returns CONFIG_MISSING when worker URL is not configured", async () => {
    const res = await translateViaCloudflareWorker(
      { text: "Hello", sourceLanguage: "en", targetLanguage: "tr" },
      { workerBaseUrl: "" }
    );
    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) {
      expect(res.body.error.code).toBe("CONFIG_MISSING");
    }
  });

  it("short-circuits when sourceLanguage equals targetLanguage without network call", async () => {
    let called = false;
    const res = await translateViaCloudflareWorker(
      { text: "Merhaba", sourceLanguage: "tr", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        fetchImpl: async () => {
          called = true;
          throw new Error("Should not call fetch");
        },
      }
    );
    expect(called).toBe(false);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    if (res.body.ok) {
      expect(res.body.data.translatedText).toBe("Merhaba");
      expect(res.body.data.unchanged).toBe(true);
    }
  });

  it("parses normalized Worker payload and forwards X-Qelixa-Secret header", async () => {
    let receivedSecret: string | null = null;
    const res = await translateViaCloudflareWorker(
      { text: "Hello world", sourceLanguage: "en", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        sharedSecret: "test-secret-123",
        fetchImpl: async (_url, init) => {
          const headers = init?.headers as Record<string, string>;
          receivedSecret = headers["X-Qelixa-Secret"] ?? null;
          return new Response(
            JSON.stringify({
              ok: true,
              data: {
                translated_text: "Merhaba dünya",
                source_language: "en",
                target_language: "tr",
                model: "@cf/meta/m2m100-1.2b",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        },
      }
    );

    expect(receivedSecret).toBe("test-secret-123");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    if (res.body.ok) {
      expect(res.body.data.translatedText).toBe("Merhaba dünya");
      expect(res.body.data.model).toBe("@cf/meta/m2m100-1.2b");
    }
  });

  it("maps upstream 429, 500, malformed JSON, and AbortError timeout cleanly", async () => {
    const rateLimited = await translateViaCloudflareWorker(
      { text: "Hello", sourceLanguage: "en", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        fetchImpl: async () => new Response("Too Many Requests", { status: 429 }),
      }
    );
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.body.ok).toBe(false);
    if (!rateLimited.body.ok) expect(rateLimited.body.error.code).toBe("RATE_LIMITED");

    const serverErr = await translateViaCloudflareWorker(
      { text: "Hello", sourceLanguage: "en", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        fetchImpl: async () => new Response("Internal Error", { status: 500 }),
      }
    );
    expect(serverErr.status).toBe(502);
    if (!serverErr.body.ok) expect(serverErr.body.error.code).toBe("UPSTREAM_ERROR");

    const malformed = await translateViaCloudflareWorker(
      { text: "Hello", sourceLanguage: "en", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        fetchImpl: async () => new Response("not-json", { status: 200 }),
      }
    );
    expect(malformed.status).toBe(502);
    if (!malformed.body.ok) expect(malformed.body.error.code).toBe("MALFORMED_UPSTREAM");

    const timedOut = await translateViaCloudflareWorker(
      { text: "Hello", sourceLanguage: "en", targetLanguage: "tr" },
      {
        workerBaseUrl: "https://worker.example.invalid",
        fetchImpl: async () => {
          const e = new Error("Timeout");
          e.name = "AbortError";
          throw e;
        },
      }
    );
    expect(timedOut.status).toBe(504);
    if (!timedOut.body.ok) expect(timedOut.body.error.code).toBe("TIMEOUT");
  });

  it("extracts raw Workers AI M2M100 payloads safely", () => {
    expect(parseWorkerTranslationPayload({ translated_text: "Merhaba" })).toBe("Merhaba");
    expect(parseWorkerTranslationPayload({ result: { translated_text: "Selam" } })).toBe("Selam");
    expect(parseWorkerTranslationPayload({ unexpected: true })).toBeNull();
  });
});
