import type { SpoolStatus } from '@/lib/repository/types';

export function computeSpoolStatus(
  remainingGrams: number,
  spoolThreshold: number | null | undefined,
  globalThreshold: number,
  currentStatus?: SpoolStatus,
): SpoolStatus {
  if (currentStatus === 'ARCHIVED') return 'ARCHIVED';
  if (remainingGrams <= 0) return 'EMPTY';
  const threshold = spoolThreshold ?? globalThreshold;
  if (remainingGrams <= threshold) return 'LOW';
  return 'ACTIVE';
}
