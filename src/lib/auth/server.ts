import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/auth/admin";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";
import type { User } from "@/types/user";

export async function getCurrentUser(): Promise<User | null> {
    try {
        const cookieStore = await cookies();
        const session = await verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
        if (!session) return null;
        return getAdminUser(session.username);
    } catch {
        return null;
    }
}

export async function requireAdmin(): Promise<User> {
    const current = await getCurrentUser();
    if (!current) throw new Error("UNAUTHORIZED");
    return current;
}
