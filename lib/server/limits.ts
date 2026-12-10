const windows = new Map<string, number[]>();
const inFlight = new Set<string>();

let currentDay = "";
let sentToday = 0;

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/// Returns true when the bucket has exceeded its allowance.
export function rateLimited(bucket: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (windows.get(bucket) ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  windows.set(bucket, recent);

  if (windows.size > 10_000) {
    for (const [key, times] of windows) {
      if (times.every((time) => now - time >= windowMs)) windows.delete(key);
    }
  }
  return recent.length > max;
}

/// Reserve a one-shot key so duplicate submissions cannot race each other.
export function reserve(key: string): boolean {
  if (inFlight.has(key)) return false;
  inFlight.add(key);
  return true;
}

export function release(key: string): void {
  inFlight.delete(key);
}

export function dailyBudget(limit: number): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== currentDay) {
    currentDay = today;
    sentToday = 0;
  }
  return sentToday < limit;
}

export function recordRelay(): void {
  sentToday += 1;
}

export function relayedToday(): number {
  return sentToday;
}
