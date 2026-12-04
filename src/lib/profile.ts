import fs from "fs";
import path from "path";
import { marked } from "marked";
import { sanitizeMarkdownHtml } from "@/lib/sanitize-html";

const GITHUB_README_URL = "https://raw.githubusercontent.com/helios-ryuu/helios-ryuu/main/README.md";

async function getProfileReadme(): Promise<string> {
    try {
        const res = await fetch(GITHUB_README_URL, {
            headers: { Accept: "text/plain" },
            next: { revalidate: 120, tags: ["profile-readme"] },
            signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
            const text = await res.text();
            if (text && text.trim().length > 0) {
                return text;
            }
        }
    } catch {
        // network error or timeout - fall through to fallback
    }

    try {
        const fallbackPath = path.join(process.cwd(), "src/data/profile-fallback.md");
        return fs.readFileSync(fallbackPath, "utf-8");
    } catch {
        return "# Helios\n\nDevOps Engineer";
    }
}

export async function getProfileReadmeHtml(): Promise<string> {
    const markdown = await getProfileReadme();
    const rawHtml = await marked.parse(markdown, { gfm: true, breaks: true });
    return sanitizeMarkdownHtml(rawHtml);
}

