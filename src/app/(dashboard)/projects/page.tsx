'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Calculator,
  Copy,
  EyeOff,
  FolderKanban,
  LayoutGrid,
  Link2,
  List,
  Play,
  Plus,
  QrCode,
  Search,
  Smartphone,
  Tag,
  Trash2,
} from 'lucide-react';
import { collectAllTags } from '@/lib/catalog/tags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency, formatDuration, formatGrams } from '@/lib/format';
import type {
  CreatePrintJobInput,
  ProjectDTO,
  ProjectGroupDTO,
  SpoolDTO,
  UserSettingsDTO,
} from '@/lib/repository/types';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

const StartPrintJobDialog = dynamic(
  () => import('@/components/jobs/start-print-job-dialog').then((m) => m.StartPrintJobDialog),
  { ssr: false },
);

const PartQrLabelDialog = dynamic(
  () => import('@/components/projects/part-qr-label-dialog').then((m) => m.PartQrLabelDialog),
  { ssr: false },
);

export default function ProjectsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [groups, setGroups] = useState<ProjectGroupDTO[]>([]);
  const [spools, setSpools] = useState<SpoolDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [printTarget, setPrintTarget] = useState<ProjectDTO | null>(null);
  const [qrProjects, setQrProjects] = useState<ProjectDTO[]>([]);

  const [viewMode, setViewMode] = useState<'grouped' | 'grid'>('grouped');
  const [activeGroupId, setActiveGroupId] = useState<string>('ALL');
  const [activeTag, setActiveTag] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, groupList, spoolList, s] = await Promise.all([
        repo.listProjects(),
        repo.listProjectGroups(),
        repo.listSpools(),
        repo.getSettings(),
      ]);
      setProjects(list);
      setGroups(groupList);
      setSpools(spoolList);
      setSettings(s);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const allTags = useMemo(() => collectAllTags(projects), [projects]);

  const ungroupedCount = useMemo(() => projects.filter((p) => !p.groupId).length, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return projects.filter((p) => {
      if (activeGroupId === 'UNGROUPED' && p.groupId !== null) return false;
      if (
        activeGroupId !== 'ALL' &&
        activeGroupId !== 'UNGROUPED' &&
        p.groupId !== activeGroupId
      ) {
        return false;
      }
      if (activeTag && !(p.tags ?? []).includes(activeTag)) return false;
      if (q) {
        const hay = [p.name, p.sku ?? '', p.group?.name ?? '', ...(p.tags ?? [])]
          .join(' ')
          .toLocaleLowerCase('tr-TR');
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, activeGroupId, activeTag, searchQuery]);

  const groupedSections = useMemo(() => {
    const sections: Array<{
      key: string;
      title: string;
      slug: string | null;
      colorHex: string | null;
      items: ProjectDTO[];
    }> = [];

    for (const grp of groups) {
      const items = filteredProjects.filter((p) => p.groupId === grp.id);
      if (items.length > 0) {
        sections.push({
          key: grp.id,
          title: grp.name,
          slug: grp.slug,
          colorHex: grp.colorHex,
          items,
        });
      }
    }

    const ungrouped = filteredProjects.filter((p) => !p.groupId);
    if (ungrouped.length > 0) {
      sections.push({
        key: 'UNGROUPED',
        title: 'Grupsuz',
        slug: null,
        colorHex: null,
        items: ungrouped,
      });
    }

    return sections;
  }, [groups, filteredProjects]);

  const handleCopyGroupLink = async (groupSlug: string) => {
    if (!settings?.catalogSlug) {
      toast({
        title: 'Önce katalog linki ayarlayın',
        description: 'Müşteri Kataloğu sayfasından paylaşım adresini etkinleştirin.',
        tone: 'info',
      });
      return;
    }
    const url = `${window.location.origin}/c/${settings.catalogSlug}?group=${encodeURIComponent(groupSlug)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Koleksiyon linki kopyalandı', description: url });
    } catch {
      toast({ title: 'Kopyalanamadı', description: url, tone: 'info' });
    }
  };

  const handleClone = async (project: ProjectDTO) => {
    await repo.createProject({
      printerId: project.printerId,
      groupId: project.groupId,
      name: `${project.name} (Kopya)`,
      description: project.description,
      tags: project.tags,
      isCatalogVisible: project.isCatalogVisible,
      catalogPrice: project.catalogPrice,
      catalogDescription: project.catalogDescription,
      sourceFileName: project.sourceFileName,
      sourceFileType: project.sourceFileType,
      selectedPlateIndex: project.selectedPlateIndex,
      plateCount: project.plateCount,
      plateName: project.plateName,
      slicerPrinterModelId: project.slicerPrinterModelId,
      nozzleDiameterMm: project.nozzleDiameterMm,
      thumbnailDataUrl: project.thumbnailDataUrl,
      printTimeSeconds: project.printTimeSeconds,
      totalWeightGrams: project.totalWeightGrams,
      flushWeightGrams: project.flushWeightGrams,
      failureRatePct: project.failureRatePct,
      laborMinutes: project.laborMinutes,
      hourlyLaborRate: project.hourlyLaborRate,
      electricityRatePerKwh: project.electricityRatePerKwh,
      targetProfitMarginPct: project.targetProfitMarginPct,
      marketplaceFeePct: project.marketplaceFeePct,
      vatPct: project.vatPct,
      marketplaceFeeOnGross: project.marketplaceFeeOnGross,
      calculatedCogs: project.calculatedCogs,
      suggestedRetailPrice: project.suggestedRetailPrice,
      estimatedNetProfit: project.estimatedNetProfit,
      filaments: project.filaments.map(({ id: _id, ...rest }) => rest),
      bomItems: project.bomItems.map(({ id: _id, ...rest }) => rest),
    });
    notifyChanged();
    toast({ title: 'Proje klonlandı', description: `${project.name} (Kopya) oluşturuldu.` });
    await load();
  };

  const buildJobFilaments = (project: ProjectDTO): CreatePrintJobInput['filaments'] => {
    return project.filaments.map((f) => {
      const linked = f.spoolId ? spools.find((s) => s.id === f.spoolId) : undefined;
      const pricePerKg =
        linked && linked.initialWeightGrams > 0
          ? (linked.purchasePrice / linked.initialWeightGrams) * 1000
          : f.fallbackPricePerKg;
      return {
        spoolId: f.spoolId,
        spoolNameSnapshot: linked ? linked.name : `${f.material} (${f.colorHex})`,
        plannedGrams: f.modelGrams + f.flushGrams,
        unitCostPerGram: Number((pricePerKg / 1000).toFixed(5)),
      };
    });
  };

  const cur = settings?.currency ?? 'TRY';

  const renderProjectCard = (project: ProjectDTO) => (
    <Card key={project.id} className="flex flex-col overflow-hidden">
      <div className="relative flex h-36 items-center justify-center border-b border-zinc-800 bg-zinc-950">
        {project.thumbnailDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={project.thumbnailDataUrl}
            alt={project.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-zinc-600">
            <Box className="h-10 w-10" />
            <div className="flex gap-1.5">
              {project.filaments.map((f, idx) => (
                <span
                  key={idx}
                  className="h-3.5 w-3.5 rounded-full border border-zinc-600"
                  style={{ backgroundColor: f.colorHex }}
                />
              ))}
            </div>
          </div>
        )}
        <Badge
          tone={project.warehouseStockQty <= project.minStockQty ? 'amber' : 'emerald'}
          className="absolute left-2.5 top-2.5 text-[10px]"
        >
          Stok: {project.warehouseStockQty} adet
        </Badge>
        <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
          {!project.isCatalogVisible ? (
            <Badge tone="default" className="text-[10px]" title="Müşteri kataloğunda gizli">
              <EyeOff className="h-3 w-3" />
            </Badge>
          ) : null}
          <Badge tone="default" className="text-[10px]">
            {project.sourceFileType === 'THREE_MF'
              ? '.3mf'
              : project.sourceFileType === 'GCODE'
                ? '.gcode'
                : 'Manuel'}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {project.group ? (
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/70 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: project.group.colorHex }}
              />
              {project.group.name}
            </div>
          ) : null}
          <Link
            href={`/projects/${project.id}`}
            className="block text-base font-semibold text-zinc-100 hover:text-amber-300"
          >
            {project.name}
          </Link>
          <p className="mt-1 text-xs text-zinc-400">
            {formatDuration(project.printTimeSeconds)} · {formatGrams(project.totalWeightGrams)}{' '}
            · {project.filaments.length} renk
          </p>

          {(project.tags ?? []).length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {project.tags.slice(0, 5).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag((prev) => (prev === tag ? '' : tag))}
                  className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[10px] text-zinc-400 hover:border-amber-500/40 hover:text-amber-200"
                >
                  #{tag}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3 text-xs">
            <div>
              <span className="block text-zinc-500">COGS</span>
              <span className="font-mono font-semibold text-zinc-200">
                {formatCurrency(project.calculatedCogs, cur)}
              </span>
            </div>
            <div>
              <span className="block text-zinc-500">Satış Fiyatı</span>
              <span className="font-mono font-semibold text-amber-300">
                {formatCurrency(project.catalogPrice ?? project.suggestedRetailPrice, cur)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5 pt-2">
          <div className="flex items-center justify-between">
            <Badge tone="emerald">
              Net Kâr: {formatCurrency(project.estimatedNetProfit, cur)}
            </Badge>
            <div className="flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setQrProjects([project])}
                title="Parça QR Etiketi"
              >
                <QrCode className="h-4 w-4 text-amber-400" />
              </Button>
              <Link href={`/p/${project.qrToken}`}>
                <Button size="icon" variant="ghost" title="Parça QR Akışını Aç">
                  <Smartphone className="h-4 w-4 text-cyan-400" />
                </Button>
              </Link>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void handleClone(project)}
                title="Projeyi klonla"
              >
                <Copy className="h-4 w-4 text-zinc-400 hover:text-zinc-100" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await repo.deleteProject(project.id);
                  notifyChanged();
                  toast({ title: 'Proje silindi', tone: 'info' });
                  await load();
                }}
                title="Projeyi sil"
              >
                <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link href={`/projects/${project.id}`}>
              <Button size="sm" variant="secondary" className="w-full">
                Düzenle
              </Button>
            </Link>
            <Button size="sm" onClick={() => setPrintTarget(project)}>
              <Play className="h-3.5 w-3.5" />
              Baskı Başlat
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Projeler &amp; Mamul Ürün Stoğu
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Koleksiyon/grup bazlı maliyet reçeteleri, etiket filtreleri ve parça QR etiketleri.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/catalog">
            <Button variant="secondary">
              <FolderKanban className="h-4 w-4" />
              Grup &amp; Katalog Yönetimi
            </Button>
          </Link>
          <Button
            variant="secondary"
            disabled={projects.length === 0}
            onClick={() => setQrProjects(projects)}
          >
            <QrCode className="h-4 w-4" />
            Toplu Parça QR ({projects.length})
          </Button>
          <Link href="/calculator">
            <Button>
              <Plus className="h-4 w-4" />
              Yeni Proje Hesapla
            </Button>
          </Link>
        </div>
      </div>

      {!loading && projects.length > 0 ? (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Proje, grup veya etiket ara..."
                className="h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
              />
            </div>
            <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'grouped'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                <List className="h-3.5 w-3.5" />
                Gruplu
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  viewMode === 'grid'
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Izgara
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveGroupId('ALL')}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                activeGroupId === 'ALL'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
              )}
            >
              Tümü ({projects.length})
            </button>
            {groups.map((grp) => {
              const count = projects.filter((p) => p.groupId === grp.id).length;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setActiveGroupId(grp.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    activeGroupId === grp.id
                      ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: grp.colorHex }}
                  />
                  {grp.name} ({count})
                </button>
              );
            })}
            {ungroupedCount > 0 ? (
              <button
                type="button"
                onClick={() => setActiveGroupId('UNGROUPED')}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  activeGroupId === 'UNGROUPED'
                    ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                )}
              >
                Grupsuz ({ungroupedCount})
              </button>
            ) : null}
          </div>

          {allTags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <Tag className="h-3.5 w-3.5 text-zinc-500" />
              {allTags.map(({ tag, count }) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag((prev) => (prev === tag ? '' : tag))}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                    activeTag === tag
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200',
                  )}
                >
                  #{tag} ({count})
                </button>
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-60 animate-pulse bg-zinc-900/60" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<Calculator className="h-6 w-6" />}
          title="Henüz kayıtlı proje yok"
          description="Bir .3mf veya .gcode dosyasını analiz edip ilk maliyet reçetenizi kaydedin."
          action={
            <Link href="/calculator">
              <Button>Hesaplayıcıya Git</Button>
            </Link>
          }
        />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="Filtreyle eşleşen proje yok"
          description="Farklı bir grup, etiket veya arama sorgusu deneyin."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setActiveGroupId('ALL');
                setActiveTag('');
                setSearchQuery('');
              }}
            >
              Filtreleri Temizle
            </Button>
          }
        />
      ) : viewMode === 'grouped' ? (
        <div className="space-y-8">
          {groupedSections.map((section) => (
            <section key={section.key} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                <div className="flex items-center gap-2">
                  {section.colorHex ? (
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: section.colorHex }}
                    />
                  ) : null}
                  <h2 className="text-base font-semibold text-zinc-100">{section.title}</h2>
                  <Badge tone="default" className="text-[10px]">
                    {section.items.length} parça
                  </Badge>
                </div>
                {section.slug ? (
                  <button
                    type="button"
                    onClick={() => void handleCopyGroupLink(section.slug!)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Katalog Grup Linkini Kopyala
                  </button>
                ) : null}
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {section.items.map(renderProjectCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map(renderProjectCard)}
        </div>
      )}

      {printTarget ? (
        <StartPrintJobDialog
          open={Boolean(printTarget)}
          onClose={() => setPrintTarget(null)}
          defaultTitle={printTarget.name}
          projectId={printTarget.id}
          printerId={printTarget.printerId}
          printTimeSeconds={printTarget.printTimeSeconds}
          unitCogs={printTarget.calculatedCogs}
          unitSalePrice={printTarget.suggestedRetailPrice}
          filaments={buildJobFilaments(printTarget)}
          spools={spools}
          onSubmit={async (input) => {
            await repo.createJob(input);
            notifyChanged();
            toast({
              title: 'Baskı kaydı oluşturuldu',
              description: `${input.title} için stoktan düşüm yapıldı.`,
            });
            router.push('/jobs');
          }}
        />
      ) : null}

      {qrProjects.length > 0 ? (
        <PartQrLabelDialog
          projects={qrProjects}
          open={qrProjects.length > 0}
          onClose={() => setQrProjects([])}
        />
      ) : null}
    </div>
  );
}
