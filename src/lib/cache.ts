/**
 * High-concurrency 2-tier cache, singleflight request coalescing, and sliding-window rate limiter.
 * Works zero-config on localhost and inside Cloudflare Worker isolates.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const g = globalThis as unknown as {
  __taMemoryCache?: Map<string, CacheEntry<unknown>>;
  __taInflight?: Map<string, Promise<unknown>>;
  __taRateBuckets?: Map<string, number[]>;
};

const memoryCache = (g.__taMemoryCache ??= new Map());
const inflightMap = (g.__taInflight ??= new Map());
const rateBuckets = (g.__taRateBuckets ??= new Map());

const MAX_MEMORY_CACHE_ENTRIES = 500;

export function getCachedValue<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  // LRU bump
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return entry.value as T;
}

export function setCachedValue<T>(key: string, value: T, ttlMs: number): void {
  if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

/**
 * Singleflight coalescing: if N users request the exact same key concurrently,
 * only 1 upstream work promise executes and all N callers await it.
 */
export async function withSingleflight<T>(
  key: string,
  fn: () => Promise<T>
): Promise<{ data: T; coalesced: boolean }> {
  const existing = inflightMap.get(key) as Promise<T> | undefined;
  if (existing) {
    const data = await existing;
    return { data, coalesced: true };
  }
  const promise = fn().finally(() => {
    inflightMap.delete(key);
  });
  inflightMap.set(key, promise);
  const data = await promise;
  return { data, coalesced: false };
}

/**
 * Sliding-window rate limiter per client IP.
 */
export function checkRateLimit(
  clientKey: string,
  maxRequests = 15,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps: number[] = (rateBuckets.get(clientKey) || []).filter(
    (ts: number) => ts > cutoff
  );

  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(clientKey, timestamps);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  timestamps.push(now);
  rateBuckets.set(clientKey, timestamps);

  // Prevent unbounded bucket growth
  if (rateBuckets.size > 5000) {
    const firstKey = rateBuckets.keys().next().value;
    if (firstKey) rateBuckets.delete(firstKey);
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSec: 0,
  };
}
