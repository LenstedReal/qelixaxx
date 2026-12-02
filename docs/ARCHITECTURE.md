# Qelixa Translate Pro — Mimari Özeti (`docs/ARCHITECTURE.md`)

## 1. Depo Yapısı
- Kök dizindeki mevcut Android Kotlin/Compose projesi (`app/`, `gradle/`, `build.gradle.kts`, `settings.gradle.kts`) referans olarak dokunulmadan korunur.
- Yeni web uygulaması tamamen `web/` dizininde izole edilmiştir (Vercel Root Directory = `web`).

## 2. İstek Akışı (Sunucu Taraflı Gizlilik)
```text
Browser UI (web/components/*)
  -> POST /api/translate (Next.js App Router Route Handler, server-only)
  -> CLOUDFLARE_WORKER_URL/v1/translate (server-only env + optional X-Qelixa-Secret)
  -> env.AI.run("@cf/meta/m2m100-1.2b", { text, source_lang, target_lang })
  -> Normalized JSON response
```
- İstemci paketinde Cloudflare token'ı, Worker URL'si veya shared secret bulunmaz.
- Yalnızca `@cf/meta/m2m100-1.2b` kullanılır; üçüncü taraf çeviri fallback'i yoktur.

## 3. Yerel Veri Modeli (IndexedDB v1)
- `translationHistory`: `id`, `sourceText`, `translatedText`, `sourceLang`, `targetLang`, `createdAt`, `isFavorite`, `model`.
- `glossaryEntries`: `id`, `sourceTerm`, `targetTerm`, `sourceLang`, `targetLang`, `category`, `note`, `createdAt`, `updatedAt`.
- `appPreferences`: `theme`, `fontScale`, `interfaceLanguage`, `defaultSourceLanguage`, `defaultTargetLanguage`, `saveHistory`, `autoCopy`, `notificationsEnabled`, `useGlossaryPlaceholders`.

## 4. Güvenlik Sınırları
- `next.config.ts` içinde `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` ve `Permissions-Policy` başlıkları tanımlıdır.
- Üretim ortamında hız sınırlaması (rate limiting) process-local Map ile değil, Cloudflare Worker / Cloudflare Rate Limiting + isteğe bağlı Turnstile üzerinden dağıtık olarak uygulanmalıdır.
- URL çevirisi SSRF savunması (özel IP bloğu, yönlendirme sonrası yeniden doğrulama, boyut/süre sınırı) tamamlanmadan etkinleştirilmemiştir.

## 5. Faz 5 — Android APK Geçiş Notu (Şu An Uygulanmaz)
Web MVP gerçek cihazlarda onaylandıktan sonra en düşük bakım maliyetli yol, aynı TypeScript UI'yi yeniden kullanan **Capacitor** Android kabuğudur (kamera, dosya, ses ve bildirim eklentileriyle). Mevcut Kotlin kaynak kodu, geçiş kararı kesinleşene kadar korunur.
