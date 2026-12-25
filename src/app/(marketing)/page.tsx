'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Box,
  Calculator,
  FileArchive,
  Layers,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { Badge, Button, Card } from '@/components/ui/primitives';

const FEATURES = [
  {
    icon: FileArchive,
    title: 'Tarayıcı İçi .3mf / .gcode Analizörü',
    description:
      'Sunucuya dosya yüklemeden JSZip ile Metadata/slice_info.config ayrıştırılır; süre, çok renkli gramaj, purge/poop atığı ve önizleme görseli anında çıkar.',
  },
  {
    icon: Calculator,
    title: '7 Kalemli Gerçekçi COGS Motoru',
    description:
      'Filament + fire, elektrik, amortisman + bakım, hata payı güvenlik marjı, işçilik, donanım (BOM) ve brüt/net pazaryeri komisyonu + KDV hesabı.',
  },
  {
    icon: Layers,
    title: 'Sanal AMS & Makara Stok Takibi',
    description:
      'Çoklu yazıcı ve 0–4 AMS ünitesiyle hangi makaranın hangi slotta olduğunu görün. Kritik stok eşiği ve otomatik stok düşüm defteri (ledger) ile kontrolü kaybetmeyin.',
  },
  {
    icon: QrCode,
    title: 'QR Kodlu Makara Etiketi',
    description:
      '50×30mm termal ve A4 toplu etiket yazdırın; telefondan okutunca hızlı gramaj düşümü, tartım senkronu ve AMS atama ekranı açılsın.',
  },
];

const COST_ITEMS = [
  '1. Filament + Purge/Flush (poop) atığı',
  '2. Elektrik tüketimi (süre × kW × birim fiyat)',
  '3. Makine amortismanı & saatlik bakım payı',
  '4. Ayarlanabilir hata payı tamponu (%0–50)',
  '5. İşçilik süresi (dilimleme, destek, montaj)',
  '6. Ek donanım & paketleme (mıknatıs, insert, kutu)',
  '7. Hedef kâr marjı, pazaryeri komisyonu & KDV',
];

export default function LandingPage() {
  const router = useRouter();
  const { enterDemoMode } = useWorkspace();

  const handleStartDemo = () => {
    enterDemoMode();
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-zinc-950">
              <Box className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">LayerCost</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Giriş Yap
              </Button>
            </Link>
            <Button size="sm" onClick={handleStartDemo}>
              <Sparkles className="h-4 w-4" />
              Canlı Demo
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="amber" className="mb-5">
            Bambu Studio & OrcaSlicer için Micro-SaaS
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-50 sm:text-5xl lg:text-6xl">
            3D Baskılarınızda Gerçek Maliyeti{' '}
            <span className="text-amber-400">Tek Tıkla Hesaplayın</span>
          </h1>
          <p className="mt-6 text-lg text-zinc-400">
            .3mf veya .gcode dosyanızı tarayıcıya sürükleyin; 7 kalemli üretim maliyetini
            (COGS), önerilen satış fiyatını görün ve makara stoğunuzdan otomatik düşüm yapın.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" onClick={handleStartDemo} className="w-full sm:w-auto">
              Tek Tıkla Demo Modunu Başlat
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Link href="/register" className="w-full sm:w-auto">
              <Button variant="secondary" size="lg" className="w-full">
                Ücretsiz Hesap Oluştur
              </Button>
            </Link>
          </div>
          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Demo modu kayıt gerektirmez; hazır makaralar, Sanal AMS ve örnek .3mf dosyasıyla
            gelir.
          </p>
        </div>

        <section className="mt-20 grid gap-5 sm:grid-cols-2">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="p-6 transition-colors hover:border-zinc-700">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-semibold text-zinc-100">{feat.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{feat.description}</p>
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
                      <td className="py-2.5 pr-3">Tarayıcı içi .3mf okuma</td>
                      <td className="py-2.5 px-2 text-emerald-400">Var</td>
                      <td className="py-2.5 px-2 text-zinc-500">Yok</td>
                      <td className="py-2.5 pl-2 text-zinc-500">Sınırlı</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">7 kalemli COGS & kâr marjı</td>
                      <td className="py-2.5 px-2 text-emerald-400">Var</td>
                      <td className="py-2.5 px-2 text-zinc-500">Yok</td>
                      <td className="py-2.5 pl-2 text-zinc-300">Karmaşık</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Sanal AMS & QR etiket</td>
                      <td className="py-2.5 px-2 text-emerald-400">Var</td>
                      <td className="py-2.5 px-2 text-zinc-300">Temel QR</td>
                      <td className="py-2.5 pl-2 text-zinc-500">Yok</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3">Kayıtsız canlı demo</td>
                      <td className="py-2.5 px-2 text-emerald-400">Tek tık</td>
                      <td className="py-2.5 px-2 text-zinc-500">Kurulum</td>
                      <td className="py-2.5 pl-2 text-zinc-500">Ücretli</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <Button className="mt-6 w-full" onClick={handleStartDemo}>
              Hemen Örnek .3mf ile Test Et
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        </section>
      </main>
    </div>
  );
}
