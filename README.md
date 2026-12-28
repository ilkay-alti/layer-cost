<div align="center">

<img src="public/icon.svg" alt="LayerCost logosu" width="64" height="64" />

# LayerCost

**3D Baskı Atölyeleri İçin Uçtan Uca Filament Stok, Üretim Maliyeti (COGS), Depo, Müşteri Kataloğu ve Konsinye Dağıtım Micro-SaaS'ı**

<br />

[![Canlı Uygulama](https://img.shields.io/badge/Canl%C4%B1%20Uygulama-layercost.ilkayaltinisik.com-F59E0B?style=for-the-badge&logo=googlechrome&logoColor=000000)](https://layercost.ilkayaltinisik.com/)

<br />

[![CI](https://github.com/ilkay-alti/layer-cost/actions/workflows/ci.yml/badge.svg)](https://github.com/ilkay-alti/layer-cost/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16.5%20App%20Router-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma%206-PostgreSQL-00E599?style=flat-square&logo=postgresql&logoColor=000000)
![Docker](https://img.shields.io/badge/Dokploy-Docker%20Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Auth.js](https://img.shields.io/badge/Auth.js-v5%20%2B%20scrypt-8B5CF6?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-62%20dosya%20%7C%20172%20test-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Security](https://img.shields.io/badge/npm%20audit-0%20CVE-10B981?style=flat-square)

[Canlı Uygulama](https://layercost.ilkayaltinisik.com/) •
[Uygulama Turu](#-uygulama-turu) •
[Çekirdek Özellikler](#-çekirdek-özellikler-ve-mühendislik-derinliği) •
[Güvenlik](#-güvenlik-mimarisi) •
[Mimari](#-sistem-mimarisi) •
[Testler](#-kalite-kapıları-ve-test-stratejisi-tdd) •
[Kurulum](#-yerel-kurulum)

<br />

<a href="https://layercost.ilkayaltinisik.com/" target="_blank" rel="noopener noreferrer">
  <img src="docs/screenshots/02-dashboard.png" alt="LayerCost Kontrol Paneli — stok değeri, kalan filament, materyal dağılımı ve maliyet vs satış grafikleri" width="100%" />
</a>

<sub><b>Kontrol Paneli:</b> Tek <code>/api/dashboard</code> isteğiyle ısınan bellek içi önbellek, materyale göre filament dağılımı, maliyet vs. satış grafiği, kritik stok uyarıları ve Sanal AMS özeti.</sub>

</div>

---

**LayerCost**, 3D yazıcı sahipleri ve küçük üretim atölyeleri için geliştirilmiş modern, karanlık tema (dark mode) odaklı bir **Micro-SaaS ERP** uygulamasıdır. Dilimlenmiş `.3mf` (Bambu Studio / OrcaSlicer) veya `.gcode` (Bambu / Orca / PrusaSlicer) dosyasını tarayıcıya sürükleyip bıraktığınızda **dosyayı sunucuya yüklemeden doğrudan istemci tarafında** ayrıştırır, **7 kalemli üretim maliyetini (COGS) ve 4 satış kanalının fiyatını** hesaplar, baskı sürecini QR destekli Kanban hattında yönetir ve stoktaki makaralardan **hareket defteri (ledger)** tabanlı otomatik düşüm yapar.

---

## Pazar Boşluğu ve Karşılaştırma

| Özellik                                       |        **LayerCost**        |    Spoolman     | Craftybase / Filametrics | SimplyPrint |
| --------------------------------------------- | :-------------------------: | :-------------: | :----------------------: | :---------: |
| Tarayıcı içi `.3mf` / `.gcode` analizi        | **Var (Çoklu tabla + PNG)** |       Yok       |         Sınırlı          |   Sınırlı   |
| 7 kalemli COGS & pazaryeri komisyon hesabı    |           **Var**           |       Yok       |    Var (Karmaşık ERP)    |    Kısmi    |
| Sanal AMS & otomatik renk eşleştirme (CIELAB) |           **Var**           |       Yok       |           Yok            |    Kısmi    |
| QR etiket & mobil üretim / hızlı düşüm        | **Var (Parça + Makara QR)** |    Temel QR     |           Yok            |     Yok     |
| Başarısız baskıda kısmi stok düşümü & iade    |      **Var (Ledger)**       |       Yok       |         Sınırlı          |     Yok     |
| Konsinye bayi cari, sevkiyat & irsaliye       |           **Var**           |       Yok       |          Kısmi           |     Yok     |
| Gerçek Auth, şifre sıfırlama & e-posta onayı  |           **Var**           | Kurulum gerekir |           Var            |     Var     |

---

## Uygulama Turu

> Aşağıdaki ekran görüntüleri, uygulamanın **canlı dark mode production derlemesinden** alınmış örnek bir atölye çalışma alanına (`Kuzey 3D Atölye`) aittir.

### Açılış Sayfası

<img src="docs/screenshots/01-landing.png" alt="LayerCost Açılış Sayfası — Üretim, Depo ve Dağıtım modül vitrini" width="100%" />

<sub>Üretim, Depo ve Dağıtım olmak üzere 3 ana modülü öne çıkaran, dikkat dağıtmayan karanlık tema açılış ekranı.</sub>

### Tarayıcı İçi `.3mf` Analizörü & 7 Kalemli COGS Hesaplayıcı

<img src="docs/screenshots/03-calculator-3mf.png" alt="LayerCost Maliyet Hesaplayıcı — 2 tablalı ornek-cok-renkli.3mf ayrıştırma, thumbnail önizleme ve 7 kalemli COGS kırılımı" width="100%" />

<sub><code>public/samples/ornek-cok-renkli.3mf</code> dosyası sunucuya yüklenmeden doğrudan tarayıcıda açılır; tabla bazlı PNG önizlemeleri, CIELAB renk eşleşmeli makara önerileri ve 7 kalemli canlı maliyet / önerilen satış fiyatı kırılımı anında üretilir.</sub>

### Modül Galerisi

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/04-virtual-ams.png" alt="Sanal AMS — Bambu Lab X1 Carbon ve A1 Mini çoklu yazıcı slot yönetimi" width="100%" />
      <p align="center"><b>Sanal AMS (Çoklu Yazıcı)</b><br /><sub>1 makara = en fazla 1 slot kısıtı veritabanı seviyesinde (<code>@unique</code>) garanti edilir; renkli filament barlarıyla kalan gramaj tek bakışta izlenir.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/05-warehouse.png" alt="Birleşik Depo Merkezi — Mamul ve hammadde varlık toplamı, kritik uyarılar ve tedarik listesi" width="100%" />
      <p align="center"><b>Birleşik Depo Merkezi</b><br /><sub>Mamul + hammadde toplam varlık değeri, kritik mamulden tek tık üretim emri açma ve MRP destekli filament tedarik listesi (CSV/kopyala).</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/06-production.png" alt="Üretim Hattı Kanban — Pre-Flight MRP eksik filament analizi ve yazıcı bakım sayacı" width="100%" />
      <p align="center"><b>Üretim Hattı Kanban &amp; Pre-Flight MRP</b><br /><sub>Aktif iş emirleri için toplu filament eksikliği, CIELAB alternatif makara önerisi, 300 saatlik yazıcı bakım sayacı ve aşamalı Kanban kontrolü.</sub></p>
    </td>
    <td width="50%" valign="top" align="center">
      <img src="docs/screenshots/09-qr-part-mobile.png" alt="Mobil Parça QR Akışı — Aktif baskı için tek elle Tamamlandı veya Hata Oldu kontrolü" width="240" />
      <p align="center"><b>Mobil Parça QR Üretim Akışı</b><br /><sub><code>/p/[qrToken]</code> ekranı atölye telefonunda tek elle aktif baskıyı tamamlama (+mamul stok, −filament) veya yüzdelik fire kaydı girmeye olanak tanır.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/07-partners.png" alt="Satış Noktaları ve Konsinye Cari — Bayi stokları, hakediş, tahsilat ve bekleyen alacak özeti" width="100%" />
      <p align="center"><b>Satış Noktaları &amp; Konsinye Cari</b><br /><sub>Konsinye ve toptan bayilerdeki raf stoğu, teslim/satış mutabakatı, kısmi tahsilatlar ve bekleyen alacak takibi.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/08-finance.png" alt="Finansal Kâr-Zarar ve Nakit Akışı — Gelir, COGS, fire zararı, net kâr ve Recharts grafikleri" width="100%" />
      <p align="center"><b>Finansal Kâr-Zarar (P&amp;L) &amp; Nakit Akışı</b><br /><sub><code>7G / 30G / 90G / Tümü</code> dönem filtreleriyle Gelir − COGS − Fire Zararı = Net Kâr, açık alacak ve en kârlı parça/bayi sıralaması.</sub></p>
    </td>
  </tr>
</table>

---

## Çekirdek Özellikler ve Mühendislik Derinliği

### 1. İstemci Taraflı `.3mf` / `.gcode` Ayrıştırıcı (`src/lib/slicer/`)

- **`.3mf` Desteği:** `JSZip` ve `fast-xml-parser` ile sunucuya dosya göndermeden `Metadata/slice_info.config` ve `Metadata/plate_*.png` çıkarılır. Çok tablalı dosyalarda her tabla için ayrı baskı süresi, filament ağırlığı, purge/flush atığı, `printer_model_id` ve `nozzle_diameters` bilgisi okunur.
- **`.gcode` Desteği:** Bambu Studio, OrcaSlicer ve PrusaSlicer yorum bloklarından baskı süresi, filament gramajları, materyal türleri, HEX renkleri ve gömülü base64 önizleme görseli ayrıştırılır.
- **Akıllı Makara Eşleştirme:** Çıkarılan filamentler, envanterdeki aktif makaralarla **aynı materyal önceliği + CIELAB ($\Delta E\_{76}$) renk mesafesi** üzerinden otomatik eşleştirilir.
- **Güvenli Thumbnail İşleme:** Önizleme görselleri `<canvas>` ile `<=256×256` WebP data URI formatına küçültülür ve Zod doğrulayıcıda `image/svg+xml` XSS riskine karşı reddedilir (`<=45 KB`).

### 2. 7 Kalemli COGS Motoru & Fiyatlandırma (`src/lib/costing/`)

1. **Filament + Purge/Flush (Fire):** Model ağırlığı + destekler + çok renkli geçiş/poop atığı.
2. **Elektrik Tüketimi:** $\text{Süre (saat)} \times \text{Yazıcı Gücü (kW)} \times \text{Birim Fiyat (kWh)}$
3. **Makine Amortismanı ve Bakım:** $\text{Alış Fiyatı} / \text{Kullanım Ömrü} + \text{Saatlik Bakım Payı}$
4. **Hata Payı Güvenlik Tamponu:** Risk maliyetine uygulanır:
   $$C_{\text{fail}} = C_{\text{print}} \times \frac{f}{1 - f}$$
5. **İşçilik:** Dilimleme, destek temizleme ve montaj süresi $\times$ saatlik işçilik ücreti.
6. **Ek Donanım & Paketleme (BOM):** Yeniden kullanılabilir `SupplyItem` kataloğu (mıknatıs, heat-set insert, kutu) ve serbest kalemler.
7. **Hedef Kâr Marjı, Pazaryeri Komisyonu & KDV:**
   - **Brüt satış üzerinden komisyon** (Trendyol / Hepsiburada vb.):
     $$P_{\text{net}} = \frac{\text{COGS}}{1 - m - k(1 + v)}, \quad P_{\text{brüt}} = P_{\text{net}}(1 + v)$$
   - **Net satış üzerinden komisyon:**
     $$P_{\text{net}} = \frac{\text{COGS}}{1 - m - k}, \quad P_{\text{brüt}} = P_{\text{net}}(1 + v)$$
   - Geçersiz oranlarda ($m + k(1+v) \ge 1$) `NaN`/`Infinity` üretilmez; anlık uyarı gösterilir.

- **4 Kanallı Satış Fiyatı Matrisi (`channels.ts`):** Doğrudan satış, Etsy, Trendyol/Hepsiburada ve Konsinye kanalları için eşzamanlı fiyat önerisi.
- **Toplu Üretim Simülatörü (`batch.ts`) & Müşteri Teklif Kartı (`quote-formatter.ts`):** `1 / 5 / 10 / 25` adetlik üretimde kurulum maliyetini böler; iç COGS verilerini gizleyerek WhatsApp/e-posta uyumlu teklif özeti üretir.

### 3. 3 Modüllü ERP Mimarisi (`Üretim · Depo · Dağıtım`)

- **1. Üretim (`src/lib/production/`):** Üretim Hattı Kanban (`/production`), Pre-Flight MRP eksik filament analizi ve alternatif makara önerisi, yazıcı 300 saat bakım sayacı, Maliyet Hesaplayıcı (`/calculator`), Sanal AMS (`/ams`), Baskı Kayıtları (`/jobs`).
- **2. Depo (`src/lib/warehouse/`):** Birleşik Depo Merkezi (`/warehouse`), Parçalar & Mamul Stok (`/projects`), Makara Stoğu (`/spools`), Donanım/BOM (`/supplies`). Stok yetersizliğinde bakiye `0`'a kırpılır ve `SpoolTransaction.deltaGrams` alanına **gerçekleşen fark** yazılır; geri alma (`revert`) çift iade korumalıdır (`revertedAt`, `reversedTransactionId @unique`).
- **3. Dağıtım (`src/lib/distribution/`):** Satış Noktaları / Bayi (`/partners` konsinye & toptan cari, kısmi tahsilat), Teslimatlar & Kargo (`/deliveries` yaşam döngüsü: `PREPARING → IN_TRANSIT → DELIVERED / CANCELLED`, yazdırılabilir İrsaliye & CSV).
- **QR Ekosistemi & Komut Paleti:** Termal (50×30 mm) / A4 QR etiket yazdırma (`qrcode.react`), mobil Makara (`/s/[qrToken]`) & Parça (`/p/[qrToken]`) ekranları, `Ctrl+K` / `⌘K` Komut Paleti ve sıfır bağımlılıklı yerel `BarcodeDetector` kamera QR tarayıcı.
- **3. Dağıtım (`src/lib/distribution/` & `src/lib/catalog/`):** Satış Noktaları / Bayi (`/partners` konsinye & toptan cari, kısmi tahsilat), Teslimatlar & Kargo (`/deliveries` yaşam döngüsü: `PREPARING → IN_TRANSIT → DELIVERED / CANCELLED`, yazdırılabilir İrsaliye & CSV), **Proje Gruplama / Etiketleme** ve **Müşteri Kataloğu** (`/catalog` yönetim & tam ekran sunum modu + `/c/[slug]` maliyetsiz paylaşılabilir vitrin, `?group=`/`?tag=` filtresi, WhatsApp sipariş CTA ve `@media print` PDF çıktı).
- **PWA & Performans:** `src/app/manifest.ts` ile ana ekran uygulaması olarak kurulabilir; `CachedWorkspaceRepository` TTL önbelleği + in-flight deduplication + tek `/api/dashboard` endpoint'i ve `next/dynamic` kod bölme ile hızlı gezinme sağlar.

### 4. Gerçek Kimlik Doğrulama & Esnek E-posta Doğrulama

- Auth.js v5 (`Credentials` + isteğe bağlı GitHub / Google OAuth) ve `src/proxy.ts` üzerinden Next.js 16 oturum tabanlı rota koruması.
- Kayıt (`/register`), giriş (`/login`), e-posta doğrulama (`/verify-email`), şifremi unuttum (`/forgot-password`) ve şifre sıfırlama (`/reset-password`) ekranları uçtan uca gerçek veritabanı ve API ile çalışır.
- **İsteğe Bağlı / Zorunlu Doğrulama Politikası (`REQUIRE_EMAIL_VERIFICATION`):**
  - Varsayılan `"false"` modunda yeni kullanıcılar kayıt sonrası doğrudan giriş yapabilir; doğrulanmamış e-posta için panel üstünde kapatılabilir hatırlatma banner'ı gösterilir.
  - `"true"` moduna alındığında doğrulanmamış hesapların girişi engellenir ve login ekranında tek tıkla yeniden doğrulama bağlantısı gönderme sunulur.
- Resend HTTP API (`RESEND_API_KEY` + `EMAIL_FROM`) kullanılır; geliştirme ortamında API anahtarı yoksa doğrulama/sıfırlama bağlantıları sunucu konsoluna yazdırılır.

---

## Güvenlik Mimarisi

- **Kimlik ve Şifre Güvenliği:** Rastgele salt'lı `scrypt` + sabit süreli (`timingSafeEqual`) doğrulama; güçlü şifre politikası (min. 8 karakter, harf + rakam, max. 128).
- **Tek Kullanımlık Token'lar (`AuthToken`):** 32 bayt kriptografik token üretilir, veritabanında yalnızca **SHA-256 hash** saklanır (`24 sa` e-posta doğrulama, `1 sa` şifre sıfırlama). Şifre sıfırlamada mevcut veritabanı oturumları iptal edilir.
- **Anti-Enumeration & Rate-Limiting:** Giriş, kayıt, doğrulama tekrar gönderimi ve şifre sıfırlama uç noktalarında kayan pencere (sliding-window) IP/e-posta hız sınırı ve sabit yanıt (`200`) uygulanır. Doğrulama durumu kontrolü yalnızca şifre doğrulandıktan sonra yapılır.
- **Veri İzolasyonu (IDOR Koruması):** Tüm sunucu servisleri ve API rotaları `userId` kapsamlı sorgular ve atomik `prisma.$transaction` işlemleri kullanır.
- **İstemci & Dışa Aktarım Güvenliği:** Open Redirect koruması (`sanitizeCallbackUrl`), HTML-escaped e-posta şablonları, `image/svg+xml` XSS engeli, Excel CSV Formula Injection (`=`, `+`, `-`, `@`) temizliği, `next.config.ts` güvenlik başlıkları ve **`npm audit` 0 CVE**.

---

## Sistem Mimarisi

```mermaid
flowchart LR
  subgraph Client["Tarayıcı (Next.js 16 App Router)"]
    UI["Karanlık Tema UI\n(Tailwind v4 + Recharts)"]
    Parser[".3mf / .gcode Ayrıştırıcı\n(JSZip + fast-xml-parser)"]
    Engine["7 Kalemli COGS & Kanal Motoru\n(Saf TypeScript)"]
    Cache["CachedWorkspaceRepository\n(TTL + In-Flight Dedup)"]
  end

  subgraph Server["Sunucu (Node.js Runtime)"]
    Proxy["src/proxy.ts\n(Oturum Kapısı)"]
    Auth["Auth.js v5\n(scrypt + AuthToken + Mailer)"]
    API["Next.js Route Handlers\n(Zod + Rate-Limit + IDOR)"]
    Service["Atomik Servis Katmanı\n(prisma.$transaction)"]
  end

  subgraph Cloud["Neon PostgreSQL"]
    Pool["Pooled Runtime\n(DATABASE_URL)"]
    Direct["Direct Schema Push\n(DATABASE_URL_UNPOOLED)"]
  end

  UI --> Parser --> Engine
  UI --> Cache --> Proxy --> API
  API --> Auth
  API --> Service --> Pool
  Direct -. "prisma db push" .- Pool
```

### Teknoloji Yığını

| Katman             | Teknoloji                                                        |
| ------------------ | ---------------------------------------------------------------- |
| **Framework**      | Next.js 16.5 (App Router, `proxy.ts`, Turbopack) + React 19      |
| **Dil**            | TypeScript 5.8 (`strict`)                                        |
| **Stil & İkon**    | Tailwind CSS v4 + `class-variance-authority` + Lucide Icons      |
| **Grafik & QR**    | Recharts (dynamic import) + `qrcode.react` + `BarcodeDetector`   |
| **Dosya Okuma**    | `JSZip` + `fast-xml-parser` (tamamen istemci tarafında)          |
| **Veritabanı**     | Neon PostgreSQL (pooled + direct) + Prisma ORM 6                 |
| **Kimlik & Email** | Auth.js v5 (`Credentials` + GitHub/Google OAuth) + Resend API    |
| **Doğrulama**      | Zod 4                                                            |
| **Test & Kalite**  | Vitest 5 + Testing Library + ESLint 9 + Prettier + Husky + CI/CD |

---

## Klasör Yapısı

```text
├── .github/workflows/ci.yml        # GitHub Actions CI (Prisma, typecheck, lint, format, test, build)
├── Dockerfile                      # Multi-stage standalone production imajı (node:22-alpine, non-root)
├── docker-compose.dokploy.yml      # Dokploy tek tık PostgreSQL 16 + Next.js kurulum dosyası
├── docs/screenshots/               # README ve portfolyo için canlı uygulama ekran görüntüleri
├── neon.ts                         # İsteğe bağlı Neon servis yapılandırması
├── prisma/
│   ├── schema.prisma               # PostgreSQL veri modeli (pooled + directUrl)
│   └── seed.ts                     # İdempotent yerel/test başlangıç verisi
├── public/
│   ├── icon.svg                    # PWA uygulama ikonu
│   └── samples/
│       └── ornek-cok-renkli.3mf    # 2 tablalı örnek Bambu Studio dosyası
├── scripts/
│   └── docker-entrypoint.sh        # Otomatik prisma db push + standalone sunucu başlatıcı
├── src/
│   ├── auth.config.ts              # Edge-uyumlu Auth.js v5 yapılandırması
│   ├── auth.ts                     # Node runtime Auth.js + PrismaAdapter + doğrulama politikası
│   ├── proxy.ts                    # Next.js 16 oturum tabanlı rota koruması
│   ├── app/
│   │   ├── manifest.ts             # PWA web manifest (standalone dark)
│   │   ├── (marketing)/page.tsx    # Açılış sayfası
│   │   ├── (auth)/                 # Login, Register, Verify Email, Forgot & Reset Password
│   │   ├── (dashboard)/            # Dashboard, Finance, Production, Warehouse, Calculator, Projects, Partners, Deliveries, Catalog, Jobs, Spools, AMS, Supplies, Settings
│   │   ├── c/[slug]/page.tsx       # Herkese açık, maliyetsiz Müşteri Kataloğu vitrini
│   │   ├── p/[qrToken]/page.tsx    # 3 aşamalı mobil Parça QR ekranı
│   │   ├── s/[qrToken]/page.tsx    # Mobil Makara QR hızlı düşüm ekranı
│   │   └── api/                    # RESTful Route Handlers (auth, dashboard, project-groups, public/catalog, spools, jobs, partners, health)
│   ├── components/                 # UI primitifleri, Auth, Katalog, Grup/Etiket Seçici, Komut Paleti, Kamera QR, AMS, Hesaplayıcı ve Grafikler
│   ├── hooks/use-workspace.tsx     # Önbellekli ApiRepository provider
│   └── lib/
│       ├── auth/                   # AuthToken (SHA-256), doğrulama politikası, Open Redirect koruması
│       ├── catalog/                # Türkçe slug, etiket normalizasyonu, WhatsApp linki ve allowlist katalog serileştirici
│       ├── email/                  # Resend HTTP API mailer & XSS korumalı Türkçe şablonlar
│       ├── costing/                # 7 kalemli COGS, 4 kanallı fiyat, toplu üretim ve teklif motorları
│       ├── production/             # Pre-Flight MRP, bakım saati ve üretim yardımcıları
│       ├── warehouse/              # Depo varlık özeti, tedarik listesi ve makara durum mantığı
│       ├── distribution/           # Bayi, konsinye ve teslimat yaşam döngüsü
│       ├── finance/                # P&L ve nakit akışı analiz motoru
│       ├── export/                 # UTF-8 BOM + Formula Injection korumalı CSV dışa aktarıcı
│       ├── slicer/                 # .3mf / .gcode ayrıştırıcıları ve CIELAB eşleştirici
│       ├── validators/             # Zod şemaları
│       ├── repository/             # ApiRepository ve TTL önbellek katmanı
│       └── services/               # Atomik envanter, üretim ve teslimat servisleri
```

---

## Kalite Kapıları ve Test Stratejisi (TDD)

Projede **62 test dosyasında 172 otomatik test** (Vitest + Testing Library) bulunur. Testler; sınır durumlarına, muhasebe kurallarına ve güvenlik senaryolarına odaklanır:

| Modül                    | Test Dosyaları                               | Doğrulanan Kritik Kurallar                                                                               |
| ------------------------ | -------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| COGS & Kanal Fiyatlama   | `costing/engine.test.ts`, `channels.test.ts` | 7 kalem hesabı, brüt/net komisyon cebirsel özdeşliği, 4 satış kanalı, `>=%100` marj taşma koruması       |
| Gruplama & Katalog       | `catalog/*.test.ts`, `project-groups/*.ts`   | Türkçe slug, etiket tekilleştirme, maliyet/kâr/stok sızıntı engeli, IDOR ve kapalı katalog `404`         |
| `.3mf` & `.gcode` Okuma  | `parse-3mf.test.ts`, `parse-gcode.test.ts`   | Çoklu tabla XML, purge gramajı, PNG çıkarımı, gerçek örnek `.3mf` okuma, Bambu/Orca/Prusa yorum blokları |
| CIELAB Eşleştirici       | `src/lib/slicer/color-match.test.ts`         | Aynı materyal önceliği, en yakın $\Delta E$ renk, yüksek stok tie-break, `EMPTY/ARCHIVED` elemesi        |
| Zod & Şifre Güvenliği    | `schemas.test.ts`, `password.test.ts`        | `image/svg+xml` XSS reddi, `45 KB` sınırı, güçlü şifre, `scrypt` + `timingSafeEqual`                     |
| Auth Token & Mailer      | `auth-tokens.test.ts`, `mailer.test.ts`      | SHA-256 hash, tek kullanımlık token, Resend API / konsol fallback, HTML-escape ve Open Redirect koruması |
| Auth Akışları            | `auth.test.ts`, `auth-flows.test.ts`         | Opsiyonel/zorunlu doğrulama politikası, anti-enumeration `200`, rate-limit `429`, atomik şifre sıfırlama |
| MRP, Depo & Önbellek     | `mrp.test.ts`, `warehouse/*.test.ts`         | Eksik filament hesabı, alternatif makara, mamul+hammadde varlık özeti, TTL önbellek & in-flight dedup    |
| Finans P&L & CSV Export  | `finance/pnl.test.ts`, `export/csv.test.ts`  | `7d/30d/90d/all` P&L hesabı, fire zararı, UTF-8 BOM + `;` ayraç + Excel Formula Injection koruması       |
| Sunucu Servisleri & IDOR | `src/lib/services/*.test.ts`                 | `userId` izolasyonu, atomik stok düşümü/iade, çift iade engeli, sevkiyat yaşam döngüsü                   |
| UI Bileşenleri & Sayfa   | `*.test.tsx`                                 | `.3mf` yükleme/tabla değişimi, Sanal AMS, Parça/Makara QR, Depo Merkezi, `Ctrl+K` palet, Auth ekranları  |

### Git Hook'ları (Husky + lint-staged)

- **`pre-commit`:** Değişen dosyalarda `eslint --max-warnings=0 --fix`, `prettier --write` ve `vitest related --run`.
- **`pre-push`:** `npm run typecheck && npm run lint && npm run test` — tüm kontroller sıfır hata/uyarı ile geçmeden push engellenir.

---

## Canlı Dağıtım (Dokploy / Docker Compose)

Uygulama **[layercost.ilkayaltinisik.com](https://layercost.ilkayaltinisik.com/)** adresinde Dokploy üzerinde self-hosted PostgreSQL 16 ile çalışmaktadır. Kendi sunucunuzda tek seferde ayağa kaldırmak için:

1. Dokploy'da **Create Service → Compose** seçip bu depoyu ve `./docker-compose.dokploy.yml` dosyasını bağlayın.
2. **Environment** sekmesine `POSTGRES_PASSWORD` (yalnızca harf/rakam önerilir), `AUTH_SECRET` ve `AUTH_URL` değerlerini girin.
3. **Domains** sekmesinde `app` servisini (`Container Port: 3000`, `HTTPS: Let's Encrypt`) domaininize bağlayıp **Deploy** edin.
4. `scripts/docker-entrypoint.sh` açılışta `prisma db push` işlemini otomatik çalıştırır ve `/api/health` ile sağlık kontrolü yapılır.

---

## Yerel Kurulum

### Gereksinimler

- Node.js `>= 20` ve npm `>= 10`
- PostgreSQL veritabanı (önerilen: [Neon](https://neon.tech) — pooled `DATABASE_URL` + direct `DATABASE_URL_UNPOOLED`)

### Adımlar

```bash
# 1. Depoyu klonlayın
git clone https://github.com/ilkay-alti/LayerCost.git
cd LayerCost

# 2. Bağımlılıkları kurun (Husky hook'ları otomatik etkinleşir)
npm install

# 3. Ortam değişkenlerini hazırlayın
cp .env.example .env

# 4. Prisma istemcisini doğrulayın ve üretin
npm run prisma:validate
npm run prisma:generate

# 5. Şemayı PostgreSQL'e uygulayın (isteğe bağlı örnek veri için db:seed)
npx prisma db push
# npm run db:seed

# 6. Geliştirme sunucusunu başlatın
npm run dev
```

### Temel Ortam Değişkenleri

| Değişken                     | Zorunlu | Açıklama                                                                |
| ---------------------------- | :-----: | ----------------------------------------------------------------------- |
| `DATABASE_URL`               |  Evet   | Neon / PostgreSQL çalışma zamanı bağlantı adresi (pooled önerilir)      |
| `DATABASE_URL_UNPOOLED`      |  Evet   | Prisma `directUrl` şema push / migration bağlantı adresi                |
| `AUTH_SECRET`                |  Evet   | Auth.js oturum şifreleme anahtarı (`openssl rand -base64 32`)           |
| `AUTH_URL`                   |  Evet   | Uygulamanın tam URL'si (ör. `http://localhost:3000`)                    |
| `REQUIRE_EMAIL_VERIFICATION` |  Hayır  | `"false"` (varsayılan, isteğe bağlı) veya `"true"` (girişte zorunlu)    |
| `RESEND_API_KEY`             |  Hayır  | Tanımlı değilse geliştirme modunda e-posta bağlantıları konsola yazılır |
| `EMAIL_FROM`                 |  Hayır  | Doğrulanmış gönderen e-posta adresi                                     |

### Faydalı Komutlar

```bash
npm run dev           # Geliştirme sunucusu (Turbopack)
npm run typecheck     # TypeScript strict tip kontrolü
npm run lint          # ESLint 9 kontrolü (--max-warnings=0)
npm run format:check  # Prettier biçim kontrolü
npm run test          # Vitest test paketi (62 dosya / 172 test)
npm run build         # Next.js production derlemesi
```

---

## Lisans

Bu proje portfolyo ve eğitim amaçlı geliştirilmiştir. **MIT** lisansı altında sunulmaktadır.
