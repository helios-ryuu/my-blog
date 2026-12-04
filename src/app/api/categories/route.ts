import { apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { getCachedCategories } from "@/lib/categories-db";

export async function GET() {
    try {
        return apiSuccess(await getCachedCategories());
    } catch (error) {
        return handleRouteError(error);
    }
}
