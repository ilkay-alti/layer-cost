interface Bucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(): void;
}

const MAX_TRACKED_KEYS = 5_000;

export function createSlidingWindowRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  now?: () => number;
}): RateLimiter {
  const { windowMs, maxRequests } = options;
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, Bucket>();

  const pruneStale = (currentMs: number) => {
    const cutoff = currentMs - windowMs;
    for (const [k, bucket] of buckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(k);
      } else {
        bucket.timestamps = fresh;
      }
    }
  };

  return {
    check(key: string): RateLimitResult {
      const currentMs = now();
      const cutoff = currentMs - windowMs;

      if (buckets.size >= MAX_TRACKED_KEYS) {
        pruneStale(currentMs);
        if (buckets.size >= MAX_TRACKED_KEYS) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) buckets.delete(oldestKey);
        }
      }

      const existing = buckets.get(key);
      const active = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

      if (active.length >= maxRequests) {
        const oldestActive = active[0] ?? currentMs;
        const retryAfterMs = Math.max(1000, oldestActive + windowMs - currentMs);
        buckets.set(key, { timestamps: active });
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
        };
      }

      active.push(currentMs);
      buckets.set(key, { timestamps: active });
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSeconds: 0,
      };
    },

    reset(): void {
      buckets.clear();
    },
  };
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}
