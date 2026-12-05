import { NextRequest } from "next/server";
import { apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/auth/server";
import { getAccentColor, getBannerConfig, updateSiteSettings } from "@/lib/site-settings";

export async function GET() {
    try {
        await requireAdmin();
        const [accentColor, bannerConfig] = await Promise.all([getAccentColor(), getBannerConfig()]);
        return apiSuccess({ accentColor, bannerConfig });
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function PATCH(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => ({}));
        const updated = await updateSiteSettings({
            accentColor: body.accentColor,
            bannerConfig: body.bannerConfig,
        });
        return apiSuccess(updated);
    } catch (error) {
        return handleRouteError(error);
    }
}
