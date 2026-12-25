'use client';

import { useCallback, useEffect, useState } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import { useWorkspace } from '@/hooks/use-workspace';
import { formatCurrency } from '@/lib/format';
import { SUPPLY_CATEGORIES } from '@/lib/validators/schemas';
import type { SupplyCategory, SupplyItemDTO, UserSettingsDTO } from '@/lib/repository/types';
import { useToast } from '@/components/ui/toast-provider';
import { Badge, Button, Card, Input, Label, Modal, Select } from '@/components/ui/primitives';

const CATEGORY_LABELS: Record<SupplyCategory, string> = {
  HARDWARE: 'Donanım',
  PACKAGING: 'Paketleme',
  CONSUMABLE: 'Sarf Malzeme',
  SHIPPING: 'Kargo',
};

export default function SuppliesPage() {
  const { toast } = useToast();
  const { repo, isReady, refreshTrigger, notifyChanged } = useWorkspace();
  const [items, setItems] = useState<SupplyItemDTO[]>([]);
  const [settings, setSettings] = useState<UserSettingsDTO | null>(null);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SupplyCategory>('HARDWARE');
  const [unitCost, setUnitCost] = useState('5');
  const [unitLabel, setUnitLabel] = useState('adet');

  const load = useCallback(async () => {
    const [list, s] = await Promise.all([repo.listSupplies(), repo.getSettings()]);
    setItems(list);
    setSettings(s);
  }, [repo]);

  useEffect(() => {
    if (!isReady) return;
    void load();
  }, [isReady, load, refreshTrigger]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await repo.createSupply({
      name,
      category,
      unitCost: Number.parseFloat(unitCost) || 0,
      unitLabel: unitLabel || 'adet',
    });
    setOpen(false);
    setName('');
    notifyChanged();
    toast({ title: 'BOM kalemi eklendi', description: `${name} kataloğa kaydedildi.` });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Donanım & Paketleme (BOM)
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Mıknatıs, heat-set insert, vida ve kargo kutularını bir kez tanımlayıp tüm
            projelerde kullanın.
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Yeni Kalem
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.id} className="flex items-start justify-between p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-cyan-400">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-zinc-100">{item.name}</p>
                <Badge tone="cyan" className="mt-1">
                  {CATEGORY_LABELS[item.category]}
                </Badge>
                <p className="mt-2 font-mono text-sm font-bold text-amber-300">
                  {formatCurrency(item.unitCost, settings?.currency ?? 'TRY')}{' '}
                  <span className="text-xs font-normal text-zinc-400">/ {item.unitLabel}</span>
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={async () => {
                await repo.deleteSupply(item.id);
                notifyChanged();
                await load();
              }}
              title="Kalemi sil"
            >
              <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-400" />
            </Button>
          </Card>
        ))}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Yeni BOM Kalemi Ekle"
        description="Maliyet hesaplayıcıda hızlıca ekleyebilmek için birim maliyet girin."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="sup-name">Kalem Adı</Label>
            <Input
              id="sup-name"
              required
              placeholder="ör. 6×3mm Neodimyum Mıknatıs"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="sup-cat">Kategori</Label>
              <Select
                id="sup-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupplyCategory)}
              >
                {SUPPLY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="sup-cost">Birim Maliyet</Label>
              <Input
                id="sup-cost"
                type="number"
                step="0.01"
                min={0}
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="sup-unit">Birim</Label>
              <Input
                id="sup-unit"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Kaydet</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
