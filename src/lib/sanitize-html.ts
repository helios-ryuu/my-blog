const ALLOWED_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/**
 * Validates URLs for links and media attributes, rejecting protocol-relative URLs
 * (`//...`) and executable schemes such as `javascript:`, `data:`, and `vbscript:`.
 */
export function isSafeUrl(url: string, options: { allowRelative?: boolean } = {}): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    // Reject ASCII control characters & backslashes before scheme checks
    if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return false;
    if (trimmed.startsWith("//")) return false;

    if (options.allowRelative && (trimmed.startsWith("/") || trimmed.startsWith("#"))) {
        return true;
    }

    try {
        const parsed = new URL(trimmed);
        return ALLOWED_URL_PROTOCOLS.has(parsed.protocol);
    } catch {
        return false;
    }
}

const BANNER_ALLOWED_TAGS = new Set([
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "code",
    "span",
    "br",
    "a",
]);

const MARKDOWN_ALLOWED_TAGS = new Set([
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "a",
    "img",
    "picture",
    "source",
    "div",
    "span",
    "strong",
    "b",
    "em",
    "i",
    "del",
    "s",
    "sup",
    "sub",
    "details",
    "summary",
    "kbd",
    "dl",
    "dt",
    "dd",
]);

const VOID_TAGS = new Set(["br", "hr", "img", "source"]);

const DANGEROUS_BLOCK_PATTERN =
    /<\s*(script|style|iframe|object|embed|svg|math|form|input|textarea|button|select|base|meta|link)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>|<\s*(script|style|iframe|object|embed|svg|math|form|input|textarea|button|select|base|meta|link)\b[^>]*\/?>/gi;

function decodeBasicEntities(value: string): string {
    return value
        .replace(/&quot;/gi, "\"")
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&amp;/gi, "&");
}

function escapeHtmlAttr(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function parseAttributes(attrString: string): Array<{ name: string; value: string }> {
    const attrs: Array<{ name: string; value: string }> = [];
    const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match: RegExpExecArray | null;
    while ((match = attrRegex.exec(attrString)) !== null) {
        const name = match[1].toLowerCase();
        const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
        attrs.push({ name, value: decodeBasicEntities(rawValue) });
    }
    return attrs;
}

function sanitizeSrcset(srcset: string): string {
    const parts = srcset
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    const safeParts: string[] = [];
    for (const part of parts) {
        const [url, ...descriptors] = part.split(/\s+/);
        if (url && isSafeUrl(url, { allowRelative: true })) {
            safeParts.push([url, ...descriptors].join(" "));
        }
    }
    return safeParts.join(", ");
}

function sanitizeHtmlWithAllowlist(
    html: string,
    allowedTags: Set<string>,
    allowedAttrsByTag: Record<string, Set<string>>,
    globalAllowedAttrs: Set<string>,
): string {
    if (!html || typeof html !== "string") return "";

    // Strip HTML comments and dangerous tags along with their bodies
    const stripped = html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(DANGEROUS_BLOCK_PATTERN, "");

    return stripped.replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g, (full, slash: string, rawTag: string, rawAttrs: string) => {
        const tag = rawTag.toLowerCase();
        if (!allowedTags.has(tag)) {
            return "";
        }

        const isClosing = slash === "/";
        if (isClosing) {
            return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
        }

        const tagAllowed = allowedAttrsByTag[tag];
        const attrs = parseAttributes(rawAttrs);
        const safeAttrs: string[] = [];
        let hasBlankTarget = false;
        let hasHref = false;

        for (const { name, value } of attrs) {
            // Unconditionally strip event handlers & inline styles
            if (name.startsWith("on") || name === "style" || name === "srcdoc") continue;
            if (!globalAllowedAttrs.has(name) && !(tagAllowed && tagAllowed.has(name))) continue;

            if (name === "href" || name === "src") {
                if (!isSafeUrl(value, { allowRelative: true })) continue;
                if (name === "href") hasHref = true;
                safeAttrs.push(`${name}="${escapeHtmlAttr(value.trim())}"`);
                continue;
            }

            if (name === "srcset") {
                const safeSrcset = sanitizeSrcset(value);
                if (!safeSrcset) continue;
                safeAttrs.push(`srcset="${escapeHtmlAttr(safeSrcset)}"`);
                continue;
            }

            if (name === "target") {
                if (value.trim().toLowerCase() === "_blank") {
                    hasBlankTarget = true;
                    safeAttrs.push('target="_blank"');
                }
                continue;
            }

            if (name === "rel") {
                // Normalized later if target="_blank" is present
                if (!hasBlankTarget) {
                    safeAttrs.push(`rel="${escapeHtmlAttr(value.trim())}"`);
                }
                continue;
            }

            if (name === "open" || name === "disabled") {
                safeAttrs.push(name);
                continue;
            }

            safeAttrs.push(`${name}="${escapeHtmlAttr(value)}"`);
        }

        if (tag === "a" && !hasHref) {
            // Keep anchor safely inert if href was stripped
            return "<a>";
        }

        if (tag === "a" && hasBlankTarget) {
            const filtered = safeAttrs.filter((a) => !a.startsWith("rel="));
            filtered.push('rel="noopener noreferrer"');
            return `<a ${filtered.join(" ")}>`;
        }

        const selfClosing = rawAttrs.trim().endsWith("/") || VOID_TAGS.has(tag);
        const attrSuffix = safeAttrs.length > 0 ? ` ${safeAttrs.join(" ")}` : "";
        return selfClosing && VOID_TAGS.has(tag) ? `<${tag}${attrSuffix} />` : `<${tag}${attrSuffix}>`;
    });
}

/**
 * Sanitizes inline HTML for announcement banners, keeping only basic formatting & safe links.
 */
export function sanitizeBannerHtml(html: string): string {
    return sanitizeHtmlWithAllowlist(
        html,
        BANNER_ALLOWED_TAGS,
        {
            a: new Set(["href", "target", "rel", "title"]),
        },
        new Set(),
    );
}

/**
 * Sanitizes HTML rendered from GitHub Profile Markdown (marked output),
 * removing dangerous tags, inline scripts, event handlers, and unsafe URLs.
 */
export function sanitizeMarkdownHtml(html: string): string {
    return sanitizeHtmlWithAllowlist(
        html,
        MARKDOWN_ALLOWED_TAGS,
        {
            a: new Set(["href", "target", "rel", "title"]),
            img: new Set(["src", "alt", "title", "width", "height", "align", "loading"]),
            source: new Set(["src", "srcset", "media", "type"]),
            details: new Set(["open"]),
            th: new Set(["align", "colspan", "rowspan"]),
            td: new Set(["align", "colspan", "rowspan"]),
        },
        new Set(["align", "class", "id", "title", "data-importer"]),
    );
}
