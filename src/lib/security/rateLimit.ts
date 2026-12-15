type BucketEntry = {
  timestamps: number[];
};

const buckets = new Map<string, BucketEntry>();

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function isRateLimited(
  key: string,
  limit: number,
  windowMs: number,
): { limited: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = buckets.get(key);
  const recent = (existing?.timestamps ?? []).filter((ts) => ts > cutoff);
  buckets.set(key, { timestamps: recent });

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { limited: true, retryAfterSeconds };
  }

  return { limited: false, retryAfterSeconds: 0 };
}

export function recordRateLimitHit(key: string, windowMs: number) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = buckets.get(key);
  const recent = (existing?.timestamps ?? []).filter((ts) => ts > cutoff);
  recent.push(now);
  buckets.set(key, { timestamps: recent });
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const check = isRateLimited(key, limit, windowMs);
  if (check.limited) {
    return { allowed: false, retryAfterSeconds: check.retryAfterSeconds };
  }
  recordRateLimitHit(key, windowMs);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimitsForTest() {
  buckets.clear();
}
