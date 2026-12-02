import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandHeader } from "@/components/ui/BrandHeader";

export default function PrivacyPage() {
  return (
    <>
      <BrandHeader title="Gizlilik" backHref="/" />

      <section className="qx-panel" style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "0.88rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldCheck size={20} style={{ color: "var(--accent-blue)" }} />
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "0.98rem" }}>
            Yerel Öncelikli Gizlilik Yaklaşımı
          </strong>
        </div>

        <p style={{ margin: 0, color: "var(--text-silver)" }}>
          Qelixa Translate Pro ilk sürümde kullanıcı hesabı, e-posta kaydı veya üçüncü taraf
          analitik izleme kullanmaz.
        </p>

        <ul style={{ margin: 0, paddingLeft: "18px", color: "var(--text-silver)", display: "flex", flexDirection: "column", gap: "6px" }}>
          <li>
            Geçmiş, favoriler, sözlük ve uygulama tercihleri yalnızca cihazınızdaki IndexedDB
            deposunda tutulur.
          </li>
          <li>
            Çeviri metinleri kalıcı bir sunucu veritabanına kaydedilmez; yalnızca çeviri anında
            sunucu taraflı <code>/api/translate</code> üzerinden yapılandırılmış Cloudflare
            Worker&apos;a iletilir.
          </li>
          <li>
            Cloudflare Worker adresi ve gizli paylaşım anahtarları hiçbir zaman tarayıcı paketine
            dahil edilmez.
          </li>
          <li>
            İstediğiniz zaman Ayarlar ekranından tüm yerel verilerinizi JSON olarak dışa
            aktarabilir veya geçmişinizi kalıcı olarak silebilirsiniz.
          </li>
        </ul>
      </section>

      <Link href="/settings" className="qx-btn-secondary">
        Ayarlar ve Veri Yönetimine Git
      </Link>
    </>
  );
}
