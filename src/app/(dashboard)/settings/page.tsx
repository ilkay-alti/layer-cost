'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Plus, Trash2, Upload, Wrench } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { CURRENCY_CODES } from '@/lib/validators/schemas';
import { computePrinterMaintenanceStats } from '@/lib/production/mrp';
import { formatCurrency } from '@/lib/format';
import type { PrinterDTO, PrintJobDTO, UserSettingsDTO } from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, Input, Label, Modal, Select } from '@/components/ui/primitives';

export default function SettingsPage() {
  const { toast } = useToast();
  const {
    repo,
    isDemo,
    isReady,
    refreshTrigger,
    notifyChanged,
    exportDemoJson,
    importDemoJson,
  } = useWorkspace();
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [printers, setPrinters] = useState<PrinterDTO[]>([]);
  const [jobs, setJobs] = useState<PrintJobDTO[]>([]);
  const [savedBanner, setSavedBanner] = useState(false);
  const [printerModal, setPrinterModal] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Yeni yazıcı formu
  const [pName, setPName] = useState('');
  const [pBrand, setPBrand] = useState('Bambu Lab');
  const [pModelId, setPModelId] = useState('');
  const [pPower, setPPower] = useState('120');
  const [pPrice, setPPrice] = useState('35000');
  const [pLife, setPLife] = useState('3000');
  const [pMaint, setPMaint] = useState('4');
  const [pAmsCount, setPAmsCount] = useState('1');

  const load = useCallback(async () => {
    const [s, p, j] = await Promise.all([
      repo.getSettings(),
      repo.listPrinters(),
      repo.listJobs(),
    ]);
    setSettings(s);
    setPrinters(p);
    setJobs(j);
  }, [repo]);

  const maintenanceByPrinter = useMemo(() => {
    const stats = computePrinterMaintenanceStats(printers, jobs);
    return new Map(stats.map((st) => [st.printerId, st]));
  }, [printers, jobs]);

  const handleExportDemoJson = () => {
    const raw = exportDemoJson();
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `layercost-demo-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast({
      title: 'Demo yedeği indirildi',
      description: 'Tüm demo çalışma alanınız JSON olarak dışa aktarıldı.',
    });
  };

  const handleImportDemoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      importDemoJson(text);
      await load();
      toast({
        title: 'Yedek geri yüklendi',
        description: `${file.name} başarıyla içe aktarıldı.`,
      });
    } catch (err) {
      toast({
        title: 'Yedek geri yüklenemedi',
        description: err instanceof Error ? err.message : 'Dosya okunamadı.',
        tone: 'error',
      });
    }
  };

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const updated = await repo.updateSettings(settings);
    setSettings(updated);
    setSavedBanner(true);
    notifyChanged();
    toast({ title: 'Ayarlar güncellendi' });
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleAddPrinter = async (e: React.FormEvent) => {
    e.preventDefault();
    await repo.createPrinter({
      name: pName,
      brand: pBrand,
      modelId: pModelId || null,
      nozzleDiameterMm: 0.4,
      powerWatts: Number.parseInt(pPower, 10) || 120,
      purchasePrice: Number.parseFloat(pPrice) || 30000,
      lifespanHours: Number.parseInt(pLife, 10) || 3000,
      maintenancePerHour: Number.parseFloat(pMaint) || 4,
      amsUnitCount: Number.parseInt(pAmsCount, 10) || 0,
    });
    setPrinterModal(false);
    setPName('');
    setPModelId('');
    notifyChanged();
    await load();
  };

  if (!settings) {
    return <Card className="h-64 animate-pulse bg-zinc-900/60" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
          Ayarlar & Yazıcı Filosu
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Varsayılan maliyet parametrelerini, para birimini ve 3D yazıcı profillerinizi yönetin.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-100">
              Maliyet ve Para Birimi Varsayılanları
            </h2>
            {savedBanner ? (
              <Badge tone="emerald">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Kaydedildi
              </Badge>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="st-currency">Para Birimi</Label>
              <Select
                id="st-currency"
                value={settings.currency}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    currency: e.target.value as UserSettingsDTO['currency'],
                  })
                }
              >
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-kwh">Elektrik ({settings.currency} / kWh)</Label>
              <Input
                id="st-kwh"
                type="number"
                step="0.01"
                value={settings.electricityRatePerKwh}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    electricityRatePerKwh: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-labor">Saatlik İşçilik ({settings.currency})</Label>
              <Input
                id="st-labor"
                type="number"
                step="1"
                value={settings.hourlyLaborRate}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    hourlyLaborRate: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-low">Kritik Stok Eşiği (g)</Label>
              <Input
                id="st-low"
                type="number"
                min={10}
                value={settings.lowStockThresholdGrams}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    lowStockThresholdGrams: Number.parseInt(e.target.value, 10) || 150,
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="st-fail">Varsayılan Hata Payı (%)</Label>
              <Input
                id="st-fail"
                type="number"
                min={0}
                max={50}
                value={settings.defaultFailureRatePct}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultFailureRatePct: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-margin">Varsayılan Kâr Marjı (%)</Label>
              <Input
                id="st-margin"
                type="number"
                min={0}
                max={95}
                value={settings.defaultProfitMarginPct}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultProfitMarginPct: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-fee">Pazaryeri Komisyonu (%)</Label>
              <Input
                id="st-fee"
                type="number"
                min={0}
                max={60}
                value={settings.defaultMarketplaceFeePct}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultMarketplaceFeePct: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="st-vat">KDV Oranı (%)</Label>
              <Input
                id="st-vat"
                type="number"
                min={0}
                max={50}
                value={settings.defaultVatPct}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultVatPct: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={settings.marketplaceFeeOnGross}
              onChange={(e) =>
                setSettings({ ...settings, marketplaceFeeOnGross: e.target.checked })
              }
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-950 accent-amber-500"
            />
            Pazaryeri komisyonu KDV dahil brüt satış fiyatı üzerinden hesaplanır
          </label>

          <div className="flex justify-end">
            <Button type="submit">Ayarları Kaydet</Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              Yazıcılar & Amortisman Profilleri
            </h2>
            <p className="text-xs text-zinc-400">
              Her yazıcı için saatlik amortisman ve bakım maliyeti otomatik hesaplanır.
            </p>
          </div>
          <Button size="sm" onClick={() => setPrinterModal(true)}>
            <Plus className="h-4 w-4" />
            Yazıcı Ekle
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {printers.map((printer) => {
            const amsCount = printer.amsUnits.filter((u) => u.type === 'AMS').length;
            const hourlyDep =
              printer.lifespanHours > 0 ? printer.purchasePrice / printer.lifespanHours : 0;
            return (
              <div
                key={printer.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-100">{printer.name}</p>
                    <p className="text-xs text-zinc-400">
                      {printer.brand}
                      {printer.modelId ? ` · ${printer.modelId}` : ''} · {amsCount} AMS
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={async () => {
                      await repo.deletePrinter(printer.id);
                      notifyChanged();
                      await load();
                    }}
                    title="Yazıcıyı sil"
                  >
                    <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                  </Button>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-zinc-400">
                  <div>
                    <span className="block text-zinc-500">Güç</span>
                    <span className="font-mono text-zinc-200">{printer.powerWatts} W</span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Amortisman</span>
                    <span className="font-mono text-zinc-200">
                      {formatCurrency(hourlyDep, settings.currency)}/sa
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-500">Bakım</span>
                    <span className="font-mono text-zinc-200">
                      {formatCurrency(printer.maintenancePerHour, settings.currency)}/sa
                    </span>
                  </div>
                </div>
                {(() => {
                  const st = maintenanceByPrinter.get(printer.id);
                  if (!st) return null;
                  return (
                    <div className="mt-3 border-t border-zinc-800/80 pt-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1 text-zinc-400">
                          <Wrench className="h-3 w-3 text-cyan-400" />
                          Çalışma:{' '}
                          <strong className="font-mono text-zinc-200">
                            {st.totalHours} sa
                          </strong>
                          <span className="text-zinc-500">(Ömür %{st.lifespanUsedPct})</span>
                        </span>
                        <Badge
                          tone={
                            st.health === 'OVERDUE'
                              ? 'red'
                              : st.health === 'SOON'
                                ? 'amber'
                                : 'emerald'
                          }
                          className="text-[10px]"
                        >
                          {st.health === 'OVERDUE'
                            ? 'Bakım Zamanı'
                            : st.health === 'SOON'
                              ? `Bakıma ${st.hoursUntilMaintenance} sa`
                              : `Sonraki bakım ${st.hoursUntilMaintenance} sa`}
                        </Badge>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className={`h-full rounded-full ${
                            st.health === 'OVERDUE'
                              ? 'bg-red-500'
                              : st.health === 'SOON'
                                ? 'bg-amber-400'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(4, st.cycleProgressPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </Card>

      {isDemo ? (
        <Card className="border-amber-500/25 bg-amber-500/5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Demo Veri Yedekleme & Geri Yükleme (JSON)
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Tarayıcıdaki demo makara, proje, baskı ve bayi verilerinizi JSON olarak dışa
                aktarın veya başka bir cihaza aktarın.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={handleExportDemoJson}>
                <Download className="h-4 w-4" />
                JSON Yedek İndir
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => importInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                JSON Yedek Geri Yükle
              </Button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleImportDemoFile}
              />
            </div>
          </div>
        </Card>
      ) : null}

      <Modal
        open={printerModal}
        onClose={() => setPrinterModal(false)}
        title="Yeni Yazıcı Ekle"
        description="Harici makara tutucusu ve seçtiğiniz sayıda 4 slotlu AMS otomatik oluşturulur."
      >
        <form onSubmit={handleAddPrinter} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pr-name">Yazıcı Adı</Label>
              <Input
                id="pr-name"
                required
                placeholder="ör. Bambu Lab P1S"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-brand">Marka</Label>
              <Input id="pr-brand" value={pBrand} onChange={(e) => setPBrand(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pr-model">Model ID (.3mf eşleşmesi)</Label>
              <Input
                id="pr-model"
                placeholder="ör. C12"
                value={pModelId}
                onChange={(e) => setPModelId(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-ams">AMS Ünite Sayısı</Label>
              <Select
                id="pr-ams"
                value={pAmsCount}
                onChange={(e) => setPAmsCount(e.target.value)}
              >
                <option value="0">0 (Yalnızca Harici)</option>
                <option value="1">1 AMS (4 Slot)</option>
                <option value="2">2 AMS (8 Slot)</option>
                <option value="3">3 AMS (12 Slot)</option>
                <option value="4">4 AMS (16 Slot)</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pr-power">Ortalama Güç (W)</Label>
              <Input
                id="pr-power"
                type="number"
                value={pPower}
                onChange={(e) => setPPower(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-price">Alış Fiyatı ({settings.currency})</Label>
              <Input
                id="pr-price"
                type="number"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pr-life">Kullanım Ömrü (saat)</Label>
              <Input
                id="pr-life"
                type="number"
                value={pLife}
                onChange={(e) => setPLife(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-maint">Bakım ({settings.currency}/saat)</Label>
              <Input
                id="pr-maint"
                type="number"
                step="0.1"
                value={pMaint}
                onChange={(e) => setPMaint(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPrinterModal(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Yazıcıyı Kaydet</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
