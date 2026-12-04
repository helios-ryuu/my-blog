import { getCurrentUser } from "@/lib/auth/server";
import { apiSuccess } from "@/lib/api-helpers";

export async function GET() {
    const current = await getCurrentUser();
    if (!current) {
        return apiSuccess(null);
    }
    return apiSuccess(current);
}
