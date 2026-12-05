import { NextRequest } from "next/server";
import { HttpError, apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/auth/server";
import {
    addOverlayEffectItem,
    deleteOverlayEffectItem,
    getOverlayEffectsStore,
    toggleOverlayEffectItem,
    toggleOverlayEffectsMaster,
    updateOverlayEffectItem,
    updateOverlayEffectZIndex,
} from "@/lib/site-settings";

export async function GET() {
    try {
        await requireAdmin();
        const store = await getOverlayEffectsStore();
        return apiSuccess(store);
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function POST(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new HttpError(400, "Invalid overlay effect payload");
        }
        const payload = body as Record<string, unknown>;
        const result = await addOverlayEffectItem(payload.yaml);
        return apiSuccess(result);
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function PATCH(request: NextRequest) {
    try {
        await requireAdmin();
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new HttpError(400, "Invalid overlay effects payload");
        }
        const payload = body as Record<string, unknown>;

        if (payload.action === "toggle_master") {
            if (typeof payload.enabled !== "boolean") {
                throw new HttpError(400, "enabled must be a boolean");
            }
            const store = await toggleOverlayEffectsMaster(payload.enabled);
            return apiSuccess({ store });
        }

        if (payload.action === "toggle_item") {
            if (typeof payload.id !== "string" || !payload.id.trim() || typeof payload.enabled !== "boolean") {
                throw new HttpError(400, "Invalid toggle_item payload");
            }
            const store = await toggleOverlayEffectItem(payload.id.trim(), payload.enabled);
            return apiSuccess({ store });
        }

        if (payload.action === "update_item") {
            if (typeof payload.id !== "string" || !payload.id.trim()) {
                throw new HttpError(400, "Effect id is required");
            }
            const result = await updateOverlayEffectItem(payload.id.trim(), payload.yaml);
            return apiSuccess(result);
        }

        if (payload.action === "set_z_index") {
            if (typeof payload.id !== "string" || !payload.id.trim() || typeof payload.zIndex !== "number") {
                throw new HttpError(400, "Effect id and integer zIndex are required");
            }
            const store = await updateOverlayEffectZIndex(payload.id.trim(), payload.zIndex);
            return apiSuccess({ store });
        }

        throw new HttpError(400, "Invalid overlay effects action");
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function DELETE(request: NextRequest) {
    try {
        await requireAdmin();
        let id = request.nextUrl.searchParams.get("id")?.trim() || "";
        if (!id) {
            const body = await request.json().catch(() => null);
            if (body && typeof body === "object" && !Array.isArray(body) && typeof (body as { id?: unknown }).id === "string") {
                id = ((body as { id: string }).id).trim();
            }
        }
        if (!id) {
            throw new HttpError(400, "Effect id is required");
        }
        const store = await deleteOverlayEffectItem(id);
        return apiSuccess({ store });
    } catch (error) {
        return handleRouteError(error);
    }
}
