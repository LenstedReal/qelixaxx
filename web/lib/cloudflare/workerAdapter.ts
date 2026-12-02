import { M2M100_MODEL_ID } from "@/lib/language/languages";
import type {
  TranslateApiResponse,
  TranslationErrorCode,
} from "@/lib/validation/translateSchema";

export interface WorkerTranslateInput {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export interface WorkerAdapterConfig {
  workerBaseUrl?: string;
  sharedSecret?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Extracts translated text from either the proposed normalized Qelixa Worker contract
 * ({ ok: true, data: { translated_text | translatedText } })
 * or a direct Cloudflare M2M100 payload ({ translated_text } | { result: { translated_text } }).
 */
export function parseWorkerTranslationPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;

  // Normalized contract: { ok: true, data: { translated_text: "..." } }
  if (obj.ok === true && obj.data && typeof obj.data === "object") {
    const data = obj.data as Record<string, unknown>;
    if (typeof data.translated_text === "string" && data.translated_text.trim().length > 0) {
      return data.translated_text;
    }
    if (typeof data.translatedText === "string" && data.translatedText.trim().length > 0) {
      return data.translatedText;
    }
  }

  // Raw Workers AI output: { translated_text: "..." }
  if (typeof obj.translated_text === "string" && obj.translated_text.trim().length > 0) {
    return obj.translated_text;
  }

  // Wrapped Workers AI output: { result: { translated_text: "..." } }
  if (obj.result && typeof obj.result === "object") {
    const res = obj.result as Record<string, unknown>;
    if (typeof res.translated_text === "string" && res.translated_text.trim().length > 0) {
      return res.translated_text;
    }
  }

  return null;
}

function buildWorkerEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/v1/translate")) {
    return trimmed;
  }
  return `${trimmed}/v1/translate`;
}

function makeError(
  code: TranslationErrorCode,
  message: string,
  retryable: boolean
): TranslateApiResponse {
  return {
    ok: false,
    error: { code, message, retryable },
  };
}

/**
 * Server-only adapter communicating exclusively with the user's configured
 * Cloudflare Worker running @cf/meta/m2m100-1.2b.
 * Strictly zero fallback to third-party translation providers.
 */
export async function translateViaCloudflareWorker(
  input: WorkerTranslateInput,
  config: WorkerAdapterConfig = {}
): Promise<{ status: number; body: TranslateApiResponse }> {
  const baseUrl = config.workerBaseUrl ?? process.env.CLOUDFLARE_WORKER_URL;
  const sharedSecret = config.sharedSecret ?? process.env.QELIXA_SHARED_SECRET;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = config.fetchImpl ?? fetch;

  // Avoid unnecessary model call when source and target are identical
  if (input.sourceLanguage === input.targetLanguage) {
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          translatedText: input.text,
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          model: M2M100_MODEL_ID,
          unchanged: true,
        },
      },
    };
  }

  if (!baseUrl || !baseUrl.trim()) {
    return {
      status: 503,
      body: makeError(
        "CONFIG_MISSING",
        "Çeviri servisi henüz yapılandırılmadı. Sunucu ortam değişkenlerinde CLOUDFLARE_WORKER_URL tanımlanmalıdır.",
        false
      ),
    };
  }

  let endpoint: string;
  try {
    const parsed = new URL(buildWorkerEndpoint(baseUrl));
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error("Invalid protocol");
    }
    endpoint = parsed.toString();
  } catch {
    return {
      status: 503,
      body: makeError(
        "CONFIG_MISSING",
        "CLOUDFLARE_WORKER_URL geçerli bir HTTP/HTTPS adresi değil.",
        false
      ),
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (sharedSecret && sharedSecret.trim()) {
    headers["X-Qelixa-Secret"] = sharedSecret.trim();
  }

  try {
    const upstream = await fetchFn(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: input.text,
        source_language: input.sourceLanguage,
        target_language: input.targetLanguage,
        model: M2M100_MODEL_ID,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (upstream.status === 429) {
      return {
        status: 429,
        body: makeError(
          "RATE_LIMITED",
          "İstek sınırına veya günlük Workers AI Neuron kotasına ulaşıldı. Bir süre sonra yeniden deneyin.",
          true
        ),
      };
    }

    if (upstream.status === 401 || upstream.status === 403) {
      return {
        status: 502,
        body: makeError(
          "UPSTREAM_ERROR",
          "Çeviri sunucusu kimlik doğrulaması başarısız oldu. Sunucu yapılandırmasını kontrol edin.",
          false
        ),
      };
    }

    if (upstream.status === 422 || upstream.status === 400) {
      return {
        status: 422,
        body: makeError(
          "UNSUPPORTED_LANGUAGE",
          "Çeviri isteği model parametreleriyle uyumsuz (dil kodu veya metin sınırını kontrol edin).",
          false
        ),
      };
    }

    if (upstream.status >= 500) {
      return {
        status: 502,
        body: makeError(
          "UPSTREAM_ERROR",
          "Çeviri servisi geçici bir hata bildirdi. Lütfen birkaç saniye sonra tekrar deneyin.",
          true
        ),
      };
    }

    let json: unknown;
    try {
      json = await upstream.json();
    } catch {
      return {
        status: 502,
        body: makeError(
          "MALFORMED_UPSTREAM",
          "Çeviri sunucusundan geçersiz JSON yanıtı alındı.",
          true
        ),
      };
    }

    // Check explicit Worker error envelope
    if (json && typeof json === "object" && (json as Record<string, unknown>).ok === false) {
      const errObj = (json as { error?: { code?: string; message?: string } }).error;
      const errCode = errObj?.code === "QUOTA_EXCEEDED"
        ? "QUOTA_EXCEEDED"
        : errObj?.code === "RATE_LIMITED"
          ? "RATE_LIMITED"
          : "UPSTREAM_ERROR";
      return {
        status: errCode === "RATE_LIMITED" || errCode === "QUOTA_EXCEEDED" ? 429 : 502,
        body: makeError(
          errCode,
          errCode === "QUOTA_EXCEEDED"
            ? "Cloudflare Workers AI ücretsiz günlük Neuron kotası doldu."
            : "Çeviri servisi isteği tamamlayamadı.",
          errCode !== "QUOTA_EXCEEDED"
        ),
      };
    }

    const translatedText = parseWorkerTranslationPayload(json);
    if (!translatedText) {
      return {
        status: 502,
        body: makeError(
          "MALFORMED_UPSTREAM",
          "Çeviri sunucusu beklenen çeviri metnini döndürmedi.",
          true
        ),
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        data: {
          translatedText,
          sourceLanguage: input.sourceLanguage,
          targetLanguage: input.targetLanguage,
          model: M2M100_MODEL_ID,
        },
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        status: 504,
        body: makeError(
          "TIMEOUT",
          "Çeviri isteği zaman aşımına uğradı. Lütfen tekrar deneyin.",
          true
        ),
      };
    }
    return {
      status: 502,
      body: makeError(
        "UPSTREAM_ERROR",
        "Çeviri sunucusuna ulaşılamadı. Bağlantıyı ve Worker durumunu kontrol edin.",
        true
      ),
    };
  } finally {
    clearTimeout(timer);
  }
}
