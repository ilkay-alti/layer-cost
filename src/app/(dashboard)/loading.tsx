import { Card } from '@/components/ui/primitives';

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-7 w-56 animate-pulse rounded-lg bg-zinc-900" />
        <div className="h-4 w-80 animate-pulse rounded bg-zinc-900/70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <Card key={idx} className="h-28 animate-pulse bg-zinc-900/60" />
        ))}
      </div>
      <Card className="h-72 animate-pulse bg-zinc-900/60" />
    </div>
  );
}
