'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import { formatCustomerQuoteText } from '@/lib/costing/quote-formatter';
import { formatCurrency, type CurrencyCode } from '@/lib/format';
import { useToast } from '@/components/ui/toast-provider';
import { Button, Input, Label, Modal, Textarea } from '@/components/ui/primitives';

export function QuoteModal({
  open,
  onClose,
  projectName,
  unitGrossPrice,
  vatPct,
  currency,
  materialsSummary,
}: {
  open: boolean;
  onClose: () => void;
  projectName: string;
  unitGrossPrice: number;
  vatPct: number;
  currency: CurrencyCode;
  materialsSummary: string[];
}) {
  const { toast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [leadDays, setLeadDays] = useState(3);
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const quoteText = useMemo(
    () =>
      formatCustomerQuoteText({
        projectName,
        customerName,
        quantity,
        unitGrossPrice,
        vatPct,
        currency,
        estimatedLeadDays: leadDays,
        materialsSummary,
        notes,
      }),
    [
      projectName,
      customerName,
      quantity,
      unitGrossPrice,
      vatPct,
      currency,
      leadDays,
      materialsSummary,
      notes,
    ],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(quoteText);
      setCopied(true);
      toast({
        title: 'Teklif metni panoya kopyalandı',
        description: 'WhatsApp veya e-posta üzerinden doğrudan yapıştırabilirsiniz.',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: 'Kopyalama başarısız',
        description: 'Tarayıcı pano izni reddedildi.',
        tone: 'error',
      });
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Müşteri Fiyat Teklifi"
        description="İç maliyetler gizli tutularak müşteriye hazır teklif özeti oluşturulur."
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-1">
              <Label htmlFor="qt-customer">Müşteri Adı</Label>
              <Input
                id="qt-customer"
                placeholder="ör. Ahmet Bey"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="qt-qty">Adet</Label>
              <Input
                id="qt-qty"
                type="number"
                min={1}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="qt-days">Teslim (İş Günü)</Label>
              <Input
                id="qt-days"
                type="number"
                min={1}
                value={leadDays}
                onChange={(e) =>
                  setLeadDays(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                }
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="qt-notes">Teklif Notu (İsteğe Bağlı)</Label>
            <Textarea
              id="qt-notes"
              placeholder="ör. Kargo alıcıya aittir, teklif 7 gün geçerlidir."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label>Önizleme</Label>
            <pre
              data-testid="quote-preview"
              className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-sans text-xs leading-relaxed text-zinc-200"
            >
              {quoteText}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="text-xs text-zinc-400">
              Toplam:{' '}
              <span className="font-mono text-sm font-bold text-amber-300">
                {formatCurrency(unitGrossPrice * quantity, currency)}
              </span>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Yazdır / PDF
              </Button>
              <Button size="sm" onClick={() => void handleCopy()}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Kopyalandı' : 'Metni Kopyala'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {open ? (
        <div className="print-only p-8 text-zinc-950">
          <h1 className="text-xl font-bold">LayerCost — 3D Baskı Fiyat Teklifi</h1>
          <p className="mt-1 text-xs text-zinc-600">
            Tarih: {new Date().toLocaleDateString('tr-TR')}
          </p>
          <pre className="mt-6 whitespace-pre-wrap font-sans text-sm leading-relaxed">
            {quoteText}
          </pre>
        </div>
      ) : null}
    </>
  );
}
