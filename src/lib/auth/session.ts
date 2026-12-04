export const SESSION_COOKIE = "helios_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload {
    username: string;
    role: "admin";
    exp: number;
}

function getSecret(): string {
    const secret = process.env.SESSION_SECRET;
    if (secret) return secret;
    if (process.env.NODE_ENV === "production") {
        throw new Error("SESSION_SECRET is required in production");
    }
    return "helios-blog-development-secret";
}

function base64UrlEncodeBytes(input: Uint8Array): string {
    if (typeof Buffer !== "undefined") {
        return Buffer.from(input).toString("base64url");
    }
    let binary = "";
    for (let i = 0; i < input.length; i += 1) {
        binary += String.fromCharCode(input[i]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlEncode(input: string): string {
    return base64UrlEncodeBytes(new TextEncoder().encode(input));
}

function base64UrlDecode(input: string): string {
    if (typeof Buffer !== "undefined") {
        return Buffer.from(input, "base64url").toString("utf8");
    }
    const padded = input + "=".repeat((4 - (input.length % 4)) % 4);
    const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
}

async function hmac(message: string): Promise<string> {
    const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(getSecret()),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
    return base64UrlEncodeBytes(new Uint8Array(signature));
}

export function safeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export function createSessionPayload(username: string): SessionPayload {
    return {
        username,
        role: "admin",
        exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    };
}

export async function signSession(payload: SessionPayload): Promise<string> {
    const encoded = base64UrlEncode(JSON.stringify(payload));
    return `${encoded}.${await hmac(encoded)}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
    if (!token) return null;
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature) return null;
    const expected = await hmac(encoded);
    if (!safeEqual(signature, expected)) return null;
    try {
        const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
        if (!payload.username || payload.role !== "admin" || !payload.exp) return null;
        if (payload.exp < Math.floor(Date.now() / 1000)) return null;
        return payload;
    } catch {
        return null;
    }
}

export const sessionCookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
};
