import { NextResponse } from "next/server";
import { M2M100_MODEL_ID } from "@/lib/language/languages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const workerConfigured = Boolean(process.env.CLOUDFLARE_WORKER_URL?.trim());
  return NextResponse.json(
    {
      ok: true,
      app: "Qelixa Translate Pro",
      model: M2M100_MODEL_ID,
      workerConfigured,
      environment: process.env.NEXT_PUBLIC_APP_ENV ?? "development",
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
