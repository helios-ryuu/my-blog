import { isValidElement, type ReactNode } from "react";
import { slugify } from "@/lib/slug";

export interface TocItem {
    id: string;
    text: string;
    level: number;
}

/**
 * Recursively extracts plain text from JSX/MDX ReactNode children so formatted
 * headings (e.g. inline `<code>` or links) produce valid readable slugs.
 */
export function extractTextFromReactNode(node: ReactNode): string {
    if (node == null || typeof node === "boolean") return "";
    if (typeof node === "string" || typeof node === "number") return String(node);
    if (Array.isArray(node)) return node.map(extractTextFromReactNode).join("");
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return extractTextFromReactNode(node.props.children);
    }
    return "";
}

function stripInlineMarkdown(raw: string): string {
    return raw
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/`([^`]*)`/g, "$1")
        .replace(/(\*\*|__)(.*?)\1/g, "$2")
        .replace(/(\*|_)(.*?)\1/g, "$2")
        .replace(/~~(.*?)~~/g, "$1")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+#+\s*$/, "")
        .trim();
}

export function createSlugDeduplicator() {
    const counts = new Map<string, number>();
    return (rawText: string): string => {
        const base = slugify(rawText) || "section";
        const count = counts.get(base) ?? 0;
        counts.set(base, count + 1);
        return count === 0 ? base : `${base}-${count + 1}`;
    };
}

/**
 * Extracts h2/h3 TOC headings from raw Markdown/MDX while ignoring fenced code blocks
 * (` ``` ` or `~~~`) and deduplicating repeated heading IDs cleanly.
 */
export function extractTocHeadings(markdown: string): TocItem[] {
    if (!markdown) return [];
    const lines = markdown.split(/\r?\n/);
    const items: TocItem[] = [];
    const nextSlug = createSlugDeduplicator();
    let inFence = false;
    let fenceChar = "";
    let fenceLength = 0;

    for (const line of lines) {
        const fenceMatch = line.match(/^\s*(```+|~~~+)/);
        if (fenceMatch) {
            const marker = fenceMatch[1];
            if (!inFence) {
                inFence = true;
                fenceChar = marker[0];
                fenceLength = marker.length;
            } else if (marker[0] === fenceChar && marker.length >= fenceLength) {
                inFence = false;
                fenceChar = "";
                fenceLength = 0;
            }
            continue;
        }
        if (inFence) continue;

        const headingMatch = line.match(/^(#{2,3})\s+(.+)$/);
        if (!headingMatch) continue;

        const level = headingMatch[1].length;
        const text = stripInlineMarkdown(headingMatch[2]);
        if (!text) continue;

        const id = nextSlug(text);
        items.push({ id, text, level });
    }

    return items;
}
