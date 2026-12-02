import { NextResponse } from "next/server";
import { translateViaCloudflareWorker } from "@/lib/cloudflare/workerAdapter";
import {
  createTranslateRequestSchema,
  DEFAULT_MAX_TRANSLATION_CHARS,
  type TranslateErrorResponse,
} from "@/lib/validation/translateSchema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveMaxChars(): number {
  const parsed = Number(process.env.MAX_TRANSLATION_CHARS);
  if (Number.isFinite(parsed) && parsed >= 100 && parsed <= 20_000) {
    return Math.floor(parsed);
  }
  return DEFAULT_MAX_TRANSLATION_CHARS;
}

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    const err: TranslateErrorResponse = {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "Geçersiz JSON gövdesi gönderildi.",
        retryable: false,
      },
    };
    return NextResponse.json(err, { status: 400 });
  }

  const maxChars = resolveMaxChars();
  const schema = createTranslateRequestSchema(maxChars);
  const parsed = schema.safeParse(rawBody);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const path = firstIssue?.path[0];
    let code: TranslateErrorResponse["error"]["code"] = "INVALID_REQUEST";
    let status = 400;

    if (path === "text") {
      const msg = firstIssue?.message ?? "";
      code = msg.includes("en fazla") ? "TEXT_TOO_LONG" : "EMPTY_TEXT";
      status = 400;
    } else if (path === "sourceLanguage" || path === "targetLanguage") {
      const msg = firstIssue?.message ?? "";
      code = msg.includes("açıkça") ? "SOURCE_LANGUAGE_REQUIRED" : "UNSUPPORTED_LANGUAGE";
      status = 422;
    }

    const err: TranslateErrorResponse = {
      ok: false,
      error: {
        code,
        message: firstIssue?.message ?? "Çeviri isteği doğrulamadan geçemedi.",
        retryable: false,
      },
    };
    return NextResponse.json(err, { status });
  }

  const result = await translateViaCloudflareWorker({
    text: parsed.data.text,
    sourceLanguage: parsed.data.sourceLanguage,
    targetLanguage: parsed.data.targetLanguage,
  });

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
