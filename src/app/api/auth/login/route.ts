import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { apiError, apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { getAdminUser, verifyAdminCredentials } from "@/lib/auth/admin";
import { checkLoginRateLimit, clearLoginFailures, extractClientIp, recordLoginFailure } from "@/lib/auth/rate-limit";
import { createSessionPayload, SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(req: NextRequest) {
    try {
        const clientIp = extractClientIp(req.headers);
        const rateLimit = checkLoginRateLimit(clientIp);
        if (!rateLimit.allowed) {
            const response = apiError("Too many failed login attempts. Please try again later.", 429);
            response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
            return response;
        }

        const body = await req.json().catch(() => ({}));
        const username = typeof body.username === "string" ? body.username.trim() : "";
        const password = typeof body.password === "string" ? body.password : "";
        if (!username || !password) return apiError("Username and password are required", 400);
        if (username.length > 200 || password.length > 1024) return apiError("Credentials are too long", 400);

        const verification = await verifyAdminCredentials(username, password);
        if (verification === "misconfigured") {
            console.error("Admin authentication is misconfigured: configure exactly one valid password source");
            return apiError("Authentication is temporarily unavailable", 503);
        }

        if (verification === "invalid_credentials") {
            recordLoginFailure(clientIp);
            return apiError("Invalid username or password", 401);
        }

        clearLoginFailures(clientIp);
        const user = getAdminUser(username);
        const token = await signSession(createSessionPayload(user.username));
        const cookieStore = await cookies();
        cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions);
        return apiSuccess(user);
    } catch (err) {
        return handleRouteError(err);
    }
}
