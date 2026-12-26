# LayerCost — 3D Baskı Stok ve Maliyet Yönetimi (Micro-SaaS)

![CI](https://github.com/ilkay-alti/layer-cost/actions/workflows/ci.yml/badge.svg)
![Next.js](https://img.shields.io/badge/Next.js-16%20App%20Router-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=flat-square&logo=prisma)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-TDD%20Testler-6E9F18?style=flat-square&logo=vitest&logoColor=white)

**LayerCost**, 3D yazıcı sahipleri ve küçük üretim atölyeleri için geliştirilmiş modern, karanlık tema (dark mode) odaklı bir **filament stok takibi ve gerçekçi üretim maliyeti (COGS) hesaplama** Micro-SaaS uygulamasıdır.

Dilimlenmiş `.3mf` (Bambu Studio / OrcaSlicer) veya `.gcode` (Bambu / Orca / PrusaSlicer) dosyasını tarayıcıya sürükleyip bıraktığınızda **dosyayı sunucuya yüklemeden doğrudan istemci tarafında** analiz eder, **7 kalemli üretim maliyetini ve kâr/satış fiyatını** hesaplar ve baskı sonunda **stoktaki makaralardan otomatik düşüm** yapar.

---

## Pazar Boşluğu ve Karşılaştırma

| Özellik                                       |        **LayerCost**        |    Spoolman     | Craftybase / Filametrics |  SimplyPrint   |
| --------------------------------------------- | :-------------------------: | :-------------: | :----------------------: | :------------: |
| Tarayıcı içi `.3mf` / `.gcode` analizi        | **Var (Çoklu tabla + PNG)** |       Yok       |         Sınırlı          |    Sınırlı     |
| 7 kalemli COGS & pazaryeri komisyon hesabı    |           **Var**           |       Yok       |    Var (Karmaşık ERP)    |     Kısmi      |
| Sanal AMS & otomatik renk eşleştirme (CIELAB) |           **Var**           |       Yok       |           Yok            |     Kısmi      |
| QR etiket & mobil hızlı düşüm                 |    **Var (Termal / A4)**    |    Temel QR     |           Yok            |      Yok       |
| Başarısız baskıda kısmi stok düşümü & iade    |      **Var (Ledger)**       |       Yok       |         Sınırlı          |      Yok       |
| Kayıtsız tek tık Canlı Demo Modu              |           **Var**           | Kurulum gerekir |      Ücretli deneme      | Ücretli deneme |

---

## Çekirdek Özellikler

### 1. Tarayıcı İçi `.3mf` ve `.gcode` Ayrıştırıcı (`src/lib/slicer/`)

- **`.3mf` desteği:** `JSZip` ve `fast-xml-parser` ile sunucuya yükleme olmadan arşiv içindeki `Metadata/slice_info.config` ve `Metadata/plate_*.png` çıkarılır. Çok tablalı dosyalarda her tabla için ayrı süre, ağırlık, purge/flush atığı, `printer_model_id` ve `nozzle_diameters` bilgisi okunur.
- **`.gcode` desteği:** Bambu Studio, OrcaSlicer ve PrusaSlicer yorum bloklarından baskı süresi, filament ağırlıkları, materyal türleri, HEX renk kodları ve gömülü base64 önizleme görseli ayrıştırılır.
- **Akıllı Makara Eşleştirme:** Çıkarılan filamentler, envanterdeki aktif makaralarla **aynı materyal önceliği + CIELAB (ΔE76) renk mesafesi** kullanılarak otomatik eşleştirilir.
- **Güvenli Önizleme Görselleri:** Thumbnail görselleri `<canvas>` ile `<=256×256` WebP data URI formatına küçültülür ve Zod doğrulayıcı katmanında `image/svg+xml` XSS saldırılarına karşı engellenir (`<=45 KB`).

### 2. 7 Kalemli Gerçekçi Üretim Maliyeti (COGS) Motoru (`src/lib/costing/engine.ts`)

1. **Filament + Purge/Flush (Fire):** Model ağırlığı + destekler + çok renkli geçiş/poop atığı.
2. **Elektrik Tüketimi:** $\text{Süre (saat)} \times \text{Yazıcı Gücü (kW)} \times \text{Birim Fiyat (kWh)}$
3. **Makine Amortismanı ve Bakım:** $\text{Alış Fiyatı} / \text{Kullanım Ömrü} + \text{Saatlik Bakım Payı}$
4. **Hata Payı Güvenlik Tamponu:** Baskı risk maliyetine uygulanır:
   $$C_{\text{fail}} = C_{\text{print}} \times \frac{f}{1 - f}$$
5. **İşçilik:** Dilimleme, destek temizleme, montaj süresi $\times$ saatlik işçilik ücreti.
6. **Ek Donanım & Paketleme (BOM):** Yeniden kullanılabilir `SupplyItem` kataloğu (mıknatıs, insert, kutu) ve serbest proje kalemleri.
7. **Hedef Kâr Marjı, Pazaryeri Komisyonu & KDV:**
   - **Brüt satış üzerinden komisyon** (Trendyol / Hepsiburada vb.):
     $$P_{\text{net}} = \frac{\text{COGS}}{1 - m - k(1 + v)}, \quad P_{\text{brüt}} = P_{\text{net}}(1 + v)$$
   - **Net satış üzerinden komisyon:**
     $$P_{\text{net}} = \frac{\text{COGS}}{1 - m - k}, \quad P_{\text{brüt}} = P_{\text{net}}(1 + v)$$
   - Geçersiz oranlarda ($m + k(1+v) \ge 1$) `NaN`/`Infinity` üretilmez; kullanıcıya anlık kırmızı uyarı gösterilir.

### 3. Sanal AMS & Hareket Defteri (Ledger) Tabanlı Makara Stoğu

- Çoklu yazıcı desteği; her yazıcıda `Harici Makara` ve `0–4` adet 4 slotlu AMS ünitesi.
- **1 Makara = En Fazla 1 Slot:** Bir makara başka bir slota takıldığında önceki slottan atomik olarak çıkarılır (veritabanı seviyesinde `AmsSlot.spoolId @unique`).
- **Otomatik Durum Geçişi:** Stok eşiğe göre `ACTIVE → LOW → EMPTY` olarak otomatik güncellenir.
- **Hayalet Gramsız İade Muhasebesi:** Stok yetersizliğinde bakiye `0`'a kırpılır ve `SpoolTransaction.deltaGrams` alanına **gerçekleşen fark** yazılır. Baskı kaydı geri alındığında (`revert`) tam o kadar gramaj iade edilir; çift iade `revertedAt` ve `reversedTransactionId @unique` ile engellenir.

### 4. QR Kodlu Makara Etiketi & Mobil Hızlı Düşüm (`/s/[qrToken]`)

- `qrcode.react` ile her makara için benzersiz QR etiket.
- `@media print` ile **Termal (50×30 mm)** ve **A4 Toplu Izgara** yazdırma desteği.
- Mobil ekrandan tek elle `-10g / -25g / -50g / -100g` düşüm, terazi (dara) senkronizasyonu, AMS atama ve "Makara Tükendi" işaretleme.
- Demo modunda **"QR Okutmayı Simüle Et"** bağlantısı ile anında test edilebilir.

### 5. İzole Canlı Demo Modu (Guest Mode)

- İşverenler veya ziyaretçiler kayıt olmadan tek tıkla **"Demo Modunu Başlat"** diyebilir.
- Aynı `WorkspaceRepository` arayüzü üzerinden `DemoLocalRepository` (`localStorage`) devreye girer; gerçek PostgreSQL/API yoluna birebir eşdeğer (parity) çalışır.
- Paket içinde gerçek bir 2 tablalı örnek dosya bulunur: `public/samples/ornek-cok-renkli.3mf`.

### 6. Toplu Üretim, Müşteri Teklif Kartı & Excel Uyumlu CSV Dışa Aktarma

- **Toplu Üretim Simülatörü (`src/lib/costing/batch.ts`):** `1 / 5 / 10 / 25` adetlik siparişlerde tek seferlik kurulum/hazırlık süresini adede bölerek birim maliyet düşüşünü ve toptan satış fiyatını canlı hesaplar.
- **Müşteri Teklif Kartı (`src/lib/costing/quote-formatter.ts`):** İç COGS maliyetlerini gizleyerek WhatsApp/e-posta için tek tık kopyalanabilir ve yazdırılabilir/PDF teklif özeti üretir.
- **Excel Uyumlu CSV Export (`src/lib/export/csv.ts`):** Makara stoğu ve baskı geçmişini UTF-8 BOM + `;` ayraç ve CSV Formula Injection korumasıyla indirir.
- **Performans:** `next dev --turbopack`, Recharts `next/dynamic` kod bölme, `optimizePackageImports` ve bellek içi önbellekli demo deposu.

### 7. Parça QR Üretim Akışı (`/p/[qrToken]`), Mamul Stok & Satış Noktaları (`/partners`)

- **Akıllı Parça QR Akışı:** Her proje/parça sabit bir QR koda sahiptir (Termal 50×30 mm & A4 etiket). Telefondan okutulduğunda aktif bir baskı (`QUEUED`/`PRINTING`) varsa tek elle **Başlat → Tamamlandı (+Mamul Stok & -Filament) / Hata Oldu (%X)** ekranını açar; aktif baskı yoksa yeni iş emri başlatma, mamul stok düzenleme veya bayiye hızlı teslimat sunar.
- **Mamul Ürün Stok Defteri (`ProductStockTransaction`):** Atölyede üretilen parçaların adedi ve tüm giriş/çıkış hareketleri (üretim, geri alma, doğrudan satış, bayi sevkiyatı, bayi iadesi) izlenir.
- **Satış Noktaları & Konsinye Cari Takibi:** Mağaza, kafe ve toptan bayilere hangi parçadan kaç adet ve kaçtan teslim edildiği, bayide kalan stok, **satış bildirimiyle doğan alacak**, bayiden iade ve tahsilatlar (Nakit / Havale / POS) uçtan uca yönetilir; Excel uyumlu CSV olarak indirilebilir.

### 8. 3 Modüllü ERP Mimarisi (`Üretim · Depo · Dağıtım`), Performans Optimizasyonu, Pre-Flight MRP, Finans P&L & PWA

- **3 Ana Modül Ayrımı (`Üretim · Depo · Dağıtım`):**
  - **1. Üretim (`src/lib/production/`):** Üretim Hattı (`/production` Kanban + MRP + Bakım), Maliyet Hesaplayıcı (`/calculator` + 4 kanallı satış fiyatı matrisi), Sanal AMS (`/ams`), Baskı Kayıtları (`/jobs` durum/arama filtreli).
  - **2. Depo (`src/lib/warehouse/`):** Birleşik Operasyonel Depo Merkezi (`/warehouse` — Mamul + Hammadde toplam TL varlık değeri, kritik mamulden tek tık `Depo → Üretim` iş emri tamamlama, MRP + kritik stok bazlı Filament Tedarik Listesi kopyala/CSV, tek ekrandan `+1/−1` sayım, doğrudan satış ve `-25g/−50g` makara düşümü), Parçalar & Mamul Stok (`/projects`), Makara Stoğu (`/spools`), Donanım / BOM (`/supplies`).
  - **3. Dağıtım (`src/lib/distribution/`):** Satış Noktaları / Bayi (`/partners` konsinye + toptan cari) ve Teslimatlar & Kargo (`/deliveries` sevkiyat yaşam döngüsü `PREPARING → IN_TRANSIT → DELIVERED / CANCELLED`, yazdırılabilir İrsaliye ve Sevkiyat CSV).
- **Üretim Sağlamlığı & Güvenlik:** `next.config.ts` güvenlik başlıkları (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), özel 404/hata/yükleme sınırları (`not-found.tsx`, `error.tsx`, `loading.tsx`) ve `GET /api/health` sağlık kontrolü.
- **Performans & Önbellek Mimarisi (`src/lib/repository/cached-repo.ts`, `GET /api/dashboard`):** Sıfır ek paketli bellek içi TTL önbellek + eşzamanlı istek birleştirme (in-flight deduplication) + mutasyon bazlı anlık geçersiz kılma (invalidation); Dashboard açılışında 7 ayrı çağrı yerine tek `/api/dashboard` isteğiyle tüm alt listelerin önbelleği ısınır. Ağır QR (`qrcode.react`), Komut Paleti, Kamera Tarayıcı ve modal bileşenleri `next/dynamic` ile yalnızca açıldıklarında yüklenir.
- **Pre-Flight MRP & Yazıcı Bakım Saati (`src/lib/production/mrp.ts`):** İş emri açılırken yetersiz filament varsa engelleyici olmayan uyarı ve CIELAB eşleşmeli alternatif makara önerisi sunar; `/production` ekranında aktif işler için toplu eksik filament tablosu ve yazıcıların 300 saatlik bakım sayacı takip edilir.
- **Finansal Kâr-Zarar & Nakit Akışı (`/finance`, `src/lib/finance/pnl.ts`):** `7G / 30G / 90G / Tümü` filtresiyle Gelir − COGS − Başarısız Baskı Fire Zararı = Net Kâr, tahsil edilen nakit vs. açık bayi alacağı, en kârlı parçalar/bayiler ve Excel uyumlu P&L CSV dışa aktarımı.
- **`Ctrl+K` Komut Paleti & Sıfır Bağımlılıklı Kamera QR Tarayıcı:** Her ekrandan `Ctrl+K` / `⌘K` ile parça, makara, bayi, aktif iş, Depo Merkezi veya doğrudan QR kodu (`LC-PART-*` / `LC-*`) arayarak anında zıplayın; tarayıcının yerel `BarcodeDetector` API'si ile canlı kameradan QR okutun.
- **PWA, JSON Yedekleme & CI/CD:** `src/app/manifest.ts` ile atölye telefon/tabletine ana ekran uygulaması olarak kurulabilir; `/settings` ekranından Demo çalışma alanı JSON olarak yedeklenip geri yüklenebilir; `.github/workflows/ci.yml` her push/PR'da tam doğrulama çalıştırır.

---

## Sistem Mimarisi

```mermaid
flowchart LR
  subgraph Client["Tarayıcı (Next.js App Router)"]
    UI["Karanlık Tema UI\n(Tailwind v4 + Recharts)"]
    Parser[".3mf / .gcode Ayrıştırıcı\n(JSZip + fast-xml-parser)"]
    Engine["7 Kalemli COGS Motoru\n(Saf TypeScript)"]
    Repo["WorkspaceRepository Arayüzü"]
  end

  subgraph Demo["İzole Demo Modu"]
    Local["DemoLocalRepository\n(localStorage + Reset)"]
  end

  subgraph Server["Canlı Sunucu (Node Runtime)"]
    Auth["Auth.js v5\n(Split Config + scrypt)"]
    API["Next.js API Route Handlers\n(Zod Doğrulama + IDOR Koruması)"]
    Service["inventory-service\n(Atomik $transaction)"]
    DB[("PostgreSQL\n(Prisma ORM)")]
  end

  UI --> Parser --> Engine
  UI --> Repo
  Repo -- "Demo Çerezi" --> Local
  Repo -- "Oturumlu" --> API
  API --> Auth
  API --> Service --> DB
```

---

## Klasör Yapısı

```text
├── .github/workflows/ci.yml     # GitHub Actions CI (Prisma, typecheck, lint, format, test, build)
├── prisma/
│   ├── schema.prisma            # PostgreSQL veri modeli (Auth, AMS, Spool, Ledger, Project, PrintJob, Bayi & Teslimat)
│   └── seed.ts                  # İdempotent canlı PostgreSQL demo verisi (demo@layercost.app / demo1234)
├── public/
│   ├── icon.svg                 # PWA uygulama ikonu
│   └── samples/
│       └── ornek-cok-renkli.3mf # 2 tablalı gerçek test/demo .3mf dosyası
├── scripts/
│   └── generate-sample-3mf.mjs  # Örnek .3mf dosyasını üreten Node betiği
├── src/
│   ├── auth.config.ts           # Edge-safe Auth.js v5 yapılandırması
│   ├── auth.ts                  # Node runtime Auth.js v5 + PrismaAdapter
│   ├── proxy.ts                 # Next.js 16 rota koruması + Demo modu geçişi
│   ├── app/
│   │   ├── manifest.ts          # PWA web manifest (standalone dark)
│   │   ├── (marketing)/page.tsx # Açılış sayfası & Tek tık Demo CTA
│   │   ├── (auth)/              # Giriş & Kayıt sayfaları
│   │   ├── (dashboard)/         # Dashboard, Finance, Production, Warehouse, Calculator, Projects, Partners, Deliveries, Jobs, Spools, AMS, Supplies, Settings
│   │   ├── p/[qrToken]/page.tsx # 3 Aşamalı mobil Parça QR üretim & dağıtım ekranı
│   │   ├── s/[qrToken]/page.tsx # Mobil Makara QR hızlı düşüm ekranı
│   │   └── api/                 # RESTful Next.js Route Handlers
│   ├── components/              # UI primitifleri, Komut Paleti, Kamera QR, AMS, Hesaplayıcı ve Grafikler
│   ├── hooks/use-workspace.tsx  # ApiRepository / DemoLocalRepository seçici provider + JSON yedekleme
│   └── lib/
│       ├── costing/             # 7 kalemli COGS, toplu üretim ve teklif motorları
│       ├── production/          # Üretim modülü: Pre-Flight MRP, bakım saati, COGS & slicer barrel
│       ├── warehouse/           # Depo modülü: Mamul + Hammadde özet motoru ve stok servisleri
│       ├── distribution/        # Dağıtım modülü: Bayi, konsinye ve teslimat yaşam döngüsü barrel
│       ├── finance/             # P&L ve nakit akışı analiz motoru
│       ├── qr/                  # QR token ve URL çözümleyici
│       ├── export/              # UTF-8 BOM + Formula Injection korumalı CSV dışa aktarıcı
│       ├── slicer/              # .3mf / .gcode ayrıştırıcıları, CIELAB eşleştirici
│       ├── validators/          # Zod şemaları (XSS/boyut korumalı)
│       ├── repository/          # Demo ve API repository implementasyonları
│       └── services/            # Atomik envanter, üretim ve teslimat servisleri
```

---

## Yerel Kurulum

### Gereksinimler

- Node.js `>= 20`
- npm `>= 10`
- (İsteğe bağlı) Canlı veritabanı modu için PostgreSQL (Neon / Supabase / yerel)

### Adımlar

```bash
# 1. Depoyu klonlayın
git clone https://github.com/ilkay-alti/LayerCost.git
cd LayerCost

# 2. Bağımlılıkları kurun (Husky hook'ları otomatik etkinleşir)
npm install

# 3. Ortam değişkenlerini hazırlayın
cp .env.example .env

# 4. Prisma istemcisini üretin
npm run prisma:validate
npm run prisma:generate

# (Canlı PostgreSQL bağladıysanız şemayı uygulayın ve örnek veriyi yükleyin)
# npx prisma migrate dev --name init
# npm run db:seed   # demo@layercost.app / demo1234

# 5. Geliştirme sunucusunu başlatın
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açıp **"Tek Tıkla Demo Modunu Başlat"** butonuyla veritabanı bağlantısı olmadan tüm özellikleri deneyebilirsiniz.

---

## Kalite Kapıları ve Test Stratejisi (TDD)

Projede her çekirdek modül için **sınır durumları, muhasebe kuralları ve güvenlik (XSS/IDOR)** doğrulamalarına odaklanan Vitest + Testing Library testleri bulunur:

| Modül                    | Test Dosyası                                 | Doğrulanan Kritik Kurallar                                                                                  |
| ------------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| COGS & Fiyatlandırma     | `src/lib/costing/engine.test.ts`             | 7 kalem hesabı, brüt/net komisyon cebirsel özdeşliği, `>=%100` marj koruması, sıfır süre/ömür               |
| `.3mf` Ayrıştırıcı       | `src/lib/slicer/parse-3mf.test.ts`           | Çoklu tabla, tek tabla XML, purge gramajı, PNG çıkarımı, gerçek örnek `.3mf` okuma, bozuk ZIP hatası        |
| `.gcode` Ayrıştırıcı     | `src/lib/slicer/parse-gcode.test.ts`         | Bambu/Orca/PrusaSlicer başlık/dipnot varyantları, gömülü thumbnail, boş dosya reddi                         |
| CIELAB Eşleştirici       | `src/lib/slicer/color-match.test.ts`         | Aynı materyal önceliği, en yakın ΔE renk, yüksek stok tie-break, `EMPTY/ARCHIVED` elemesi                   |
| Zod Doğrulayıcılar       | `src/lib/validators/schemas.test.ts`         | `image/svg+xml` XSS reddi, `45 KB` sınırı, HEX, negatif ağırlık, `FAILED %1–100` kuralı                     |
| Şifre Güvenliği          | `src/lib/password.test.ts`                   | `scrypt` rastgele salt, `timingSafeEqual`, bozuk hash reddi                                                 |
| Demo Repository          | `src/lib/repository/demo-repo.test.ts`       | `ACTIVE→LOW→EMPTY`, 1-makara-1-slot, hayalet gramsız iade, konsinye/tahsilat, JSON yedekleme/geri yükleme   |
| Pre-Flight MRP           | `src/lib/production/mrp.test.ts`             | Tek iş ve toplu aktif iş filament eksikliği, CIELAB alternatif makara önerisi, yazıcı bakım saati sayacı    |
| Finansal P&L             | `src/lib/finance/pnl.test.ts`                | `7d/30d/90d/all` dönem filtresi, Gelir−COGS−Fire Zararı, geri alınan baskı dışlaması, parça/bayi sıralaması |
| CSV Dışa Aktarma         | `src/lib/export/csv.test.ts`                 | UTF-8 BOM, `;` ayraç, Excel Formula Injection (`=`, `+`, `-`, `@`) koruması, P&L ve bayi CSV çıktıları      |
| Sunucu Servisleri        | `src/lib/services/*.test.ts`                 | IDOR koruması, atomik stok düşümü/iade, teslimat aşamaları (`PREPARING→IN_TRANSIT→DELIVERED/CANCELLED`)     |
| Depo, Tedarik & Önbellek | `warehouse/*.test.ts`, `cached-repo.test.ts` | Mamul+Hammadde varlık hesabı, MRP+kritik tedarik listesi, TTL önbellek, in-flight dedup, invalidation       |
| Çok Kanallı Fiyatlama    | `src/lib/costing/channels.test.ts`           | Doğrudan, Etsy, Trendyol/HB ve Konsinye kanal fiyatları, brüt/net marj özdeşliği, taşma koruması            |
| UI Bileşenleri           | `*.test.tsx`                                 | `.3mf` yükleme/tabla değişimi, Sanal AMS, Makara/Parça QR, Depo Merkezi (`/warehouse`), `Ctrl+K` palet      |

### Git Hook'ları (Husky + lint-staged)

- **`pre-commit`:** Değişen dosyalarda `eslint --max-warnings=0 --fix`, `prettier --write` ve `vitest related --run`.
- **`pre-push`:** `npm run typecheck && npm run lint && npm run test` — tüm kontroller sıfır hata ve sıfır uyarıyla geçmeden push yapılmasına izin verilmez.

### Faydalı Komutlar

```bash
npm run dev           # Geliştirme sunucusu
npm run typecheck     # TypeScript strict tip kontrolü
npm run lint          # ESLint 9 kontrolü (--max-warnings=0)
npm run format:check  # Prettier biçim kontrolü
npm run test          # Vitest test paketi
npm run build         # Next.js production derlemesi
```

---

## Lisans

Bu proje portfolyo ve eğitim amaçlı geliştirilmiştir. MIT lisansı altında sunulmaktadır.
