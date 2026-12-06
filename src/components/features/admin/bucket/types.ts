export interface BucketEntry {
    name: string;
    path: string;
    publicUrl: string;
    size: number;
    mimetype: string;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface BucketFolder {
    name: string;
    path: string;
    size?: number;
    fileCount?: number;
}

export interface BucketManagerProps {
    mode?: "manage" | "picker";
    initialPrefix?: string;
    onPick?: (file: BucketEntry) => void;
}

export type ContextMenuTarget =
    | { type: "file"; file: BucketEntry }
    | { type: "folder"; folder: BucketFolder };

export interface DuplicateUploadItem {
    file: File;
    name: string;
    originalName: string;
    previewUrl: string;
    error: string | null;
}

export interface MoveTargetState {
    type: "file" | "folder";
    from: string;
    name: string;
    currentParent: string;
}

export interface RenameState {
    from: string;
    to: string;
    type: "file" | "folder";
}

const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"];

export function isBucketImage(name: string): boolean {
    return IMAGE_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext));
}

export function getBucketPreviewSrc(file: BucketEntry): string {
    if (!file.updatedAt) return file.publicUrl;
    const sep = file.publicUrl.includes("?") ? "&" : "?";
    return `${file.publicUrl}${sep}v=${encodeURIComponent(file.updatedAt)}`;
}

export function formatBucketSize(bytes: number): string {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
