import {
    CopyObjectCommand,
    DeleteObjectsCommand,
    GetObjectCommand,
    HeadObjectCommand,
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
    type GetObjectCommandOutput,
} from "@aws-sdk/client-s3";
import { HttpError } from "@/lib/api-helpers";

export const MEDIA_BUCKET_NAME = process.env.R2_BUCKET_NAME?.trim() || "my-blog";
const MAX_MEDIA_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MEDIA_TYPES = new Set([
    "image/avif",
    "image/gif",
    "image/jpeg",
    "image/png",
    "image/webp",
]);

export interface MediaEntry {
    name: string;
    path: string;
    publicUrl: string;
    size: number;
    mimetype: string;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface MediaFolder {
    name: string;
    path: string;
    size?: number;
    fileCount?: number;
}

let cachedClient: S3Client | null = null;

function requiredEnv(name: "R2_ENDPOINT" | "R2_ACCESS_KEY_ID" | "R2_SECRET_ACCESS_KEY"): string {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is required for Cloudflare R2`);
    return value;
}

function normalizeEndpoint(endpoint: string): string {
    const url = new URL(endpoint);
    const bucketSuffix = `/${MEDIA_BUCKET_NAME}`;
    if (url.pathname.replace(/\/$/, "") === bucketSuffix) url.pathname = "/";
    return url.toString().replace(/\/$/, "");
}

function getR2Client(): S3Client {
    if (cachedClient) return cachedClient;
    cachedClient = new S3Client({
        region: "auto",
        endpoint: normalizeEndpoint(requiredEnv("R2_ENDPOINT")),
        credentials: {
            accessKeyId: requiredEnv("R2_ACCESS_KEY_ID"),
            secretAccessKey: requiredEnv("R2_SECRET_ACCESS_KEY"),
        },
    });
    return cachedClient;
}

export function cleanStoragePath(path: string): string {
    const parts = path.replace(/\\/g, "/").split("/").filter(Boolean);
    if (parts.some((part) => part === "." || part === "..")) {
        throw new HttpError(400, "Invalid storage path");
    }
    return parts.join("/");
}

function encodeStoragePath(path: string): string {
    return cleanStoragePath(path).split("/").map(encodeURIComponent).join("/");
}

export function getMediaUrl(path: string): string {
    const encodedPath = encodeStoragePath(path);
    const publicBaseUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "");
    return publicBaseUrl ? `${publicBaseUrl}/${encodedPath}` : `/api/media/${encodedPath}`;
}

function safeFileName(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "") || "image";
}

function inferMimeType(path: string): string {
    const extension = path.split(".").pop()?.toLowerCase();
    const types: Record<string, string> = {
        avif: "image/avif",
        gif: "image/gif",
        jpeg: "image/jpeg",
        jpg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
    };
    return (extension && types[extension]) || "application/octet-stream";
}

function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
    if (buf.length < 4) return null;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
        return "image/png";
    }
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        return "image/jpeg";
    }
    // GIF: GIF87a / GIF89a
    if (buf.length >= 6) {
        const header = buf.subarray(0, 6).toString("ascii");
        if (header === "GIF87a" || header === "GIF89a") {
            return "image/gif";
        }
    }
    // WebP: RIFF....WEBP
    if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
        return "image/webp";
    }
    // AVIF: ISO BMFF 'ftyp' followed by avif/avis/mif1/msf1
    if (buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
        const brand = buf.subarray(8, 12).toString("ascii");
        if (brand === "avif" || brand === "avis" || brand === "mif1" || brand === "msf1") {
            return "image/avif";
        }
    }

    return null;
}

export async function listMedia(prefix = ""): Promise<{
    folders: MediaFolder[];
    files: MediaEntry[];
    totalSize: number;
    totalFiles: number;
}> {
    const cleanPrefix = cleanStoragePath(prefix);
    const objectPrefix = cleanPrefix ? `${cleanPrefix}/` : "";
    const folderMap = new Map<string, { name: string; path: string; size: number; fileCount: number }>();
    const files: MediaEntry[] = [];
    let totalSize = 0;
    let totalFiles = 0;
    let continuationToken: string | undefined;

    do {
        const result = await getR2Client().send(new ListObjectsV2Command({
            Bucket: MEDIA_BUCKET_NAME,
            Prefix: objectPrefix,
            ContinuationToken: continuationToken,
        }));

        for (const item of result.Contents ?? []) {
            const key = item.Key;
            if (!key || key === objectPrefix) continue;

            const isDirMarker = key.endsWith("/");
            const isKeepFile = key.endsWith("/.keep") || key === ".keep";
            const relative = key.slice(objectPrefix.length);
            if (!relative || relative === "/") continue;

            const slashIndex = relative.indexOf("/");

            if (slashIndex === -1) {
                // Direct file in current directory
                if (isDirMarker || isKeepFile) continue;
                const updatedAt = item.LastModified?.toISOString() ?? null;
                const size = item.Size ?? 0;
                files.push({
                    name: relative,
                    path: key,
                    publicUrl: getMediaUrl(key),
                    size,
                    mimetype: inferMimeType(key),
                    createdAt: updatedAt,
                    updatedAt,
                });
                totalSize += size;
                totalFiles += 1;
            } else {
                // Inside an immediate subfolder
                const folderName = relative.slice(0, slashIndex);
                const folderPath = objectPrefix ? `${objectPrefix}${folderName}` : folderName;

                if (!folderMap.has(folderName)) {
                    folderMap.set(folderName, {
                        name: folderName,
                        path: folderPath,
                        size: 0,
                        fileCount: 0,
                    });
                }

                if (!isKeepFile && !isDirMarker) {
                    const current = folderMap.get(folderName)!;
                    const size = item.Size ?? 0;
                    current.size += size;
                    current.fileCount += 1;
                    totalSize += size;
                    totalFiles += 1;
                }
            }
        }

        continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (continuationToken);

    return {
        folders: Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
        files: files.sort((a, b) => a.name.localeCompare(b.name)),
        totalSize,
        totalFiles,
    };
}

export async function listMediaKeys(prefix: string): Promise<string[]> {
    const cleanPrefix = cleanStoragePath(prefix);
    const objectPrefix = cleanPrefix ? `${cleanPrefix}/` : "";
    const keys: string[] = [];
    let continuationToken: string | undefined;

    do {
        const result = await getR2Client().send(new ListObjectsV2Command({
            Bucket: MEDIA_BUCKET_NAME,
            Prefix: objectPrefix,
            ContinuationToken: continuationToken,
        }));
        for (const item of result.Contents ?? []) {
            if (item.Key) keys.push(item.Key);
        }
        continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (continuationToken);

    return keys;
}

export async function listAllMediaFolders(): Promise<string[]> {
    const folders = new Set<string>();
    let continuationToken: string | undefined;

    do {
        const result = await getR2Client().send(new ListObjectsV2Command({
            Bucket: MEDIA_BUCKET_NAME,
            ContinuationToken: continuationToken,
        }));
        for (const item of result.Contents ?? []) {
            const key = item.Key;
            if (!key) continue;
            const parts = key.split("/").filter(Boolean);
            const depth = key.endsWith("/") ? parts.length : parts.length - 1;
            for (let i = 1; i <= depth; i++) {
                folders.add(parts.slice(0, i).join("/"));
            }
        }
        continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (continuationToken);

    return Array.from(folders).sort((a, b) => a.localeCompare(b));
}

export async function listAllMediaPaths(): Promise<{ publicBaseUrl: string; paths: string[] }> {
    const publicBaseUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/$/, "") || "";
    const paths: string[] = [];
    let continuationToken: string | undefined;

    do {
        const result = await getR2Client().send(new ListObjectsV2Command({
            Bucket: MEDIA_BUCKET_NAME,
            ContinuationToken: continuationToken,
        }));
        for (const item of result.Contents ?? []) {
            const key = item.Key;
            if (!key || key.endsWith("/") || key === ".keep" || key.endsWith("/.keep")) continue;
            paths.push(key);
        }
        continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
    } while (continuationToken);

    return { publicBaseUrl, paths: paths.sort((a, b) => a.localeCompare(b)) };
}

async function headMediaObjectExists(path: string): Promise<boolean> {
    const key = cleanStoragePath(path);
    if (!key) return false;
    try {
        await getR2Client().send(new HeadObjectCommand({ Bucket: MEDIA_BUCKET_NAME, Key: key }));
        return true;
    } catch (error) {
        const status = (error as { $metadata?: { httpStatusCode?: number }; name?: string })?.$metadata?.httpStatusCode;
        const errName = (error as { name?: string })?.name;
        if (status === 404 || errName === "NotFound" || errName === "NoSuchKey") {
            return false;
        }
        throw error;
    }
}

export async function createMediaFolder(path: string): Promise<string> {
    const cleanPath = cleanStoragePath(path);
    if (!cleanPath) throw new HttpError(400, "Folder path is required");
    await getR2Client().send(new PutObjectCommand({
        Bucket: MEDIA_BUCKET_NAME,
        Key: `${cleanPath}/.keep`,
        Body: new Uint8Array(0),
        ContentLength: 0,
        ContentType: "text/plain",
    }));
    return cleanPath;
}

function resolveUploadFileName(originalName: string, customName?: string): string {
    const fallback = safeFileName(originalName);
    const trimmedCustom = customName?.trim();
    if (!trimmedCustom) return fallback;

    const cleanedCustom = safeFileName(trimmedCustom);
    if (!cleanedCustom) return fallback;

    // Preserve extension from the original uploaded filename if custom name omitted one
    if (!/\.[a-z0-9]{2,5}$/i.test(cleanedCustom)) {
        const origExtMatch = originalName.trim().match(/(\.[a-z0-9]{2,5})$/i);
        if (origExtMatch) return `${cleanedCustom}${origExtMatch[1].toLowerCase()}`;
    }
    return cleanedCustom;
}

export async function uploadMediaFile(file: File, prefix = "", customFileName?: string): Promise<MediaEntry> {
    if (!ALLOWED_MEDIA_TYPES.has(file.type)) {
        throw new HttpError(400, "Only AVIF, GIF, JPEG, PNG, and WebP images are supported");
    }
    if (file.size <= 0) {
        throw new HttpError(400, "Image file is empty");
    }
    if (file.size > MAX_MEDIA_FILE_BYTES) {
        throw new HttpError(400, "Image must be 10 MB or smaller");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageMimeFromMagicBytes(buffer);
    if (!detectedMime || !ALLOWED_MEDIA_TYPES.has(detectedMime)) {
        throw new HttpError(400, "Invalid or unsupported image file signature");
    }

    const cleanPrefix = cleanStoragePath(prefix);
    const name = resolveUploadFileName(file.name, customFileName);
    const path = cleanPrefix ? `${cleanPrefix}/${name}` : name;

    if (await headMediaObjectExists(path)) {
        throw new HttpError(409, `FILE_EXISTS:${name}`);
    }

    await getR2Client().send(new PutObjectCommand({
        Bucket: MEDIA_BUCKET_NAME,
        Key: path,
        Body: buffer,
        ContentType: detectedMime,
        CacheControl: "public, max-age=0, must-revalidate",
    }));

    const now = new Date().toISOString();
    return {
        name,
        path,
        publicUrl: getMediaUrl(path),
        size: file.size,
        mimetype: detectedMime,
        createdAt: now,
        updatedAt: now,
    };
}

export async function deleteMediaObjects(paths: string[]): Promise<void> {
    const keys = paths.map(cleanStoragePath).filter(Boolean);
    for (let index = 0; index < keys.length; index += 1000) {
        const result = await getR2Client().send(new DeleteObjectsCommand({
            Bucket: MEDIA_BUCKET_NAME,
            Delete: { Objects: keys.slice(index, index + 1000).map((Key) => ({ Key })) },
        }));
        if (result.Errors?.length) {
            throw new Error(result.Errors.map((error) => error.Message || error.Code).join(", "));
        }
    }
}

async function copyMediaObject(from: string, to: string): Promise<void> {
    const source = cleanStoragePath(from);
    const destination = cleanStoragePath(to);
    await getR2Client().send(new CopyObjectCommand({
        Bucket: MEDIA_BUCKET_NAME,
        CopySource: `${encodeURIComponent(MEDIA_BUCKET_NAME)}/${encodeStoragePath(source)}`,
        Key: destination,
        MetadataDirective: "REPLACE",
        ContentType: inferMimeType(destination),
        CacheControl: "public, max-age=0, must-revalidate",
    }));
}

export async function moveMediaObject(from: string, to: string): Promise<string> {
    const source = cleanStoragePath(from);
    const destination = cleanStoragePath(to);
    if (!source || !destination) throw new HttpError(400, "Source and destination are required");
    if (source === destination) return destination;
    if (await headMediaObjectExists(destination)) {
        throw new HttpError(409, `TARGET_EXISTS:${destination.split("/").pop() || destination}`);
    }
    await copyMediaObject(source, destination);
    await deleteMediaObjects([source]);
    return destination;
}

export async function moveMediaFolder(from: string, to: string): Promise<number> {
    const source = cleanStoragePath(from);
    const destination = cleanStoragePath(to);
    if (!source || !destination) throw new HttpError(400, "Source and destination are required");
    if (source === destination) return 0;
    if (destination.startsWith(`${source}/`)) {
        throw new HttpError(400, "Cannot move a folder into itself");
    }
    const existingDestKeys = await listMediaKeys(destination);
    if (existingDestKeys.length > 0) {
        throw new HttpError(409, `TARGET_EXISTS:${destination.split("/").pop() || destination}`);
    }
    const keys = await listMediaKeys(source);
    for (const key of keys) {
        await copyMediaObject(key, `${destination}/${key.slice(source.length).replace(/^\/+/, "")}`);
    }
    await deleteMediaObjects(keys);
    return keys.length;
}

export async function getMediaObject(path: string): Promise<GetObjectCommandOutput> {
    const key = cleanStoragePath(path);
    if (!key) throw new HttpError(400, "Media path is required");
    return getR2Client().send(new GetObjectCommand({ Bucket: MEDIA_BUCKET_NAME, Key: key }));
}
