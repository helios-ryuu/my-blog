const MAX_JWT_FUTURE_RETRIES = 2;
const RETRY_DELAYS_MS = [600, 1200] as const;

function delay(ms: number, signal?: AbortSignal | null): Promise<void> {
    if (!signal) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
            return;
        }
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        function onAbort() {
            clearTimeout(timer);
            reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
        }
        signal.addEventListener("abort", onAbort, { once: true });
    });
}

/**
 * Retries transient HTTP 401 "JWT issued at future" responses caused by
 * brief clock skew between Supabase gateway token exchange and PostgREST.
 */
export async function fetchWithJwtClockSkewRetry(
    input: RequestInfo | URL,
    init?: RequestInit,
): Promise<Response> {
    const hasConsumableRequestBody = input instanceof Request && input.body !== null;

    for (let attempt = 0; ; attempt++) {
        const response = await fetch(input, init);
        if (
            response.status !== 401
            || attempt >= MAX_JWT_FUTURE_RETRIES
            || init?.signal?.aborted
            || hasConsumableRequestBody
        ) {
            return response;
        }

        const bodyText = await response.clone().text().catch(() => "");
        if (!bodyText.toLowerCase().includes("jwt issued at future")) {
            return response;
        }

        void response.body?.cancel().catch(() => undefined);
        const waitMs = RETRY_DELAYS_MS[attempt] ?? RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
        await delay(waitMs, init?.signal);
    }
}
