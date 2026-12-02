import type { TranslateApiResponse } from "@/lib/validation/translateSchema";

export interface ClientTranslateOptions {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
  signal?: AbortSignal;
  maxRetries?: number;
}

const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

function computeBackoffMs(attempt: number): number {
  const base = Math.min(4000, 600 * Math.pow(2, attempt));
  const jitter = Math.floor(Math.random() * 250);
  return base + jitter;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

/**
 * Calls Next.js server-side /api/translate exclusively.
 * Applies bounded exponential backoff + jitter only for transient 429/5xx errors.
 * Never retries 4xx validation or unsupported-language responses.
 */
export async function requestTranslation(
  options: ClientTranslateOptions
): Promise<TranslateApiResponse> {
  const maxRetries = options.maxRetries ?? 1;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      return {
        ok: false,
        error: {
          code: "CANCELLED",
          message: "Çeviri isteği iptal edildi.",
          retryable: false,
        },
      };
    }

    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: options.text,
          sourceLanguage: options.sourceLanguage,
          targetLanguage: options.targetLanguage,
        }),
        signal: options.signal,
      });

      const payload = (await response.json().catch(() => null)) as TranslateApiResponse | null;

      if (response.ok && payload && payload.ok) {
        return payload;
      }

      const isTransient = TRANSIENT_STATUS_CODES.has(response.status);
      if (isTransient && attempt < maxRetries) {
        await sleep(computeBackoffMs(attempt), options.signal);
        continue;
      }

      if (payload && !payload.ok) {
        return payload;
      }

      return {
        ok: false,
        error: {
          code: response.status === 429 ? "RATE_LIMITED" : "UPSTREAM_ERROR",
          message:
            response.status === 429
              ? "İstek sınırına ulaşıldı. Bir süre sonra yeniden deneyin."
              : "Çeviri tamamlanamadı. Lütfen yeniden deneyin.",
          retryable: isTransient,
        },
      };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return {
          ok: false,
          error: {
            code: "CANCELLED",
            message: "Çeviri isteği iptal edildi.",
            retryable: false,
          },
        };
      }

      if (attempt < maxRetries) {
        try {
          await sleep(computeBackoffMs(attempt), options.signal);
          continue;
        } catch {
          return {
            ok: false,
            error: {
              code: "CANCELLED",
              message: "Çeviri isteği iptal edildi.",
              retryable: false,
            },
          };
        }
      }

      return {
        ok: false,
        error: {
          code: "NETWORK_ERROR",
          message:
            typeof navigator !== "undefined" && !navigator.onLine
              ? "İnternet bağlantısı yok. @cf/meta/m2m100-1.2b modeli çevrimiçi bağlantı gerektirir."
              : "Sunucuya bağlanılamadı. Ağ bağlantınızı kontrol edin.",
          retryable: true,
        },
      };
    }
  }

  return {
    ok: false,
    error: {
      code: "UPSTREAM_ERROR",
      message: "Çeviri isteği beklenmedik şekilde sonlandı.",
      retryable: true,
    },
  };
}
