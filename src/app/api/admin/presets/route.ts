import { NextRequest } from "next/server";
import { HttpError, apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/auth/server";
import {
    addConfigurationPreset,
    applyConfigurationPreset,
    deleteConfigurationPreset,
    getConfigurationPresetsStore,
    updateConfigurationPreset,
} from "@/lib/site-settings";

export async function GET() {
    try {
        await requireAdmin();
        const store = await getConfigurationPresetsStore();
        return apiSuccess(store);
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function POST(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => ({}));
        const result = await addConfigurationPreset(body.yaml);
        return apiSuccess(result);
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function PUT(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => ({}));
        if (typeof body.id !== "string" || !body.id.trim()) {
            throw new HttpError(400, "Preset id is required");
        }
        const saved = await updateConfigurationPreset(body.id, body.yaml);
        const applied = body.apply === true ? await applyConfigurationPreset(body.id) : null;
        return apiSuccess({ ...saved, applied });
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function PATCH(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => ({}));
        if (body.action !== "apply" || typeof body.id !== "string" || !body.id.trim()) {
            throw new HttpError(400, "Unsupported action or missing preset id");
        }
        const applied = await applyConfigurationPreset(body.id);
        return apiSuccess(applied);
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function DELETE(request: NextRequest) {
    try {
        await requireAdmin();
        const id = request.nextUrl.searchParams.get("id");
        if (!id) {
            throw new HttpError(400, "Preset id query parameter is required");
        }
        const store = await deleteConfigurationPreset(id);
        return apiSuccess({ store });
    } catch (error) {
        return handleRouteError(error);
    }
}
