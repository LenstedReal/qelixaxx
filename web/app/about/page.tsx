import Link from "next/link";
import { BrandHeader } from "@/components/ui/BrandHeader";
import { M2M100_MODEL_ID } from "@/lib/language/languages";

export default function AboutPage() {
  return (
    <>
      <BrandHeader title="Hakkında" backHref="/" />

      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", textAlign: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/qelixa-logo.webp"
          alt="Qelixa Translate Pro"
          width={88}
          height={88}
          style={{ objectFit: "contain", borderRadius: "16px" }}
        />
        <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.15rem" }}>
          Qelixa Translate Pro
        </h2>
        <div style={{ fontStyle: "italic", color: "var(--text-silver)", fontSize: "0.88rem" }}>
          by lenstedreal
        </div>
        <span className="qx-badge qx-badge-red">v1.0.0 • 2027</span>
        <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
          2027 rozeti görsel marka tasarım öğesidir; resmi bir sertifikasyon veya bağımsız onay
          iddiası değildir.
        </p>
      </section>

      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.86rem" }}>
        <strong style={{ fontFamily: "var(--font-display)" }}>Çeviri Mimarisi ve Kota Notu</strong>
        <p style={{ margin: 0, color: "var(--text-silver)" }}>
          Çeviriler tarayıcıdan doğrudan dış API&apos;lere gönderilmez; sunucu taraflı{" "}
          <code>/api/translate</code> uç noktası üzerinden mevcut Cloudflare Worker&apos;a ve
          yalnızca <code>{M2M100_MODEL_ID}</code> modeline iletilir.
        </p>
        <p style={{ margin: 0, color: "var(--text-silver)" }}>
          Cloudflare Workers AI ücretsiz planı günde <strong>10.000 Neuron</strong> tahsis eder.
          Bu değer sabit 10.000 çeviri isteği anlamına gelmez; tüketim metin uzunluğuna göre
          değişir ve günlük kota dolduğunda ücretsiz planda sonraki istekler hata döndürür.
        </p>
      </section>

      <div style={{ display: "flex", gap: "8px" }}>
        <Link href="/privacy" className="qx-btn-secondary" style={{ flex: 1 }}>
          Gizlilik Politikası
        </Link>
        <Link href="/" className="qx-btn-primary" style={{ flex: 1 }}>
          Çeviriye Dön
        </Link>
      </div>
    </>
  );
}
