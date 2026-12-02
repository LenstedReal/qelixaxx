import { createServerFn } from "@tanstack/react-start";
import { isSupportedLanguage, languageByCode, TEXT_LIMIT } from "./languages";
import { parseWorkerPayload, workerErrorCode } from "./worker-parse";

export type TranslateOk = {
  ok: true;
  data: {
    translatedText: string;
    sourceLanguage: string;
    targetLanguage: string;
    model: string;
  };
};

export type TranslateErr = {
  ok: false;
  error: { code: string; message: string };
};

export type TranslateResponse = TranslateOk | TranslateErr;

export type EngineStatus = {
  engine: "m2m100" | "grok" | "none";
  ready: boolean;
};

const MESSAGES: Record<string, string> = {
  EMPTY: "Çevrilecek metin yok.",
  TOO_LARGE: `Metin ${TEXT_LIMIT} karakter sınırını aşıyor.`,
  UNSUPPORTED_LANGUAGE: "Bu dil çifti desteklenmiyor.",
  CONFIG_MISSING: "Çeviri motoru yapılandırılmadı.",
  RATE_LIMITED: "İstek sınırına ulaşıldı. Bir süre sonra yeniden deneyin.",
  TIMEOUT: "Çeviri zaman aşımına uğradı. Yeniden deneyin.",
  UPSTREAM: "Çeviri servisi yanıt vermedi. Yeniden deneyin.",
  AUTH: "Çeviri servisi kimlik doğrulamasını reddetti.",
  BAD_RESPONSE: "Çeviri servisi beklenmeyen bir yanıt döndürdü.",
};

function fail(code: string, message?: string): TranslateErr {
  return { ok: false, error: { code, message: message ?? MESSAGES[code] ?? MESSAGES.UPSTREAM } };
}

function validate(input: {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}): { text: string; sourceLanguage: string; targetLanguage: string } | TranslateErr {
  const text = input.text?.trim?.() ?? "";
  if (!text) return fail("EMPTY");
  if (text.length > TEXT_LIMIT) return fail("TOO_LARGE");
  if (!isSupportedLanguage(input.sourceLanguage) || !isSupportedLanguage(input.targetLanguage)) {
    return fail("UNSUPPORTED_LANGUAGE");
  }
  return {
    text,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
  };
}

async function callWorker(
  url: string,
  secret: string | undefined,
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
): Promise<TranslateResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers["x-qelixa-secret"] = secret;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        source_language: sourceLanguage,
        target_language: targetLanguage,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") return fail("TIMEOUT");
    return fail("UPSTREAM");
  }
  if (!response.ok) return fail(workerErrorCode(response.status));
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return fail("BAD_RESPONSE");
  }
  const translatedText = parseWorkerPayload(body);
  if (!translatedText) return fail("BAD_RESPONSE");
  return {
    ok: true,
    data: {
      translatedText,
      sourceLanguage,
      targetLanguage,
      model: "@cf/meta/m2m100-1.2b",
    },
  };
}

function stripWrappers(value: string): string {
  let text = value.trim();
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("“") && text.endsWith("”"))
  ) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

async function callCloudflareApi(
  accountId: string,
  apiToken: string,
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
): Promise<TranslateResponse> {
  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/meta/m2m100-1.2b`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          text,
          source_lang: sourceLanguage,
          target_lang: targetLanguage,
        }),
        signal: AbortSignal.timeout(20000),
      },
    );
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") return fail("TIMEOUT");
    return fail("UPSTREAM");
  }

  if (!response.ok) return fail(workerErrorCode(response.status));

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return fail("BAD_RESPONSE");
  }

  const translatedText = parseWorkerPayload(body);
  if (!translatedText) return fail("BAD_RESPONSE");

  return {
    ok: true,
    data: {
      translatedText,
      sourceLanguage,
      targetLanguage,
      model: "@cf/meta/m2m100-1.2b",
    },
  };
}

async function callGrok(
  apiKey: string,
  text: string,
  sourceLanguage: string,
  targetLanguage: string,
): Promise<TranslateResponse> {
  const source = languageByCode(sourceLanguage);
  const target = languageByCode(targetLanguage);
  let response: Response;
  try {
    response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.1,
        max_tokens: 1800,
        messages: [
          {
            role: "system",
            content:
              "You are a translation engine, not a chatbot. Return only the translated text. Preserve line breaks. Preserve tokens like ⟦G0⟧ and ⟦C0⟧ exactly. Do not add quotes, labels, notes, or markdown fences.",
          },
          {
            role: "user",
            content: `Translate from ${source?.en ?? sourceLanguage} (${sourceLanguage}) to ${target?.en ?? targetLanguage} (${targetLanguage}).\n\n${text}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") return fail("TIMEOUT");
    return fail("UPSTREAM");
  }
  if (response.status === 429) return fail("RATE_LIMITED");
  if (!response.ok) return fail("UPSTREAM");
  let body: {
    choices?: { message?: { content?: string | { text?: string }[] } }[];
  };
  try {
    body = (await response.json()) as typeof body;
  } catch {
    return fail("BAD_RESPONSE");
  }
  const content = body.choices?.[0]?.message?.content;
  const raw =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.map((part) => part.text ?? "").join("")
        : "";
  const translatedText = stripWrappers(raw);
  if (!translatedText) return fail("BAD_RESPONSE");
  return {
    ok: true,
    data: {
      translatedText,
      sourceLanguage,
      targetLanguage,
      model: "grok-4.5",
    },
  };
}

export const getEngineStatus = createServerFn({ method: "GET" }).handler(async (): Promise<EngineStatus> => {
  if (
    process.env.CLOUDFLARE_WORKER_URL ||
    (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN)
  ) return { engine: "m2m100", ready: true };
  if (process.env.XAI_API_KEY) return { engine: "grok", ready: true };
  return { engine: "none", ready: false };
});

export const translateText = createServerFn({ method: "POST" })
  .validator((input: { text: string; sourceLanguage: string; targetLanguage: string }) => input)
  .handler(async ({ data }): Promise<TranslateResponse> => {
    const checked = validate(data);
    if ("ok" in checked) return checked;
    const workerUrl = process.env.CLOUDFLARE_WORKER_URL;
    if (workerUrl) {
      return callWorker(
        workerUrl,
        process.env.QELIXA_SHARED_SECRET,
        checked.text,
        checked.sourceLanguage,
        checked.targetLanguage,
      );
    }
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (accountId && apiToken) {
      return callCloudflareApi(
        accountId,
        apiToken,
        checked.text,
        checked.sourceLanguage,
        checked.targetLanguage,
      );
    }

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) return fail("CONFIG_MISSING");
    return callGrok(apiKey, checked.text, checked.sourceLanguage, checked.targetLanguage);
  });
