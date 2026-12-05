import type { CrewmateSpriteAnimationRow } from "@/config/overlay-effects";

export function appendRevision(url: string, rev?: number): string {
    if (!rev || rev <= 0) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}v=${rev}`;
}

export function resolveSpriteSourceRect(
    img: HTMLImageElement,
    anim: CrewmateSpriteAnimationRow,
    fw: number,
    fh: number,
    frameIndex: number,
): { sx: number; sy: number } {
    if (anim.cells && anim.cells.length > 0) {
        const [row, col] = anim.cells[frameIndex % anim.cells.length];
        return { sx: col * fw, sy: row * fh };
    }

    const step = frameIndex % Math.max(1, anim.frames);
    const totalCols = Math.max(1, Math.floor(img.naturalWidth / fw));
    const linearCol = anim.startCol + step;
    const row = anim.row + Math.floor(linearCol / totalCols);
    const col = linearCol % totalCols;
    return { sx: col * fw, sy: row * fh };
}
