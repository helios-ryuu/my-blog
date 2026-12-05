import { getMediaObject } from "@/lib/storage";
import { createMediaStreamResponse, r2ErrorStatus } from "@/lib/media-response";

export const runtime = "nodejs";

interface RouteContext {
    params: Promise<{ key: string[] }>;
}

export async function GET(request: Request, { params }: RouteContext) {
    try {
        const { key } = await params;
        const object = await getMediaObject(key.join("/"));
        return createMediaStreamResponse(object, request);
    } catch (error) {
        const status = r2ErrorStatus(error);
        return new Response(status === 404 ? "Media not found" : "Unable to load media", { status });
    }
}
