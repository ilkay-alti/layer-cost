'use client';

import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, type CurrencyCode } from '@/lib/format';
import type { FinancialPnlSummary } from '@/lib/finance/pnl';
import { Card } from '@/components/ui/primitives';

export function FinanceCharts({
  pnl,
  currency,
}: {
  pnl: FinancialPnlSummary;
  currency: CurrencyCode;
}) {
  const pnlBars = [
    { name: 'Toplam Gelir', value: pnl.totalRevenue, color: '#06b6d4' },
    { name: 'Üretim COGS', value: pnl.productionCogs, color: '#71717a' },
    { name: 'Fire Zararı', value: pnl.failureWasteLoss, color: '#ef4444' },
    {
      name: 'Net Kâr',
      value: pnl.netProfit,
      color: pnl.netProfit >= 0 ? '#10b981' : '#ef4444',
    },
  ];

  const cashFlowBars = [
    { name: 'Tahsil Edilen', value: pnl.totalCollectedCash, color: '#10b981' },
    { name: 'Bekleyen Alacak', value: pnl.totalPendingReceivable, color: '#f59e0b' },
    { name: 'Filament Varlığı', value: pnl.inventoryAssetValue, color: '#8b5cf6' },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-100">
          Kâr / Zarar Kırılımı (Gelir − COGS − Fire)
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pnlBars}>
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                formatter={(val: number) => formatCurrency(val, currency)}
                contentStyle={{
                  backgroundColor: '#18181b',
                  borderColor: '#3f3f46',
                  borderRadius: '0.5rem',
                  color: '#fafafa',
                }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {pnlBars.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-100">
          Nakit Akışı, Açık Alacak & Stok Varlığı
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cashFlowBars}>
              <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} />
              <Tooltip
                formatter={(val: number) => formatCurrency(val, currency)}
                contentStyle={{
                  backgroundColor: '#18181b',
                  borderColor: '#3f3f46',
                  borderRadius: '0.5rem',
                  color: '#fafafa',
                }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {cashFlowBars.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
