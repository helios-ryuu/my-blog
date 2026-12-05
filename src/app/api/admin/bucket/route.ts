import { NextRequest, NextResponse } from "next/server";
import { HttpError, apiError, apiSuccess, handleRouteError } from "@/lib/api-helpers";
import { requireAdmin } from "@/lib/auth/server";
import { bumpOverlayEffectsMediaRevision } from "@/lib/site-settings";
import {
    MEDIA_BUCKET_NAME,
    cleanStoragePath,
    createMediaFolder,
    deleteMediaObjects,
    getMediaUrl,
    listAllMediaFolders,
    listAllMediaPaths,
    listMedia,
    listMediaKeys,
    moveMediaFolder,
    moveMediaObject,
    uploadMediaFile,
} from "@/lib/storage";

export async function GET(req: NextRequest) {
    try {
        await requireAdmin();
        const action = req.nextUrl.searchParams.get("action");
        if (action === "list-folders") {
            return apiSuccess({ folders: await listAllMediaFolders() });
        }
        if (action === "list-all") {
            return apiSuccess(await listAllMediaPaths());
        }
        const prefix = req.nextUrl.searchParams.get("prefix") ?? "";
        const entries = await listMedia(prefix);
        return apiSuccess({ bucket: MEDIA_BUCKET_NAME, prefix: cleanStoragePath(prefix), ...entries });
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function POST(req: NextRequest) {
    try {
        await requireAdmin();
        const contentType = req.headers.get("content-type") ?? "";

        if (contentType.includes("application/json")) {
            const body = await req.json().catch(() => ({}));
            if (body.action !== "create-folder" || typeof body.path !== "string") {
                return apiError("action=create-folder and path are required", 400);
            }
            return apiSuccess({ path: await createMediaFolder(body.path) });
        }

        const form = await req.formData();
        const file = form.get("file");
        const prefixValue = form.get("prefix");
        const filenameValue = form.get("filename");
        const prefix = typeof prefixValue === "string" ? prefixValue : "";
        const customFilename = typeof filenameValue === "string" ? filenameValue : undefined;
        if (!(file instanceof File)) return apiError("file is required", 400);
        try {
            const uploaded = await uploadMediaFile(file, prefix, customFilename);
            await bumpOverlayEffectsMediaRevision().catch(() => {});
            return apiSuccess(uploaded);
        } catch (err) {
            if (err instanceof HttpError && err.status === 409 && err.message.startsWith("FILE_EXISTS:")) {
                const conflictName = err.message.slice("FILE_EXISTS:".length);
                return NextResponse.json(
                    {
                        success: false,
                        code: "FILE_EXISTS",
                        filename: conflictName,
                        message: "A file with this name already exists in this folder",
                    },
                    { status: 409 },
                );
            }
            throw err;
        }
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function DELETE(req: NextRequest) {
    try {
        await requireAdmin();
        const body = await req.json().catch(() => ({}));
        if (typeof body.path !== "string") return apiError("path is required", 400);
        const cleanPath = cleanStoragePath(body.path);
        if (!cleanPath) return apiError("path is required", 400);

        const targets = body.type === "folder"
            ? await listMediaKeys(cleanPath)
            : [cleanPath];
        await deleteMediaObjects(targets);
        await bumpOverlayEffectsMediaRevision().catch(() => {});
        return apiSuccess({ path: cleanPath, removed: targets.length });
    } catch (error) {
        return handleRouteError(error);
    }
}

export async function PATCH(req: NextRequest) {
    try {
        await requireAdmin();
        const body = await req.json().catch(() => ({}));
        if (typeof body.from !== "string" || typeof body.to !== "string") {
            return apiError("from and to are required", 400);
        }

        if (body.type === "folder") {
            const moved = await moveMediaFolder(body.from, body.to);
            await bumpOverlayEffectsMediaRevision().catch(() => {});
            return apiSuccess({ path: cleanStoragePath(body.to), moved });
        }

        const path = await moveMediaObject(body.from, body.to);
        await bumpOverlayEffectsMediaRevision().catch(() => {});
        return apiSuccess({ path, publicUrl: getMediaUrl(path) });
    } catch (error) {
        if (error instanceof HttpError && error.status === 409 && error.message.startsWith("TARGET_EXISTS:")) {
            const conflictName = error.message.slice("TARGET_EXISTS:".length);
            return NextResponse.json(
                {
                    success: false,
                    code: "TARGET_EXISTS",
                    name: conflictName,
                    message: `"${conflictName}" already exists at the destination`,
                },
                { status: 409 },
            );
        }
        return handleRouteError(error);
    }
}
