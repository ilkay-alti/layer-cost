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
import { formatCurrency, type CurrencyCode } from '@/lib/format';
import { Card } from '@/components/ui/primitives';

const CHART_COLORS = ['#f59e0b', '#06b6d4', '#8b5cf6', '#ef4444', '#10b981', '#ec4899'];

export function CalculatorCharts({
  cogsChartData,
  retailChartData,
  currency,
}: {
  cogsChartData: Array<{ name: string; value: number }>;
  retailChartData: Array<{ name: string; tutar: number; fill: string }>;
  currency: CurrencyCode;
}) {
  return (
    <>
      {cogsChartData.length > 0 ? (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold text-zinc-100">COGS Dağılımı</h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={cogsChartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {cogsChartData.map((entry, index) => (
                    <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, currency)}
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
            {cogsChartData.map((entry, idx) => (
              <span
                key={entry.name}
                className="flex items-center gap-1.5 text-[11px] text-zinc-400"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                {entry.name}
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      {retailChartData.length > 0 ? (
        <Card className="p-5">
          <h3 className="mb-2 text-sm font-semibold text-zinc-100">Satış Fiyatı Kırılımı</h3>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={retailChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                <YAxis stroke="#71717a" fontSize={11} />
                <Tooltip
                  formatter={(value: number) => formatCurrency(value, currency)}
                  contentStyle={{
                    backgroundColor: '#18181b',
                    borderColor: '#3f3f46',
                    borderRadius: '0.5rem',
                    color: '#fafafa',
                  }}
                />
                <Bar dataKey="tutar" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {retailChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      ) : null}
    </>
  );
}
