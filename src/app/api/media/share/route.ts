import { getMediaObject } from "@/lib/storage";
import { createMediaStreamResponse, r2ErrorStatus } from "@/lib/media-response";

export const runtime = "nodejs";

export async function GET(request: Request) {
    const source = new URL(request.url).searchParams.get("url");
    const publicBaseUrl = process.env.R2_PUBLIC_URL?.trim();
    if (!source || !publicBaseUrl) return new Response("Media not found", { status: 404 });

    let sourceUrl: URL;
    let publicUrl: URL;
    try {
        sourceUrl = new URL(source);
        publicUrl = new URL(publicBaseUrl);
    } catch {
        return new Response("Invalid media URL", { status: 400 });
    }

    if (sourceUrl.protocol !== "https:" || sourceUrl.origin !== publicUrl.origin) {
        return new Response("Media not found", { status: 404 });
    }

    const basePath = publicUrl.pathname.replace(/\/+$/, "");
    let rawPathname = sourceUrl.pathname;
    if (basePath && basePath !== "/") {
        if (rawPathname !== basePath && !rawPathname.startsWith(`${basePath}/`)) {
            return new Response("Media not found", { status: 404 });
        }
        rawPathname = rawPathname.slice(basePath.length);
    }

    let key: string;
    try {
        key = rawPathname
            .split("/")
            .filter(Boolean)
            .map(decodeURIComponent)
            .join("/");
    } catch {
        return new Response("Invalid media path encoding", { status: 400 });
    }

    if (!key) return new Response("Media not found", { status: 404 });

    try {
        const object = await getMediaObject(key);
        return createMediaStreamResponse(object, request);
    } catch (error) {
        const status = r2ErrorStatus(error);
        return new Response(status === 404 ? "Media not found" : "Unable to load media", { status });
    }
}
