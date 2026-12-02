# Mevcut Cloudflare Worker Entegrasyon Sözleşmesi (`docs/WORKER_CONTRACT.md`)

## Durum
Mevcut Cloudflare Worker kaynak kodu bu teslimat paketinde bulunmadığından Worker tarafında herhangi bir değişiklik veya deploy yapılmamıştır. Mevcut Worker kodunuzu paylaştığınızda mevcut tüm rotaları koruyarak aşağıdaki minimal `POST /v1/translate` rotası eklenebilir.

## Minimal Worker Rota Yaması (Geriye Uyumlu Örnek)
Mevcut `fetch(request, env, ctx)` yönlendiricinizin içine, diğer rotaları bozmadan ekleyin:

```ts
if (url.pathname === "/v1/translate" && request.method === "POST") {
  if (env.QELIXA_SHARED_SECRET) {
    const provided = request.headers.get("X-Qelixa-Secret");
    if (provided !== env.QELIXA_SHARED_SECRET) {
      return Response.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Yetkisiz istek." } },
        { status: 401 }
      );
    }
  }

  const body = (await request.json().catch(() => null)) as {
    text?: string;
    source_language?: string;
    target_language?: string;
  } | null;

  if (!body?.text?.trim() || !body.source_language || !body.target_language) {
    return Response.json(
      { ok: false, error: { code: "INVALID_REQUEST", message: "Eksik parametre." } },
      { status: 400 }
    );
  }

  const aiResult = await env.AI.run("@cf/meta/m2m100-1.2b", {
    text: body.text.trim(),
    source_lang: body.source_language,
    target_lang: body.target_language,
  });

  return Response.json({
    ok: true,
    data: {
      translated_text: aiResult.translated_text,
      source_language: body.source_language,
      target_language: body.target_language,
      model: "@cf/meta/m2m100-1.2b",
    },
  });
}
```

## Gerekli Binding ve Sırlar
- `wrangler.toml` / Worker Ayarları: `[ai] binding = "AI"`
- İsteğe bağlı Worker sırrı: `wrangler secret put QELIXA_SHARED_SECRET`
- Vercel sunucu değişkenleri: `CLOUDFLARE_WORKER_URL` ve (kullanılıyorsa) `QELIXA_SHARED_SECRET`

## Doğrulama `curl` Testi
```bash
curl -X POST "https://<MEVCUT_WORKER_URL>/v1/translate" \
  -H "Content-Type: application/json" \
  -H "X-Qelixa-Secret: <PAYLASILAN_SIR>" \
  -d '{"text":"Hello world","source_language":"en","target_language":"tr"}'
```
