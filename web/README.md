# Qelixa Translate Pro — Web MVP (`web/`)

Mobil öncelikli (9:16), Next.js App Router + strict TypeScript tabanlı **Qelixa Translate Pro** web uygulaması (`by lenstedreal`).

## Kurulum ve Yerel Çalıştırma

```bash
cd web
cp .env.example .env.local
# .env.local içine CLOUDFLARE_WORKER_URL (ve varsa QELIXA_SHARED_SECRET) değerini girin
npm install
npm run dev
```

## Doğrulama ve Test Komutları

```bash
cd web
npm run lint
npm run typecheck
npm test
npm run build
npx playwright test
```

## Vercel Yayın Ayarları

1. Aynı GitHub deposunu Vercel projesine bağlayın.
2. **Root Directory** ayarını **`web`** olarak seçin (mevcut Android kök klasörleri build'e dahil olmaz).
3. **Environment Variables** bölümünde yalnızca sunucu tarafı değişkenlerini tanımlayın:
   - `CLOUDFLARE_WORKER_URL` (gizli, `NEXT_PUBLIC_` öneki **yok**)
   - `QELIXA_SHARED_SECRET` (isteğe bağlı, gizli, `NEXT_PUBLIC_` öneki **yok**)
   - `MAX_TRANSLATION_CHARS` (isteğe bağlı, varsayılan `4000`)
   - `NEXT_PUBLIC_APP_ENV` (`production` / `preview`)
4. Ortam değişkenlerini değiştirdikten sonra yeni deployment tetikleyin.

## Çeviri Motoru ve Kota Notu

- Tek çeviri modeli: `@cf/meta/m2m100-1.2b` (Cloudflare Workers AI).
- Üçüncü taraf fallback (Gemini, Google Translate, DeepL, MyMemory, Lingva, LibreTranslate) bulunmaz.
- Cloudflare Workers AI ücretsiz kotası **10.000 Neuron/gün** düzeyindedir (sabit 10.000 çeviri isteği değildir).
