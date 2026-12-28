'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Link2,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { serializePublicCatalog } from '@/lib/catalog/public-catalog';
import { slugifyTurkish } from '@/lib/catalog/tags';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency } from '@/lib/format';
import type { ProjectDTO, ProjectGroupDTO, UserSettingsDTO } from '@/lib/repository/types';
import { cn } from '@/lib/utils';
import { GROUP_COLOR_PRESETS } from '@/components/projects/group-tag-picker';
import { PublicCatalogView } from '@/components/catalog/public-catalog-view';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, Input, Label, Select } from '@/components/ui/primitives';

export default function CatalogManagementPage() {
  const { toast } = useToast();
  const { repo, isReady } = useWorkspace();

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [groups, setGroups] = useState<ProjectGroupDTO[]>([]);
  const [presentationMode, setPresentationMode] = useState(false);

  // Katalog ayar formu
  const [catalogEnabled, setCatalogEnabled] = useState(false);
  const [catalogSlug, setCatalogSlug] = useState('');
  const [catalogTitle, setCatalogTitle] = useState('');
  const [catalogSubtitle, setCatalogSubtitle] = useState('');
  const [catalogWhatsapp, setCatalogWhatsapp] = useState('');
  const [catalogShowPrices, setCatalogShowPrices] = useState(true);
  const [catalogShowStockBadge, setCatalogShowStockBadge] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Grup ekleme / düzenleme
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupColor, setGroupColor] = useState(GROUP_COLOR_PRESETS[0]!);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [savingGroup, setSavingGroup] = useState(false);

  // Ürün satırı özel fiyat taslakları
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [filterGroupId, setFilterGroupId] = useState<string>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, projList, grpList] = await Promise.all([
        repo.getSettings(),
        repo.listProjects(),
        repo.listProjectGroups(),
      ]);
      setSettings(s);
      setCatalogEnabled(s.catalogEnabled);
      setCatalogSlug(s.catalogSlug ?? '');
      setCatalogTitle(s.catalogTitle ?? '');
      setCatalogSubtitle(s.catalogSubtitle ?? '');
      setCatalogWhatsapp(s.catalogWhatsapp ?? '');
      setCatalogShowPrices(s.catalogShowPrices);
      setCatalogShowStockBadge(s.catalogShowStockBadge);
      setProjects(projList);
      setGroups(grpList);
      const drafts: Record<string, string> = {};
      for (const p of projList) {
        drafts[p.id] =
          p.catalogPrice !== null && p.catalogPrice !== undefined ? String(p.catalogPrice) : '';
      }
      setPriceDrafts(drafts);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load]);

  const effectiveSlug =
    settings?.catalogSlug ?? (slugifyTurkish(catalogSlug || catalogTitle) || '');

  const catalogUrl = useMemo(() => {
    if (!effectiveSlug) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/c/${effectiveSlug}`;
  }, [effectiveSlug]);

  const previewCatalog = useMemo(() => {
    const rawProjects = projects.map((p) => {
      const linked = p.groupId ? groups.find((g) => g.id === p.groupId) : null;
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        catalogDescription: p.catalogDescription,
        thumbnailDataUrl: p.thumbnailDataUrl,
        tags: p.tags ?? [],
        isCatalogVisible: p.isCatalogVisible,
        catalogPrice: p.catalogPrice,
        suggestedRetailPrice: p.suggestedRetailPrice,
        warehouseStockQty: p.warehouseStockQty,
        group: linked
          ? {
              id: linked.id,
              name: linked.name,
              slug: linked.slug,
              description: linked.description,
              colorHex: linked.colorHex,
              sortOrder: linked.sortOrder,
            }
          : null,
        filaments: p.filaments.map((f) => ({
          material: f.material,
          colorHex: f.colorHex,
        })),
      };
    });

    return serializePublicCatalog(
      {
        catalogSlug: effectiveSlug || 'onizleme',
        catalogTitle: catalogTitle.trim() || 'Atölye Ürün Kataloğu',
        catalogSubtitle: catalogSubtitle.trim() || null,
        catalogWhatsapp: catalogWhatsapp.trim() || null,
        catalogShowPrices,
        catalogShowStockBadge,
        currency: settings?.currency ?? 'TRY',
      },
      rawProjects,
    );
  }, [
    projects,
    groups,
    effectiveSlug,
    catalogTitle,
    catalogSubtitle,
    catalogWhatsapp,
    catalogShowPrices,
    catalogShowStockBadge,
    settings?.currency,
  ]);

  const filteredProjects = useMemo(() => {
    if (filterGroupId === 'ALL') return projects;
    if (filterGroupId === 'UNGROUPED') return projects.filter((p) => !p.groupId);
    return projects.filter((p) => p.groupId === filterGroupId);
  }, [projects, filterGroupId]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const cleanedSlug = catalogSlug.trim() ? slugifyTurkish(catalogSlug) : null;
      const updated = await repo.updateSettings({
        catalogEnabled,
        catalogSlug: cleanedSlug,
        catalogTitle: catalogTitle.trim() || null,
        catalogSubtitle: catalogSubtitle.trim() || null,
        catalogWhatsapp: catalogWhatsapp.trim() || null,
        catalogShowPrices,
        catalogShowStockBadge,
      });
      setSettings(updated);
      setCatalogSlug(updated.catalogSlug ?? '');
      toast({
        title: 'Katalog ayarları kaydedildi',
        description: updated.catalogEnabled
          ? `Müşteri kataloğu /c/${updated.catalogSlug} adresinde yayında.`
          : 'Paylaşılabilir link kapalı (panel içi sunum modu aktif).',
      });
    } catch (err) {
      toast({
        title: 'Ayarlar kaydedilemedi',
        description: err instanceof Error ? err.message : 'Lütfen tekrar deneyin.',
        tone: 'error',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label} kopyalandı`, description: text });
    } catch {
      toast({ title: 'Kopyalanamadı', description: text, tone: 'info' });
    }
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (groupName.trim().length < 2) {
      toast({ title: 'Grup adı en az 2 karakter olmalıdır.', tone: 'error' });
      return;
    }
    setSavingGroup(true);
    try {
      if (editingGroupId) {
        const updated = await repo.updateProjectGroup(editingGroupId, {
          name: groupName.trim(),
          description: groupDesc.trim() || null,
          colorHex: groupColor,
        });
        setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
        setProjects((prev) =>
          prev.map((p) =>
            p.groupId === updated.id
              ? {
                  ...p,
                  group: {
                    id: updated.id,
                    name: updated.name,
                    slug: updated.slug,
                    colorHex: updated.colorHex,
                  },
                }
              : p,
          ),
        );
        toast({ title: 'Grup güncellendi' });
      } else {
        const created = await repo.createProjectGroup({
          name: groupName.trim(),
          description: groupDesc.trim() || null,
          colorHex: groupColor,
          sortOrder: groups.length,
        });
        setGroups((prev) => [...prev, created]);
        toast({ title: 'Yeni grup oluşturuldu', description: groupName.trim() });
      }
      setGroupName('');
      setGroupDesc('');
      setGroupColor(GROUP_COLOR_PRESETS[0]!);
      setEditingGroupId(null);
    } catch (err) {
      toast({
        title: 'İşlem başarısız',
        description: err instanceof Error ? err.message : 'Grup kaydedilemedi.',
        tone: 'error',
      });
    } finally {
      setSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (group: ProjectGroupDTO) => {
    try {
      await repo.deleteProjectGroup(group.id);
      setGroups((prev) => prev.filter((g) => g.id !== group.id));
      setProjects((prev) =>
        prev.map((p) => (p.groupId === group.id ? { ...p, groupId: null, group: null } : p)),
      );
      setFilterGroupId((prev) => (prev === group.id ? 'ALL' : prev));
      toast({
        title: 'Grup silindi',
        description: `${group.name} kaldırıldı (projeler korundu).`,
      });
    } catch (err) {
      toast({
        title: 'Silinemedi',
        description: err instanceof Error ? err.message : 'Hata oluştu.',
        tone: 'error',
      });
    }
  };

  const handleToggleProjectVisible = async (project: ProjectDTO) => {
    const next = !project.isCatalogVisible;
    await repo.updateProject(project.id, { isCatalogVisible: next });
    setProjects((prev) =>
      prev.map((p) => (p.id === project.id ? { ...p, isCatalogVisible: next } : p)),
    );
    toast({
      title: next ? 'Ürün katalogda gösterilecek' : 'Ürün katalogdan gizlendi',
      description: project.name,
      tone: 'info',
    });
  };

  const handleProjectGroupChange = async (project: ProjectDTO, nextGroupId: string) => {
    const gid = nextGroupId || null;
    const updated = await repo.updateProject(project.id, { groupId: gid });
    setProjects((prev) => prev.map((p) => (p.id === project.id ? updated : p)));
    toast({ title: 'Ürün grubu güncellendi', description: project.name });
  };

  const handleSaveProjectPrice = async (project: ProjectDTO) => {
    const draft = (priceDrafts[project.id] ?? '').trim();
    const parsedPrice =
      draft === ''
        ? null
        : Number.isFinite(Number(draft)) && Number(draft) >= 0
          ? Number(draft)
          : undefined;
    if (parsedPrice === undefined) {
      toast({ title: 'Geçerli bir fiyat girin.', tone: 'error' });
      return;
    }
    const updated = await repo.updateProject(project.id, { catalogPrice: parsedPrice });
    setProjects((prev) => prev.map((p) => (p.id === project.id ? updated : p)));
    setPriceDrafts((prev) => ({
      ...prev,
      [project.id]:
        updated.catalogPrice !== null && updated.catalogPrice !== undefined
          ? String(updated.catalogPrice)
          : '',
    }));
    toast({
      title: 'Katalog fiyatı güncellendi',
      description:
        parsedPrice === null
          ? `${project.name} artık önerilen satış fiyatını kullanacak.`
          : `${project.name}: ${formatCurrency(parsedPrice, settings?.currency ?? 'TRY')}`,
    });
  };

  if (presentationMode) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950">
        <PublicCatalogView
          catalog={previewCatalog}
          previewBanner={
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              <span>
                <strong>Müşteri Sunum Modu:</strong> Bu görünümde COGS, kâr, maliyet ve stok
                adedi gizlidir.
              </span>
              <Button size="sm" variant="secondary" onClick={() => setPresentationMode(false)}>
                <X className="h-3.5 w-3.5" />
                Yönetim Paneline Dön
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const cur = settings?.currency ?? 'TRY';
  const visibleCount = projects.filter((p) => p.isCatalogVisible).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-amber-400" />
            Müşteri Kataloğu &amp; Koleksiyonlar
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Ürünlerinizi koleksiyonlara ayırın; müşteriye maliyetsiz vitrin sunun veya paylaşım
            linki gönderin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => setPresentationMode(true)}>
            <Eye className="h-4 w-4" />
            Müşteri Sunum Modu
          </Button>
          {settings?.catalogEnabled && settings.catalogSlug ? (
            <Link href={`/c/${settings.catalogSlug}`} target="_blank" rel="noopener noreferrer">
              <Button>
                <ExternalLink className="h-4 w-4" />
                Yayındaki Kataloğu Aç
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="h-72 animate-pulse bg-zinc-900/60" />
          <Card className="h-72 animate-pulse bg-zinc-900/60" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* 1. Katalog Paylaşım & Ayarlar */}
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-zinc-100">
                    Vitrin &amp; Paylaşım
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Yayındaki katalogda maliyet, kâr ve stok adedi asla gösterilmez.
                  </p>
                </div>
                <Badge tone={settings?.catalogEnabled ? 'emerald' : 'default'}>
                  {settings?.catalogEnabled ? 'Yayında' : 'Kapalı'}
                </Badge>
              </div>

              <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-3">
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm">
                  <span className="font-medium text-zinc-200">
                    Paylaşılabilir Müşteri Linkini Etkinleştir
                  </span>
                  <input
                    type="checkbox"
                    checked={catalogEnabled}
                    onChange={(e) => setCatalogEnabled(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="cat-title">Vitrin Başlığı</Label>
                    <Input
                      id="cat-title"
                      value={catalogTitle}
                      onChange={(e) => setCatalogTitle(e.target.value)}
                      placeholder="Örn. Kuzey 3D Atölye"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="cat-slug">Paylaşım Adresi (Slug)</Label>
                    <Input
                      id="cat-slug"
                      value={catalogSlug}
                      onChange={(e) => setCatalogSlug(e.target.value)}
                      placeholder="kuzey-3d-atolye"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="cat-subtitle">Alt Başlık / Açıklama</Label>
                  <Input
                    id="cat-subtitle"
                    value={catalogSubtitle}
                    onChange={(e) => setCatalogSubtitle(e.target.value)}
                    placeholder="Özel tasarım 3D baskı ev, ofis ve kahve aksesuarları."
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="cat-wa">WhatsApp Sipariş Hattı</Label>
                  <Input
                    id="cat-wa"
                    value={catalogWhatsapp}
                    onChange={(e) => setCatalogWhatsapp(e.target.value)}
                    placeholder="0532 000 11 22"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-1 text-xs text-zinc-300">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={catalogShowPrices}
                      onChange={(e) => setCatalogShowPrices(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                    Satış Fiyatlarını Göster
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={catalogShowStockBadge}
                      onChange={(e) => setCatalogShowStockBadge(e.target.checked)}
                      className="h-4 w-4 accent-amber-500"
                    />
                    &ldquo;Stokta Var / Sipariş Üzerine&rdquo; Rozeti
                  </label>
                </div>

                {catalogUrl ? (
                  <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                    <span className="flex-1 truncate font-mono text-xs text-zinc-300">
                      {catalogUrl}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleCopy(catalogUrl, 'Katalog linki')}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Kopyala
                    </Button>
                  </div>
                ) : null}

                <div className="flex justify-end pt-1">
                  <Button type="submit" disabled={savingSettings}>
                    <Save className="h-4 w-4" />
                    {savingSettings ? 'Kaydediliyor...' : 'Ayarları Kaydet'}
                  </Button>
                </div>
              </form>
            </Card>

            {/* 2. Grup (Koleksiyon) Yönetimi */}
            <Card className="space-y-4 p-5">
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Koleksiyonlar / Gruplar ({groups.length})
                </h2>
                <p className="text-xs text-zinc-400">
                  Her koleksiyon için müşteriye doğrudan filtrelenmiş katalog linki
                  gönderebilirsiniz.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleSaveGroup(e)}
                className="space-y-2.5 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
              >
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Grup adı (ör. Kahve Seti)"
                    aria-label="Grup adı"
                    className="flex-1 min-w-[160px]"
                  />
                  <Button type="submit" size="sm" disabled={savingGroup}>
                    <FolderPlus className="h-3.5 w-3.5" />
                    {editingGroupId ? 'Güncelle' : 'Grup Ekle'}
                  </Button>
                  {editingGroupId ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingGroupId(null);
                        setGroupName('');
                        setGroupDesc('');
                      }}
                    >
                      İptal
                    </Button>
                  ) : null}
                </div>
                <Input
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Kısa açıklama (opsiyonel)"
                  aria-label="Grup açıklaması"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500">Renk:</span>
                  {GROUP_COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Renk ${hex}`}
                      onClick={() => setGroupColor(hex)}
                      className={cn(
                        'h-5 w-5 rounded-full border-2 transition-transform',
                        groupColor === hex ? 'scale-110 border-zinc-100' : 'border-transparent',
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </form>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {groups.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
                    Henüz grup oluşturulmadı. İlk koleksiyonunuzu yukarıdan ekleyebilirsiniz.
                  </p>
                ) : (
                  groups.map((grp) => {
                    const grpUrl = catalogUrl
                      ? `${catalogUrl}?group=${encodeURIComponent(grp.slug)}`
                      : '';
                    return (
                      <div
                        key={grp.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: grp.colorHex }}
                            />
                            <span className="truncate text-sm font-medium text-zinc-100">
                              {grp.name}
                            </span>
                            <Badge tone="default" className="text-[10px]">
                              {projects.filter((p) => p.groupId === grp.id).length} ürün
                            </Badge>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                            ?group={grp.slug}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {grpUrl ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Grup katalog linkini kopyala"
                              onClick={() => void handleCopy(grpUrl, `${grp.name} linki`)}
                            >
                              <Link2 className="h-4 w-4 text-amber-400" />
                            </Button>
                          ) : null}
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Grubu düzenle"
                            onClick={() => {
                              setEditingGroupId(grp.id);
                              setGroupName(grp.name);
                              setGroupDesc(grp.description ?? '');
                              setGroupColor(grp.colorHex);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            title="Grubu sil"
                            onClick={() => void handleDeleteGroup(grp)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-red-400" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>

          {/* 3. Ürün Vitrin Kontrol Tablosu */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  Katalog Ürün Yönetimi ({visibleCount}/{projects.length} görünür)
                </h2>
                <p className="text-xs text-zinc-400">
                  Hangi ürünlerin vitrinde yer alacağını, grubunu ve özel katalog fiyatını
                  hızlıca ayarlayın.
                </p>
              </div>
              <Select
                value={filterGroupId}
                onChange={(e) => setFilterGroupId(e.target.value)}
                className="w-48"
                aria-label="Gruba göre filtrele"
              >
                <option value="ALL">Tüm Gruplar</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
                <option value="UNGROUPED">Grupsuz</option>
              </Select>
            </div>

            {filteredProjects.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500">
                Bu filtrede kayıtlı proje bulunamadı.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs text-zinc-500">
                      <th className="py-2 pr-3 font-medium">Ürün</th>
                      <th className="py-2 px-3 font-medium">Grup</th>
                      <th className="py-2 px-3 font-medium">Önerilen Fiyat</th>
                      <th className="py-2 px-3 font-medium">Özel Katalog Fiyatı</th>
                      <th className="py-2 pl-3 text-right font-medium">Katalog</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {filteredProjects.map((project) => (
                      <tr key={project.id} className="hover:bg-zinc-900/40">
                        <td className="py-3 pr-3">
                          <div className="font-medium text-zinc-100">{project.name}</div>
                          {(project.tags ?? []).length > 0 ? (
                            <div className="mt-0.5 text-[11px] text-zinc-500">
                              {project.tags.map((t) => `#${t}`).join(' ')}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3 px-3">
                          <Select
                            value={project.groupId ?? ''}
                            onChange={(e) =>
                              void handleProjectGroupChange(project, e.target.value)
                            }
                            className="h-8 w-44 text-xs"
                            aria-label={`${project.name} grubu`}
                          >
                            <option value="">Grupsuz</option>
                            {groups.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.name}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-zinc-400">
                          {formatCurrency(project.suggestedRetailPrice, cur)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={0}
                              step="0.01"
                              value={priceDrafts[project.id] ?? ''}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [project.id]: e.target.value,
                                }))
                              }
                              placeholder="Varsayılan"
                              aria-label={`${project.name} özel katalog fiyatı`}
                              className="h-8 w-28 text-xs"
                            />
                            <Button
                              size="icon"
                              variant="secondary"
                              className="h-8 w-8"
                              title="Fiyatı kaydet"
                              onClick={() => void handleSaveProjectPrice(project)}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Button
                            size="sm"
                            variant={project.isCatalogVisible ? 'secondary' : 'ghost'}
                            onClick={() => void handleToggleProjectVisible(project)}
                          >
                            {project.isCatalogVisible ? (
                              <>
                                <Eye className="h-3.5 w-3.5 text-emerald-400" />
                                Görünür
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                                Gizli
                              </>
                            )}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
