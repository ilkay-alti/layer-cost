'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Box,
  Calculator,
  Factory,
  FileArchive,
  Layers,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Warehouse,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { Badge, Button, Card } from '@/components/ui/primitives';

const PILLARS = [
  {
    step: '1. Üretim',
    icon: Factory,
    tone: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
    title: '.3mf Analizi, Kanban & Sanal AMS',
    description:
      'Tarayıcıda .3mf/.gcode ayrıştırın, 7 kalemli COGS ve 4 kanallı satış fiyatını hesaplayın; Kanban hattında Pre-Flight MRP ve yazıcı bakım saatiyle üretimi yönetin.',
    target: '/production',
    cta: 'Üretim Hattını Gör',
  },
  {
    step: '2. Depo',
    icon: Warehouse,
    tone: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    title: 'Mamul + Hammadde Deposu & Tedarik',
    description:
      'Hem bitmiş parça stoğunu hem filament makaralarını tek Depo Merkezinde görün; kritik mamulden tek tıkla üretim emri açın, filament tedarik listesini kopyalayın.',
    target: '/warehouse',
    cta: 'Depo Merkezini Gör',
  },
  {
    step: '3. Dağıtım',
    icon: Store,
    tone: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    title: 'Konsinye Bayi, Sevkiyat & İrsaliye',
    description:
      'Mağaza ve toptan bayilere sevk edin, kargo yaşam döngüsünü izleyin, satış bildirimiyle doğan alacakları ve tahsilatları kuruşu kuruşuna takip edin.',
    target: '/partners',
    cta: 'Dağıtımı Gör',
  },
];

const FEATURES = [
  {
    icon: FileArchive,
    title: 'Tarayıcı İçi .3mf / .gcode Analizörü',
    description:
      'Sunucuya yükleme yapmadan JSZip + fast-xml-parser ile çoklu tabla süreleri, çok renkli gramajlar, purge/poop atığı ve önizleme görseli anında okunur.',
  },
  {
    icon: Calculator,
    title: '7 Kalemli COGS & Çok Kanallı Fiyatlama',
    description:
      'Filament + fire, elektrik, amortisman + bakım, hata tamponu, işçilik, BOM ve Doğrudan / Etsy / Trendyol / Konsinye kanal fiyatları tek ekranda.',
  },
  {
    icon: QrCode,
    title: 'Çift QR (Makara + Parça) & Kamera Tarayıcı',
    description:
      '50×30mm termal ve A4 QR etiket yazdırın; yerel kamera tarayıcı veya Ctrl+K ile aktif baskıyı tamamlayın, hata bildirin ya da makaradan hızlı düşüm yapın.',
  },
  {
    icon: Layers,
    title: 'Sanal AMS, Pre-Flight MRP & Bakım Sayacı',
    description:
      'Çoklu yazıcı ve 0–4 AMS slotunda CIELAB renk eşleştirmesi, iş emri öncesi yetersiz filament uyarısı ve 300 saatlik yazıcı bakım takibi.',
  },
  {
    icon: TrendingUp,
    title: 'Finansal Kâr-Zarar (P&L) & Nakit Akışı',
    description:
      '7G / 30G / 90G dönem filtresiyle Gelir − COGS − Başarısız Baskı Fire Zararı = Net Kâr, açık bayi alacakları ve Excel uyumlu CSV raporları.',
  },
  {
    icon: Warehouse,
    title: 'Hızlı, PWA Kurulabilir & Sıfır Kayıtlı Demo',
    description:
      'Önbellekli veri katmanı, tembel yüklenen modallar, mobil PWA desteği ve JSON yedekleme/geri yükleme ile atölye telefonunda anında çalışır.',
  },
];

const COST_ITEMS = [
  '1. Filament + Purge/Flush (poop) atığı',
  '2. Elektrik tüketimi (süre × kW × birim fiyat)',
  '3. Makine amortismanı & saatlik bakım payı',
  '4. Ayarlanabilir hata payı tamponu (%0–50)',
  '5. İşçilik süresi (dilimleme, destek, montaj)',
  '6. Ek donanım & paketleme (mıknatıs, insert, kutu)',
  '7. Hedef kâr marjı, kanal komisyonu & KDV',
];

export default function LandingPage() {
  const router = useRouter();
  const { enterDemoMode } = useWorkspace();

  const handleStartDemo = (targetPath = '/dashboard') => {
    enterDemoMode();
    router.push(targetPath);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-zinc-950">
              <Box className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold leading-none tracking-tight">
                LayerCost
              </span>
              <span className="text-[10px] text-zinc-500">Üretim · Depo · Dağıtım</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Giriş Yap
              </Button>
            </Link>
            <Button size="sm" onClick={() => handleStartDemo('/dashboard')}>
              <Sparkles className="h-4 w-4" />
              Canlı Demo
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="amber" className="mb-5">
            3D Baskı Atölyeleri İçin Uçtan Uca Micro-SaaS
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-50 sm:text-5xl lg:text-6xl">
            Üretimden Depoya ve Bayiye{' '}
            <span className="text-amber-400">Tek Ekrandan Hakim Olun</span>
          </h1>
          <p className="mt-6 text-lg text-zinc-400">
            .3mf veya .gcode dosyanızı tarayıcıya sürükleyin; 7 kalemli üretim maliyetini ve 4
            satış kanalının fiyatını hesaplayın, QR ile üretim/stok yönetin ve konsinye bayi
            tahsilatlarını takip edin.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              onClick={() => handleStartDemo('/dashboard')}
              className="w-full sm:w-auto"
            >
              Tek Tıkla Demo Modunu Başlat
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => handleStartDemo('/calculator')}
              className="w-full sm:w-auto"
            >
              <Calculator className="h-4 w-4" />
              .3mf Hesaplayıcıyı Dene
            </Button>
            <Link href="/register" className="w-full sm:w-auto">
              <Button variant="ghost" size="lg" className="w-full">
                Hesap Oluştur
              </Button>
            </Link>
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Kayıt gerektirmez; hazır makaralar, Sanal AMS, örnek .3mf dosyası, aktif iş emri ve
            konsinye bayilerle gelir.
          </p>
        </div>

        {/* 3 Modüllü İş Akışı */}
        <section className="mt-16 grid gap-5 lg:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card
                key={pillar.step}
                className="flex flex-col justify-between p-6 transition-colors hover:border-zinc-700"
              >
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${pillar.tone}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge tone="default">{pillar.step}</Badge>
                  </div>
                  <h2 className="text-base font-bold text-zinc-100">{pillar.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {pillar.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartDemo(pillar.target)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300"
                >
                  {pillar.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </Card>
            );
          })}
        </section>

        {/* 6 Çekirdek Özellik */}
        <section className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="p-5 transition-colors hover:border-zinc-700">
                <div className="mb-3.5 flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-400">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-base font-semibold text-zinc-100">{feat.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {feat.description}
                </p>
              </Card>
            );
          })}
        </section>

        <section className="mt-16 grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <h3 className="text-lg font-semibold text-zinc-100">
              7 Kalemli Gerçekçi COGS Formülü
            </h3>
            <p className="mt-1 text-sm text-zinc-400">
              Basit &quot;gram × fiyat&quot; hesabı yerine gerçek atölye kârlılığınızı görün.
            </p>
            <ul className="mt-5 space-y-2.5">
              {COST_ITEMS.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3.5 py-2 text-sm text-zinc-200"
                >
                  {item}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="flex flex-col justify-between p-6">
            <div>
              <h3 className="text-lg font-semibold text-zinc-100">
                Mevcut Araçlardan Farkımız
              </h3>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                    <tr>
                      <th className="py-2 pr-3">Özellik</th>
                      <th className="py-2 px-2 text-amber-400">LayerCost</th>
                      <th className="py-2 px-2">Spoolman</th>
                      <th className="py-2 pl-2">ERP Araçları</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70 text-zinc-300">
                    <tr>
                      <td className="py-2.5 pr-3">Tarayıcı içi .3mf / .gcode</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-500">Yok</td>
                      <td className="pl-2 text-zinc-500">Sınırlı</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">7 kalem COGS + 4 kanal fiyat</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-500">Yok</td>
                      <td className="pl-2 text-zinc-400">Karmaşık</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Sanal AMS & Pre-Flight MRP</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-500">Yok</td>
                      <td className="pl-2 text-zinc-500">Yok</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Çift QR + Kamera Tarayıcı</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-400">Temel</td>
                      <td className="pl-2 text-zinc-500">Yok</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Depo + Konsinye Bayi + P&amp;L</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-500">Yok</td>
                      <td className="pl-2 text-zinc-400">Pahalı</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Tek Tık Demo &amp; PWA</td>
                      <td className="px-2 font-semibold text-emerald-400">Var</td>
                      <td className="px-2 text-zinc-500">Kurulum</td>
                      <td className="pl-2 text-zinc-500">Ücretli</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <Button className="mt-6 w-full" onClick={() => handleStartDemo('/dashboard')}>
              Demo Çalışma Alanına Gir
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        </section>
      </main>
    </div>
  );
}
