import type { GetObjectCommandOutput } from "@aws-sdk/client-s3";

export function r2ErrorStatus(error: unknown): number {
    const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    return status === 404 ? 404 : 500;
}

function stripWeakPrefix(etag: string): string {
    return etag.trim().replace(/^W\//i, "");
}

function matchesIfNoneMatch(ifNoneMatch: string | null, objectEtag: string | undefined): boolean {
    if (!ifNoneMatch || !objectEtag) return false;
    const normalizedTarget = stripWeakPrefix(objectEtag);
    return ifNoneMatch
        .split(",")
        .map((tag) => stripWeakPrefix(tag))
        .some((tag) => tag === "*" || tag === normalizedTarget);
}

export function createMediaStreamResponse(object: GetObjectCommandOutput, request?: Request): Response {
    if (!object.Body) {
        return new Response("Media not found", { status: 404 });
    }

    const headers = new Headers({
        // Always revalidate so replaced or renamed files are never pinned as immutable
        "Cache-Control": "public, max-age=0, must-revalidate",
        "Content-Type": object.ContentType || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
    });
    if (object.ETag) headers.set("ETag", object.ETag);
    if (object.LastModified) headers.set("Last-Modified", object.LastModified.toUTCString());

    const ifNoneMatch = request?.headers.get("if-none-match") ?? null;
    if (matchesIfNoneMatch(ifNoneMatch, object.ETag)) {
        object.Body.transformToWebStream().cancel().catch(() => {});
        return new Response(null, { status: 304, headers });
    }

    if (object.ContentLength !== undefined) headers.set("Content-Length", String(object.ContentLength));
    return new Response(object.Body.transformToWebStream(), { headers });
}
