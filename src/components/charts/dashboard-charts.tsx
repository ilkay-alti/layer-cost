'use client';

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, formatGrams, type CurrencyCode } from '@/lib/format';
import { Card } from '@/components/ui/primitives';

const PIE_COLORS = ['#f59e0b', '#06b6d4', '#10b981', '#8b5cf6', '#ef4444', '#ec4899'];

export function DashboardCharts({
  materialData,
  recentJobsChart,
  currency,
}: {
  materialData: Array<{ name: string; value: number }>;
  recentJobsChart: Array<{ name: string; Maliyet: number; Satış: number }>;
  currency: CurrencyCode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-100">
          Materyale Göre Stok Dağılımı (g)
        </h2>
        {materialData.length === 0 ? (
          <p className="py-12 text-center text-sm text-zinc-500">Aktif stok verisi yok.</p>
        ) : (
          <>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={materialData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {materialData.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => formatGrams(val)}
                    contentStyle={{
                      backgroundColor: '#18181b',
                      borderColor: '#3f3f46',
                      borderRadius: '0.5rem',
                      color: '#fafafa',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              {materialData.map((entry, idx) => (
                <span
                  key={entry.name}
                  className="flex items-center gap-1.5 text-xs text-zinc-400"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {entry.name} ({formatGrams(entry.value)})
                </span>
              ))}
            </div>
          </>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-100">
          Son Baskılarda Maliyet vs Satış
        </h2>
        {recentJobsChart.length === 0 ? (
          <p className="py-12 text-center text-sm text-zinc-500">Henüz baskı kaydı yok.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recentJobsChart}>
                <XAxis dataKey="name" stroke="#71717a" fontSize={10} />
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
                <Bar
                  dataKey="Maliyet"
                  fill="#71717a"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="Satış"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
