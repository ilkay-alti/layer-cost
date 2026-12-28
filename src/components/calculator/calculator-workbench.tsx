'use client';

import dynamic from 'next/dynamic';
import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileArchive,
  FileText,
  Layers,
  Play,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { calculateBatchTiers } from '@/lib/costing/batch';
import { calculateChannelPricing } from '@/lib/costing/channels';
import { calculateCogs, type CogsInput } from '@/lib/costing/engine';
import { formatCurrency, formatDuration, formatGrams, formatPercent } from '@/lib/format';
import { matchFilamentToSpool } from '@/lib/slicer/color-match';
import type { FilamentMaterial, ParsedPlate, ParsedSliceResult } from '@/lib/slicer/types';
import { FILAMENT_MATERIALS, SUPPLY_CATEGORIES } from '@/lib/constants';
import type {
  CreatePrintJobInput,
  CreateProjectGroupInput,
  CreateProjectInput,
  PrinterDTO,
  ProjectBomItemDTO,
  ProjectDTO,
  ProjectFilamentDTO,
  ProjectGroupDTO,
  SpoolDTO,
  SupplyItemDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { GroupTagPicker } from '@/components/projects/group-tag-picker';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, Input, Label, Select } from '@/components/ui/primitives';

const QuoteModal = dynamic(
  () => import('@/components/calculator/quote-modal').then((m) => m.QuoteModal),
  { ssr: false },
);

const StartPrintJobDialog = dynamic(
  () => import('@/components/jobs/start-print-job-dialog').then((m) => m.StartPrintJobDialog),
  { ssr: false },
);

const CalculatorCharts = dynamic(
  () => import('@/components/charts/calculator-charts').then((m) => m.CalculatorCharts),
  {
    ssr: false,
    loading: () => <Card className="h-52 animate-pulse bg-zinc-900/60" />,
  },
);

const CATEGORY_LABELS: Record<ProjectBomItemDTO['category'], string> = {
  HARDWARE: 'Donanım',
  PACKAGING: 'Paketleme',
  CONSUMABLE: 'Sarf',
  SHIPPING: 'Kargo',
};

function getSpoolPricePerKg(spool: SpoolDTO): number {
  return spool.initialWeightGrams > 0
    ? (spool.purchasePrice / spool.initialWeightGrams) * 1000
    : 0;
}

export function CalculatorWorkbench({
  settings,
  printers,
  spools,
  supplies,
  projectGroups = [],
  existingTags = [],
  initialProject,
  onSaveProject,
  onCreateJob,
  onCreateProjectGroup,
}: {
  settings: UserSettingsDTO;
  printers: PrinterDTO[];
  spools: SpoolDTO[];
  supplies: SupplyItemDTO[];
  projectGroups?: ProjectGroupDTO[];
  existingTags?: string[];
  initialProject?: ProjectDTO;
  onSaveProject: (input: CreateProjectInput) => Promise<void>;
  onCreateJob: (input: CreatePrintJobInput) => Promise<void>;
  onCreateProjectGroup?: (input: CreateProjectGroupInput) => Promise<ProjectGroupDTO>;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [jobDialogOpen, setJobDialogOpen] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  // Ayrıştırılmış dilimleyici durumu
  const [parsedResult, setParsedResult] = useState<ParsedSliceResult | null>(null);
  const [selectedPlateIdx, setSelectedPlateIdx] = useState<number>(
    initialProject?.selectedPlateIndex ?? 1,
  );
  const [sourceFileName, setSourceFileName] = useState<string | null>(
    initialProject?.sourceFileName ?? null,
  );
  const [sourceFileType, setSourceFileType] = useState<CreateProjectInput['sourceFileType']>(
    initialProject?.sourceFileType ?? 'THREE_MF',
  );
  const [plateName, setPlateName] = useState<string | null>(initialProject?.plateName ?? null);
  const [slicerModelId, setSlicerModelId] = useState<string | null>(
    initialProject?.slicerPrinterModelId ?? null,
  );
  const [nozzleDiameterMm, setNozzleDiameterMm] = useState<number | null>(
    initialProject?.nozzleDiameterMm ?? 0.4,
  );
  const [thumbnailDataUrl, setThumbnailDataUrl] = useState<string | null>(
    initialProject?.thumbnailDataUrl ?? null,
  );

  // Temel proje & maliyet girdileri
  const [projectName, setProjectName] = useState(initialProject?.name ?? 'Yeni Baskı Projesi');
  const [groupId, setGroupId] = useState<string | null>(initialProject?.groupId ?? null);
  const [tags, setTags] = useState<string[]>(initialProject?.tags ?? []);
  const [isCatalogVisible, setIsCatalogVisible] = useState<boolean>(
    initialProject?.isCatalogVisible ?? true,
  );
  const [catalogPriceInput, setCatalogPriceInput] = useState<string>(
    initialProject?.catalogPrice !== null && initialProject?.catalogPrice !== undefined
      ? String(initialProject.catalogPrice)
      : '',
  );
  const [catalogDescription, setCatalogDescription] = useState<string>(
    initialProject?.catalogDescription ?? '',
  );
  const [localGroups, setLocalGroups] = useState<ProjectGroupDTO[]>(projectGroups);
  const [printerId, setPrinterId] = useState<string>(
    initialProject?.printerId ?? printers.find((p) => p.isDefault)?.id ?? printers[0]?.id ?? '',
  );
  const [printTimeMinutes, setPrintTimeMinutes] = useState(
    initialProject ? Math.round(initialProject.printTimeSeconds / 60) : 120,
  );
  const [filaments, setFilaments] = useState<ProjectFilamentDTO[]>(
    initialProject?.filaments ?? [
      {
        spoolId:
          spools.find((s) => s.status !== 'EMPTY' && s.status !== 'ARCHIVED')?.id ?? null,
        slotIndex: 1,
        material: 'PLA',
        colorHex: '#F97316',
        modelGrams: 75,
        flushGrams: 0,
        fallbackPricePerKg: 650,
      },
    ],
  );
  const [bomItems, setBomItems] = useState<ProjectBomItemDTO[]>(initialProject?.bomItems ?? []);
  const [electricityRate, setElectricityRate] = useState(
    initialProject?.electricityRatePerKwh ?? settings.electricityRatePerKwh,
  );
  const [failureRatePct, setFailureRatePct] = useState(
    initialProject?.failureRatePct ?? settings.defaultFailureRatePct,
  );
  const [laborMinutes, setLaborMinutes] = useState(initialProject?.laborMinutes ?? 15);
  const [hourlyLaborRate, setHourlyLaborRate] = useState(
    initialProject?.hourlyLaborRate ?? settings.hourlyLaborRate,
  );
  const [targetMarginPct, setTargetMarginPct] = useState(
    initialProject?.targetProfitMarginPct ?? settings.defaultProfitMarginPct,
  );
  const [marketplaceFeePct, setMarketplaceFeePct] = useState(
    initialProject?.marketplaceFeePct ?? settings.defaultMarketplaceFeePct,
  );
  const [vatPct, setVatPct] = useState(initialProject?.vatPct ?? settings.defaultVatPct);
  const [marketplaceFeeOnGross, setMarketplaceFeeOnGross] = useState(
    initialProject?.marketplaceFeeOnGross ?? settings.marketplaceFeeOnGross,
  );

  const [selectedSupplyId, setSelectedSupplyId] = useState('');

  const selectedPrinter = useMemo(
    () =>
      printers.find((p) => p.id === printerId) ??
      printers[0] ?? {
        id: 'default',
        name: 'Standart Yazıcı',
        brand: 'Bambu Lab',
        modelId: null,
        nozzleDiameterMm: 0.4,
        powerWatts: 120,
        purchasePrice: 40000,
        lifespanHours: 3000,
        maintenancePerHour: 4,
        isDefault: true,
        amsUnits: [],
      },
    [printers, printerId],
  );

  const applyPlate = (plate: ParsedPlate, result: ParsedSliceResult) => {
    setSelectedPlateIdx(plate.index);
    setPlateName(plate.name);
    setSourceFileName(result.fileName);
    setSourceFileType(result.fileType);
    setSlicerModelId(plate.printerModelId);
    setNozzleDiameterMm(plate.nozzleDiameterMm);
    setThumbnailDataUrl(plate.thumbnailDataUrl);
    setPrintTimeMinutes(Math.max(1, Math.round(plate.printTimeSeconds / 60)));

    if (plate.printerModelId) {
      const matchedPrinter = printers.find(
        (p) => p.modelId?.toLowerCase() === plate.printerModelId?.toLowerCase(),
      );
      if (matchedPrinter) setPrinterId(matchedPrinter.id);
    }

    const mappedFilaments: ProjectFilamentDTO[] = plate.filaments.map((fil) => {
      const matched = matchFilamentToSpool(
        { material: fil.material, colorHex: fil.colorHex },
        spools,
      );
      return {
        spoolId: matched?.id ?? null,
        slotIndex: fil.slotIndex,
        material: fil.material,
        colorHex: fil.colorHex,
        modelGrams: Number(fil.modelGrams.toFixed(2)),
        flushGrams: Number(fil.flushGrams.toFixed(2)),
        fallbackPricePerKg: matched ? Number(getSpoolPricePerKg(matched).toFixed(2)) : 650,
      };
    });

    if (mappedFilaments.length > 0) {
      setFilaments(mappedFilaments);
    }
    setProjectName(
      plate.name && !plate.name.startsWith('Tabla ')
        ? plate.name
        : result.fileName.replace(/\.[^.]+$/, ''),
    );
  };

  const handleFile = async (file: File) => {
    setParsing(true);
    setParseError(null);
    setSaveMessage(null);
    try {
      const { parseSlicerFile } = await import('@/lib/slicer');
      const parsed = await parseSlicerFile(file);
      setParsedResult(parsed);
      const firstPlate = parsed.plates[0];
      if (firstPlate) {
        applyPlate(firstPlate, parsed);
      }
      toast({
        title: `${file.name} ayrıştırıldı`,
        description: `${parsed.plates.length} tabla verisi tarayıcıda okundu.`,
      });
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Dosya ayrıştırılamadı.');
    } finally {
      setParsing(false);
    }
  };

  const handleLoadSample = async () => {
    setParsing(true);
    setParseError(null);
    setSaveMessage(null);
    try {
      const response = await fetch('/samples/ornek-cok-renkli.3mf');
      if (!response.ok) {
        throw new Error('Örnek .3mf dosyası yüklenemedi.');
      }
      const buffer = await response.arrayBuffer();
      const { parse3mfBuffer } = await import('@/lib/slicer/parse-3mf');
      const parsed = await parse3mfBuffer(buffer, 'ornek-cok-renkli.3mf');
      setParsedResult(parsed);
      const firstPlate = parsed.plates[0];
      if (firstPlate) {
        applyPlate(firstPlate, parsed);
      }
      toast({
        title: 'Örnek .3mf yüklendi',
        description: '2 tablalı Bambu Studio dosyası başarıyla analiz edildi.',
        tone: 'info',
      });
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Örnek dosya okunamadı.');
    } finally {
      setParsing(false);
    }
  };

  const cogsInput = useMemo<CogsInput>(
    () => ({
      printTimeSeconds: printTimeMinutes * 60,
      filaments: filaments.map((fil) => {
        const linked = fil.spoolId ? spools.find((s) => s.id === fil.spoolId) : undefined;
        return {
          modelGrams: fil.modelGrams,
          flushGrams: fil.flushGrams,
          pricePerKg: linked ? getSpoolPricePerKg(linked) : fil.fallbackPricePerKg,
        };
      }),
      printer: {
        powerWatts: selectedPrinter.powerWatts,
        purchasePrice: selectedPrinter.purchasePrice,
        lifespanHours: selectedPrinter.lifespanHours,
        maintenancePerHour: selectedPrinter.maintenancePerHour,
      },
      electricityRatePerKwh: electricityRate,
      failureRatePct,
      laborMinutes,
      hourlyLaborRate,
      bomItems: bomItems.map((b) => ({ quantity: b.quantity, unitCost: b.unitCost })),
      targetProfitMarginPct: targetMarginPct,
      marketplaceFeePct,
      vatPct,
      marketplaceFeeOnGross,
    }),
    [
      printTimeMinutes,
      filaments,
      spools,
      selectedPrinter,
      electricityRate,
      failureRatePct,
      laborMinutes,
      hourlyLaborRate,
      bomItems,
      targetMarginPct,
      marketplaceFeePct,
      vatPct,
      marketplaceFeeOnGross,
    ],
  );

  const cogs = useMemo(() => calculateCogs(cogsInput), [cogsInput]);

  const channelPricing = useMemo(
    () =>
      calculateChannelPricing({
        totalCogs: cogs.totalCogs,
        targetProfitMarginPct: targetMarginPct,
        vatPct,
      }),
    [cogs.totalCogs, targetMarginPct, vatPct],
  );
  const batchTiers = useMemo(() => calculateBatchTiers(cogsInput, [1, 5, 10, 25]), [cogsInput]);

  const cogsChartData = [
    { name: 'Filament', value: Number(cogs.filamentCost.toFixed(2)) },
    { name: 'Elektrik', value: Number(cogs.electricityCost.toFixed(2)) },
    { name: 'Amortisman & Bakım', value: Number(cogs.machineCost.toFixed(2)) },
    { name: 'Hata Payı', value: Number(cogs.failureBufferCost.toFixed(2)) },
    { name: 'İşçilik', value: Number(cogs.laborCost.toFixed(2)) },
    { name: 'Donanım / BOM', value: Number(cogs.bomCost.toFixed(2)) },
  ].filter((d) => d.value > 0);

  const retailChartData = cogs.isPricingValid
    ? [
        { name: 'Maliyet', tutar: Number(cogs.totalCogs.toFixed(2)), fill: '#71717a' },
        {
          name: 'Komisyon',
          tutar: Number(cogs.marketplaceFeeAmount.toFixed(2)),
          fill: '#f59e0b',
        },
        { name: 'KDV', tutar: Number(cogs.vatAmount.toFixed(2)), fill: '#06b6d4' },
        { name: 'Net Kâr', tutar: Number(cogs.netProfit.toFixed(2)), fill: '#10b981' },
      ]
    : [];

  const materialsSummary = filaments.map((f) => {
    const linked = f.spoolId ? spools.find((s) => s.id === f.spoolId) : undefined;
    return linked ? `${linked.material} (${linked.colorName ?? linked.name})` : f.material;
  });

  const handleSave = async () => {
    setSaveMessage(null);
    const parsedCatalogPrice =
      catalogPriceInput.trim() === ''
        ? null
        : Number.isFinite(Number(catalogPriceInput)) && Number(catalogPriceInput) >= 0
          ? Number(catalogPriceInput)
          : null;
    const payload: CreateProjectInput = {
      printerId: printerId || null,
      groupId: groupId || null,
      name: projectName.trim() || 'Adsız Proje',
      description: initialProject?.description ?? null,
      tags,
      isCatalogVisible,
      catalogPrice: parsedCatalogPrice,
      catalogDescription: catalogDescription.trim() || null,
      sourceFileName,
      sourceFileType,
      selectedPlateIndex: selectedPlateIdx,
      plateCount: parsedResult?.plates.length ?? initialProject?.plateCount ?? 1,
      plateName,
      slicerPrinterModelId: slicerModelId,
      nozzleDiameterMm,
      thumbnailDataUrl,
      printTimeSeconds: printTimeMinutes * 60,
      totalWeightGrams: Number(cogs.totalWeightGrams.toFixed(2)),
      flushWeightGrams: Number(cogs.flushWeightGrams.toFixed(2)),
      failureRatePct,
      laborMinutes,
      hourlyLaborRate,
      electricityRatePerKwh: electricityRate,
      targetProfitMarginPct: targetMarginPct,
      marketplaceFeePct,
      vatPct,
      marketplaceFeeOnGross,
      calculatedCogs: Number(cogs.totalCogs.toFixed(2)),
      suggestedRetailPrice: Number(cogs.suggestedGrossPrice.toFixed(2)),
      estimatedNetProfit: Number(cogs.netProfit.toFixed(2)),
      filaments,
      bomItems,
    };
    await onSaveProject(payload);
    setSaveMessage('Proje başarıyla kaydedildi.');
    toast({
      title: 'Proje kaydedildi',
      description: `${payload.name} projelerinize eklendi.`,
    });
    setTimeout(() => setSaveMessage(null), 3500);
  };

  const jobFilaments: CreatePrintJobInput['filaments'] = filaments.map((f) => {
    const linked = f.spoolId ? spools.find((s) => s.id === f.spoolId) : undefined;
    const pricePerKg = linked ? getSpoolPricePerKg(linked) : f.fallbackPricePerKg;
    return {
      spoolId: f.spoolId,
      spoolNameSnapshot: linked ? linked.name : `${f.material} (${f.colorHex})`,
      plannedGrams: f.modelGrams + f.flushGrams,
      unitCostPerGram: Number((pricePerKg / 1000).toFixed(5)),
    };
  });

  const cur = settings.currency;

  return (
    <div className="space-y-6">
      {/* Sürükle-Bırak .3mf / .gcode Alanı */}
      <Card
        className={`relative border-2 border-dashed p-6 transition-colors ${
          dragging
            ? 'border-amber-500 bg-amber-500/10'
            : 'border-zinc-700/90 bg-[#111114] hover:border-zinc-600'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files[0];
          if (dropped) void handleFile(dropped);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".3mf,.gcode,.gco,.g"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
              {sourceFileName ? (
                <FileArchive className="h-6 w-6" />
              ) : (
                <Upload className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                {sourceFileName
                  ? `Yüklü Dosya: ${sourceFileName}`
                  : '.3mf veya .gcode dosyanızı sürükleyip bırakın'}
              </h2>
              <p className="text-xs text-zinc-400">
                Dosya sunucuya yüklenmez; Bambu Studio / OrcaSlicer / PrusaSlicer verileri
                doğrudan tarayıcınızda ayrıştırılır.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={parsing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Dosya Seç
            </Button>
            <Button size="sm" disabled={parsing} onClick={() => void handleLoadSample()}>
              <Sparkles className="h-4 w-4" />
              {parsing ? 'Okunuyor...' : 'Örnek .3mf Yükle'}
            </Button>
          </div>
        </div>

        {parseError ? (
          <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {parseError}
          </div>
        ) : null}

        {parsedResult && parsedResult.plates.length > 1 ? (
          <div className="mt-5 border-t border-zinc-800 pt-4">
            <p className="mb-2 text-xs font-medium text-zinc-400">
              Tabla Seçimi ({parsedResult.plates.length} tabla bulundu)
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {parsedResult.plates.map((plate) => (
                <button
                  key={plate.index}
                  type="button"
                  onClick={() => applyPlate(plate, parsedResult)}
                  className={`flex items-center gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                    selectedPlateIdx === plate.index
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                  }`}
                >
                  {plate.thumbnailDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={plate.thumbnailDataUrl}
                      alt={plate.name}
                      className="h-12 w-12 rounded-md border border-zinc-700 object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-100">
                      Tabla {plate.index}: {plate.name}
                    </p>
                    <p className="font-mono text-[11px] text-zinc-400">
                      {formatDuration(plate.printTimeSeconds)} ·{' '}
                      {formatGrams(plate.totalWeightGrams)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Sol Sütun: Girdiler */}
        <div className="space-y-6 xl:col-span-7">
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              {thumbnailDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={thumbnailDataUrl}
                  alt={projectName}
                  className="h-16 w-16 rounded-lg border border-zinc-700 object-cover"
                />
              ) : null}
              <div className="flex-1 space-y-1">
                <Label htmlFor="calc-proj-name">Proje Adı</Label>
                <Input
                  id="calc-proj-name"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="calc-printer">Yazıcı</Label>
                <Select
                  id="calc-printer"
                  value={printerId}
                  onChange={(e) => setPrinterId(e.target.value)}
                >
                  {printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.powerWatts}W)
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="calc-time">Baskı Süresi (dk)</Label>
                <Input
                  id="calc-time"
                  type="number"
                  min={0}
                  value={printTimeMinutes}
                  onChange={(e) =>
                    setPrintTimeMinutes(Math.max(0, Number(e.target.value) || 0))
                  }
                />
              </div>
            </div>

            <div className="border-t border-zinc-800/80 pt-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  Koleksiyon (Grup), Etiketler &amp; Müşteri Kataloğu
                </h3>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={isCatalogVisible}
                    onChange={(e) => setIsCatalogVisible(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-amber-500"
                  />
                  Katalogda Göster
                </label>
              </div>

              <GroupTagPicker
                groups={localGroups}
                groupId={groupId}
                onGroupChange={setGroupId}
                tags={tags}
                onTagsChange={setTags}
                existingTags={existingTags}
                onCreateGroup={
                  onCreateProjectGroup
                    ? async (input) => {
                        const created = await onCreateProjectGroup(input);
                        setLocalGroups((prev) => [...prev, created]);
                        return created;
                      }
                    : undefined
                }
              />

              {isCatalogVisible ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="calc-catalog-desc">Müşteri Açıklaması (Opsiyonel)</Label>
                    <Input
                      id="calc-catalog-desc"
                      value={catalogDescription}
                      onChange={(e) => setCatalogDescription(e.target.value)}
                      placeholder="Katalogda görünecek kısa tanıtım..."
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="calc-catalog-price">Özel Katalog Fiyatı</Label>
                    <Input
                      id="calc-catalog-price"
                      type="number"
                      min={0}
                      step="0.01"
                      value={catalogPriceInput}
                      onChange={(e) => setCatalogPriceInput(e.target.value)}
                      placeholder="Önerilen fiyat"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </Card>

          {/* 1. Filament & Purge */}
          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  1. Filament & Purge (Fire) Eşleştirmesi
                </h3>
                <p className="text-xs text-zinc-400">
                  Stoktaki makara seçildiğinde alış fiyatı üzerinden otomatik hesaplanır.
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setFilaments((prev) => [
                    ...prev,
                    {
                      spoolId: null,
                      slotIndex: prev.length + 1,
                      material: 'PLA',
                      colorHex: '#71717A',
                      modelGrams: 10,
                      flushGrams: 0,
                      fallbackPricePerKg: 650,
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Renk Ekle
              </Button>
            </div>

            <div className="space-y-3">
              {filaments.map((fil, idx) => (
                <div
                  key={`${fil.slotIndex}-${idx}`}
                  className="grid gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="space-y-1 sm:col-span-4">
                    <Label>Bağlı Makara</Label>
                    <Select
                      value={fil.spoolId ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value || null;
                        const matched = nextId ? spools.find((s) => s.id === nextId) : null;
                        setFilaments((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? {
                                  ...row,
                                  spoolId: nextId,
                                  ...(matched
                                    ? {
                                        material: matched.material,
                                        colorHex: matched.colorHex,
                                        fallbackPricePerKg: Number(
                                          getSpoolPricePerKg(matched).toFixed(2),
                                        ),
                                      }
                                    : {}),
                                }
                              : row,
                          ),
                        );
                      }}
                    >
                      <option value="">Manuel Fiyat Kullan</option>
                      {spools
                        .filter((s) => s.status !== 'ARCHIVED')
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({formatGrams(s.remainingGrams)})
                          </option>
                        ))}
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Tür</Label>
                    <Select
                      value={fil.material}
                      onChange={(e) =>
                        setFilaments((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, material: e.target.value as FilamentMaterial }
                              : row,
                          ),
                        )
                      }
                    >
                      {FILAMENT_MATERIALS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Model (g)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.1"
                      value={fil.modelGrams}
                      onChange={(e) =>
                        setFilaments((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, modelGrams: Math.max(0, Number(e.target.value) || 0) }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Purge (g)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.1"
                      value={fil.flushGrams}
                      onChange={(e) =>
                        setFilaments((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, flushGrams: Math.max(0, Number(e.target.value) || 0) }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="flex items-center gap-1 sm:col-span-2 sm:justify-end">
                    <span
                      className="h-8 w-8 shrink-0 rounded-full border border-zinc-600"
                      style={{ backgroundColor: fil.colorHex }}
                      title={fil.colorHex}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={filaments.length === 1}
                      onClick={() =>
                        setFilaments((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* 2-5. İşletme & Hata Payı */}
          <Card className="space-y-4 p-5">
            <h3 className="text-sm font-semibold text-zinc-100">
              2–5. Elektrik, Hata Payı & İşçilik
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="calc-kwh">Elektrik ({cur}/kWh)</Label>
                <Input
                  id="calc-kwh"
                  type="number"
                  step="0.05"
                  min={0}
                  value={electricityRate}
                  onChange={(e) => setElectricityRate(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="calc-labor-min">İşçilik Süresi (dk)</Label>
                <Input
                  id="calc-labor-min"
                  type="number"
                  min={0}
                  value={laborMinutes}
                  onChange={(e) => setLaborMinutes(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="calc-labor-rate">Saatlik İşçilik ({cur})</Label>
                <Input
                  id="calc-labor-rate"
                  type="number"
                  min={0}
                  value={hourlyLaborRate}
                  onChange={(e) => setHourlyLaborRate(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <Label htmlFor="calc-fail">Hata Payı Güvenlik Marjı (Failure Rate)</Label>
                <span className="font-mono font-semibold text-amber-300">
                  %{failureRatePct}
                </span>
              </div>
              <input
                id="calc-fail"
                type="range"
                min={0}
                max={45}
                value={failureRatePct}
                onChange={(e) => setFailureRatePct(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </div>
          </Card>

          {/* 6. Ek Donanım & Paketleme (BOM) */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-100">
                6. Ek Donanım & Paketleme (BOM)
              </h3>
              <div className="flex flex-wrap gap-2">
                {supplies.length > 0 ? (
                  <div className="flex gap-1.5">
                    <Select
                      className="h-8 w-44 text-xs"
                      value={selectedSupplyId}
                      onChange={(e) => setSelectedSupplyId(e.target.value)}
                    >
                      <option value="">Katalogdan seç...</option>
                      {supplies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({formatCurrency(s.unitCost, cur)})
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!selectedSupplyId}
                      onClick={() => {
                        const found = supplies.find((s) => s.id === selectedSupplyId);
                        if (!found) return;
                        setBomItems((prev) => [
                          ...prev,
                          {
                            supplyItemId: found.id,
                            name: found.name,
                            category: found.category,
                            quantity: 1,
                            unitCost: found.unitCost,
                          },
                        ]);
                        setSelectedSupplyId('');
                      }}
                    >
                      Ekle
                    </Button>
                  </div>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setBomItems((prev) => [
                      ...prev,
                      {
                        supplyItemId: null,
                        name: 'Özel Parça',
                        category: 'HARDWARE',
                        quantity: 1,
                        unitCost: 10,
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Serbest Kalem
                </Button>
              </div>
            </div>

            {bomItems.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Mıknatıs, heat-set insert veya kutu maliyeti eklemek için yukarıdan seçim yapın.
              </p>
            ) : (
              <div className="space-y-2">
                {bomItems.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="grid grid-cols-12 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5"
                  >
                    <Input
                      className="col-span-5 h-8 text-xs"
                      value={item.name}
                      onChange={(e) =>
                        setBomItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, name: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Select
                      className="col-span-2 h-8 text-xs"
                      value={item.category}
                      onChange={(e) =>
                        setBomItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? {
                                  ...row,
                                  category: e.target.value as ProjectBomItemDTO['category'],
                                }
                              : row,
                          ),
                        )
                      }
                    >
                      {SUPPLY_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[c]}
                        </option>
                      ))}
                    </Select>
                    <Input
                      className="col-span-2 h-8 text-xs"
                      type="number"
                      min={0.01}
                      step="0.5"
                      value={item.quantity}
                      onChange={(e) =>
                        setBomItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, quantity: Number(e.target.value) || 1 }
                              : row,
                          ),
                        )
                      }
                    />
                    <Input
                      className="col-span-2 h-8 text-xs"
                      type="number"
                      min={0}
                      step="0.1"
                      value={item.unitCost}
                      onChange={(e) =>
                        setBomItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, unitCost: Number(e.target.value) || 0 }
                              : row,
                          ),
                        )
                      }
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="col-span-1 h-8 w-8"
                      onClick={() =>
                        setBomItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-red-400" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 7. Kâr Marjı, Komisyon & Vergi */}
          <Card className="space-y-4 p-5">
            <h3 className="text-sm font-semibold text-zinc-100">
              7. Kâr Marjı, Pazaryeri Komisyonu & KDV
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="calc-margin">Hedef Kâr Marjı (%)</Label>
                <Input
                  id="calc-margin"
                  type="number"
                  min={0}
                  max={95}
                  value={targetMarginPct}
                  onChange={(e) => setTargetMarginPct(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="calc-fee">Pazaryeri Komisyonu (%)</Label>
                <Input
                  id="calc-fee"
                  type="number"
                  min={0}
                  max={60}
                  value={marketplaceFeePct}
                  onChange={(e) => setMarketplaceFeePct(Number(e.target.value) || 0)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="calc-vat">KDV Oranı (%)</Label>
                <Input
                  id="calc-vat"
                  type="number"
                  min={0}
                  max={50}
                  value={vatPct}
                  onChange={(e) => setVatPct(Number(e.target.value) || 0)}
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={marketplaceFeeOnGross}
                onChange={(e) => setMarketplaceFeeOnGross(e.target.checked)}
                className="h-4 w-4 rounded accent-amber-500"
              />
              Komisyon KDV dahil brüt satış tutarı üzerinden kesilir (Trendyol / Hepsiburada)
            </label>
          </Card>

          {/* Toplu Üretim Ölçekleme Tablosu */}
          {cogs.isPricingValid ? (
            <Card className="p-5" data-testid="batch-pricing-card">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Layers className="h-4 w-4 text-amber-400" />
                  Toplu Üretim (1 / 5 / 10 / 25 Adet) Kârlılık Simülatörü
                </h3>
                <Badge tone="cyan">Kurulum süresi adede bölünür</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 text-zinc-400">
                    <tr>
                      <th className="py-2 pr-3">Adet</th>
                      <th className="py-2 pr-3">Birim COGS</th>
                      <th className="py-2 pr-3">Birim Satış</th>
                      <th className="py-2 pr-3">Tasarruf</th>
                      <th className="py-2 text-right">Toplam Net Kâr</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {batchTiers.map((tier) => (
                      <tr key={tier.quantity}>
                        <td className="py-2.5 pr-3 font-semibold text-zinc-100">
                          {tier.quantity} adet
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-zinc-300">
                          {formatCurrency(tier.unitCogs, cur)}
                        </td>
                        <td
                          className="py-2.5 pr-3 font-mono font-semibold text-amber-300"
                          data-testid={`batch-unit-price-${tier.quantity}`}
                        >
                          {formatCurrency(tier.unitGrossPrice, cur)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {tier.savingsPct > 0.05 ? (
                            <Badge tone="emerald">-{formatPercent(tier.savingsPct)}</Badge>
                          ) : (
                            <span className="text-zinc-500">Baz</span>
                          )}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-emerald-400">
                          {formatCurrency(tier.totalNetProfit, cur)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Sağ Sütun: Canlı Sonuçlar & Dinamik Recharts */}
        <div className="space-y-5 xl:col-span-5">
          <div className="space-y-5 xl:sticky xl:top-20">
            {!cogs.isPricingValid ? (
              <Card
                role="alert"
                className="border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <div>
                    <p className="font-semibold">Geçersiz Fiyatlandırma Oranları</p>
                    <p className="mt-1 text-xs text-red-300">{cogs.pricingError}</p>
                  </div>
                </div>
              </Card>
            ) : (
              <Card className="border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-[#111114] to-[#111114] p-5">
                <p className="text-xs font-medium uppercase tracking-wider text-amber-300">
                  Önerilen Satış Fiyatı (KDV Dahil)
                </p>
                <p
                  className="mt-1 font-mono text-4xl font-extrabold text-zinc-50"
                  data-testid="suggested-price"
                >
                  {formatCurrency(cogs.suggestedGrossPrice, cur)}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-zinc-800/80 pt-4 text-xs">
                  <div>
                    <span className="block text-zinc-400">Toplam COGS</span>
                    <span
                      className="font-mono text-sm font-semibold text-zinc-100"
                      data-testid="total-cogs"
                    >
                      {formatCurrency(cogs.totalCogs, cur)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-400">Net Kâr</span>
                    <span className="font-mono text-sm font-semibold text-emerald-400">
                      {formatCurrency(cogs.netProfit, cur)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-zinc-400">Efektif Marj</span>
                    <span className="font-mono text-sm font-semibold text-emerald-300">
                      {formatPercent(cogs.effectiveMarginPct)}
                    </span>
                  </div>
                </div>
              </Card>
            )}

            <Card className="p-5">
              <h3 className="mb-3 text-sm font-semibold text-zinc-100">
                7 Kalemli Maliyet Özeti
              </h3>
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-zinc-400">
                    1. Filament + Purge ({formatGrams(cogs.totalWeightGrams)})
                  </dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.filamentCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">
                    2. Elektrik ({cogs.energyKwh.toFixed(2)} kWh)
                  </dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.electricityCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">
                    3. Amortisman & Bakım ({formatDuration(printTimeMinutes * 60)})
                  </dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.machineCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">4. Hata Payı Tamponu (%{failureRatePct})</dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.failureBufferCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">5. İşçilik ({laborMinutes} dk)</dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.laborCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">6. Donanım & Paketleme (BOM)</dt>
                  <dd className="font-mono text-zinc-100">
                    {formatCurrency(cogs.bomCost, cur)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-zinc-800 pt-2 font-semibold">
                  <dt className="text-zinc-200">Toplam Üretim Maliyeti (COGS)</dt>
                  <dd className="font-mono text-amber-300">
                    {formatCurrency(cogs.totalCogs, cur)}
                  </dd>
                </div>
                {cogs.isPricingValid ? (
                  <>
                    <div className="flex justify-between pt-1">
                      <dt className="text-zinc-400">7a. Pazaryeri Komisyonu</dt>
                      <dd className="font-mono text-zinc-200">
                        {formatCurrency(cogs.marketplaceFeeAmount, cur)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-zinc-400">7b. KDV (%{vatPct})</dt>
                      <dd className="font-mono text-zinc-200">
                        {formatCurrency(cogs.vatAmount, cur)}
                      </dd>
                    </div>
                  </>
                ) : null}
              </dl>

              {saveMessage ? (
                <Badge tone="emerald" className="mt-4 w-full justify-center py-1.5">
                  {saveMessage}
                </Badge>
              ) : null}

              <div className="mt-5 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => void handleSave()}>
                  <Save className="h-4 w-4" />
                  Projeyi Kaydet
                </Button>
                <Button onClick={() => setJobDialogOpen(true)}>
                  <Play className="h-4 w-4" />
                  Baskıyı Başlat
                </Button>
              </div>
              {cogs.isPricingValid ? (
                <Button
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={() => setQuoteModalOpen(true)}
                >
                  <FileText className="h-4 w-4" />
                  Müşteri Teklifi Oluştur
                </Button>
              ) : null}
            </Card>

            <Card data-testid="channel-pricing-card" className="p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">
                    Çok Kanallı Satış Fiyatı Karşılaştırması
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Aynı %{targetMarginPct} hedef net kâr marjını koruyan kanal fiyatları
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {channelPricing.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/90 bg-zinc-950/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-100">{row.label}</p>
                      <p className="truncate text-[10px] text-zinc-500">{row.subtitle}</p>
                    </div>
                    {row.isValid ? (
                      <div className="shrink-0 text-right">
                        <p className="font-mono font-bold text-amber-300">
                          {formatCurrency(row.suggestedGrossPrice, cur)}
                        </p>
                        <p className="font-mono text-[10px] text-emerald-400">
                          +{formatCurrency(row.netProfit, cur)} kâr
                        </p>
                      </div>
                    ) : (
                      <Badge tone="red" className="text-[10px]">
                        Marj aşımı
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <CalculatorCharts
              cogsChartData={cogsChartData}
              retailChartData={retailChartData}
              currency={cur}
            />
          </div>
        </div>
      </div>

      {jobDialogOpen ? (
        <StartPrintJobDialog
          open={jobDialogOpen}
          onClose={() => setJobDialogOpen(false)}
          defaultTitle={projectName}
          projectId={initialProject?.id ?? null}
          printerId={printerId || null}
          printTimeSeconds={printTimeMinutes * 60}
          unitCogs={cogs.totalCogs}
          unitSalePrice={cogs.suggestedGrossPrice}
          filaments={jobFilaments}
          spools={spools}
          onSubmit={async (input) => {
            await onCreateJob(input);
            toast({
              title: 'Baskı kaydı oluşturuldu',
              description: 'Bağlı makaralardan stok düşümü işlendi.',
            });
          }}
        />
      ) : null}

      {quoteModalOpen ? (
        <QuoteModal
          open={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          projectName={projectName}
          unitGrossPrice={cogs.suggestedGrossPrice}
          vatPct={vatPct}
          currency={cur}
          materialsSummary={materialsSummary}
        />
      ) : null}
    </div>
  );
}
