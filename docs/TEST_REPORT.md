# Qelixa Translate Pro — Test ve Doğrulama Raporu (`docs/TEST_REPORT.md`)

Tarih: 2 Aralık 2026

## 1. Sandbox Ortamında Gerçekten Çalıştırılan Kontroller

Bu geliştirme sandbox'ında dış internet erişimi ve `npm install` kapalı olduğu için bağımlılık kurulumu yapılamamıştır. Aşağıdaki doğrulamalar gerçekten çalıştırılmış ve geçmiştir:

| Kontrol | Sonuç | Detay |
| --- | --- | --- |
| Android SHA-256 Bütünlük Kontrolü | **GEÇTİ (68/68)** | `ANDROID_KAYNAK_MANIFESTI.md` içindeki 68 Android dosyasının tamamı bayt ve SHA-256 düzeyinde birebir korundu (0 değişiklik). |
| JSON Yapılandırma Doğrulaması | **GEÇTİ (3/3)** | `web/package.json`, `web/tsconfig.json`, `web/public/manifest.webmanifest` hatasız ayrıştırıldı. |
| Statik Güvenlik ve Tek Model Taraması | **GEÇTİ (0 ihlal)** | `web/` altındaki 52 dosyada `NEXT_PUBLIC_` gizli değişken sızıntısı veya üçüncü taraf çeviri fallback'i (Gemini, Google, DeepL, MyMemory, Lingva, LibreTranslate) bulunmadı. |
| Görsel/Font Asset Doğrulaması | **GEÇTİ** | Yerel fontlar (`space_grotesk.ttf`, `plus_jakarta_sans.ttf`, `jetbrains_mono.ttf`) Android kaynaklarından kopyalandı; `qelixa-logo.webp`, `icon-192.png` ve `icon-512.png` üretildi. |

## 2. Çevrimdışı Ortam Nedeniyle Çalıştırılamayan Komutlar (Açık Blocker)

Aşağıdaki test ve build komutları **henüz çalıştırılmamıştır**; internet erişimli ortamda `web/` klasöründe çalıştırılmalıdır:

```bash
cd web
npm install        # package-lock.json üretmek için ilk çalıştırma
npm run lint
npm run typecheck
npm test           # Vitest (4 birim test dosyası)
npm run build
npx playwright install chromium
npm run test:e2e   # 320x568, 360x640, 390x844, 430x932, 768x1024, 1440x900
```

## 3. Hazırlanan Test Paketleri
- `web/tests/unit/languagesAndValidation.test.ts`: Desteklenen/desteklenmeyen dil kodları, `auto` reddi, boş/uzun metin doğrulaması, yerel dil algılayıcı.
- `web/tests/unit/workerAdapter.test.ts`: `CONFIG_MISSING`, `source === target`, normalize ve ham M2M100 yanıtı, `X-Qelixa-Secret` başlığı, 429/500/bozuk JSON/timeout eşlemeleri (injected mock `fetch` ile).
- `web/tests/unit/documentAndChunker.test.ts`: UTF-8 BOM, SRT/VTT zaman damgaları, Markdown önekleri, kod blokları, Türkçe Unicode ve CJK metin parçalama.
- `web/tests/unit/glossaryEngine.test.ts`: Sözlük yer tutucu gidiş-dönüş testi, bozulmuş yer tutucu uyarısı (`integrityOk: false`), CSV içe/dışa aktarma.
- `web/tests/e2e/app.spec.ts`: Splash atlama, yan menü, dil takası, mock `/api/translate` akışı, favori/geçmiş geri yükleme, ayarların yenilemede korunması, pasif araçların dürüst durumu ve 6 ekran ölçüsünde yatay taşma kontrolü.
