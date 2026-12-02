/** Pull a translation string out of an unknown Worker JSON body. */
export function parseWorkerPayload(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const nested =
    record.result && typeof record.result === "object"
      ? (record.result as Record<string, unknown>)
      : record.data && typeof record.data === "object"
        ? (record.data as Record<string, unknown>)
        : record;
  const candidates = [
    nested.translated_text,
    nested.translatedText,
    nested.translation,
    nested.text,
    record.translated_text,
    record.translatedText,
  ];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

export function workerErrorCode(status: number): string {
  if (status === 401 || status === 403) return "AUTH";
  if (status === 408 || status === 504) return "TIMEOUT";
  if (status === 413) return "TOO_LARGE";
  if (status === 422) return "UNSUPPORTED_LANGUAGE";
  if (status === 429) return "RATE_LIMITED";
  return "UPSTREAM";
}
