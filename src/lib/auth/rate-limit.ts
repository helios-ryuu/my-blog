const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const MAX_TRACKED_IPS = 500;

interface FailureRecord {
    timestamps: number[];
}

const failureStore = new Map<string, FailureRecord>();

function pruneRecord(key: string, now: number): number[] {
    const existing = failureStore.get(key);
    if (!existing) return [];
    const active = existing.timestamps.filter((ts) => now - ts < WINDOW_MS);
    if (active.length === 0) {
        failureStore.delete(key);
    } else if (active.length !== existing.timestamps.length) {
        existing.timestamps = active;
    }
    return active;
}

function evictExpiredEntries(now: number): void {
    if (failureStore.size <= MAX_TRACKED_IPS) return;
    for (const key of failureStore.keys()) {
        pruneRecord(key, now);
    }
}

export function extractClientIp(headers: Headers): string {
    const forwardedFor = headers.get("x-forwarded-for");
    if (forwardedFor) {
        const first = forwardedFor.split(",")[0]?.trim();
        if (first) return first;
    }
    const realIp = headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    return "unknown";
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const active = pruneRecord(ip, now);
    if (active.length < MAX_FAILED_ATTEMPTS) {
        return { allowed: true, retryAfterSeconds: 0 };
    }
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
}

export function recordLoginFailure(ip: string): void {
    const now = Date.now();
    evictExpiredEntries(now);
    const active = pruneRecord(ip, now);
    active.push(now);
    failureStore.set(ip, { timestamps: active });
}

export function clearLoginFailures(ip: string): void {
    failureStore.delete(ip);
}
