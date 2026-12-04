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

const UNSAFE_STYLE_TOKEN_PATTERN =
    /url\s*\(|expression\s*\(|javascript:|vbscript:|data:|@import|behavior|-moz-binding|\/\*|\*\/|\\|!important/i;

const COLOR_VALUE_PATTERN =
    /^(transparent|none|inherit|currentcolor|#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\))$/i;

const LENGTH_TOKEN = "(?:0|(?:\\d+(?:\\.\\d+)?(?:px|%|rem|em)))";
const SINGLE_SIZE_PATTERN = new RegExp(`^(?:auto|none|inherit|initial|${LENGTH_TOKEN})$`, "i");
const QUAD_SPACING_PATTERN = new RegExp(`^(?:auto|inherit|initial|${LENGTH_TOKEN})(?:\\s+(?:auto|${LENGTH_TOKEN})){0,3}$`, "i");
const GAP_PATTERN = new RegExp(`^${LENGTH_TOKEN}(?:\\s+${LENGTH_TOKEN})?$`, "i");
const FLEX_SHORTHAND_PATTERN = new RegExp(
    `^(?:none|auto|initial|\\d+(?:\\.\\d+)?(?:\\s+\\d+(?:\\.\\d+)?(?:\\s+(?:auto|${LENGTH_TOKEN}))?)?)$`,
    "i",
);
const BORDER_VALUE_PATTERN = new RegExp(
    `^(?:none|0|${LENGTH_TOKEN}\\s+(?:solid|dashed|dotted)(?:\\s+(?:#[0-9a-f]{3,8}|transparent|currentcolor|rgba?\\([^)]+\\)))?)$`,
    "i",
);

const SAFE_LAYOUT_STYLE_VALIDATORS: Record<string, RegExp> = {
    display: /^(block|inline|inline-block|flex|inline-flex|grid|table|table-row|table-cell)$/i,
    flex: FLEX_SHORTHAND_PATTERN,
    "flex-wrap": /^(nowrap|wrap|wrap-reverse)$/i,
    "flex-direction": /^(row|row-reverse|column|column-reverse)$/i,
    "align-items": /^(stretch|center|flex-start|flex-end|baseline|start|end)$/i,
    "align-self": /^(auto|stretch|center|flex-start|flex-end|baseline|start|end)$/i,
    "justify-content": /^(flex-start|flex-end|center|space-between|space-around|space-evenly|start|end)$/i,
    "justify-items": /^(stretch|center|start|end)$/i,
    "vertical-align": /^(baseline|top|middle|bottom|text-top|text-bottom)$/i,
    "text-align": /^(left|center|right|justify|start|end)$/i,
    "border-collapse": /^(collapse|separate)$/i,
    background: COLOR_VALUE_PATTERN,
    "background-color": COLOR_VALUE_PATTERN,
    border: BORDER_VALUE_PATTERN,
    "border-top": BORDER_VALUE_PATTERN,
    "border-right": BORDER_VALUE_PATTERN,
    "border-bottom": BORDER_VALUE_PATTERN,
    "border-left": BORDER_VALUE_PATTERN,
    width: SINGLE_SIZE_PATTERN,
    "min-width": SINGLE_SIZE_PATTERN,
    "max-width": SINGLE_SIZE_PATTERN,
    height: SINGLE_SIZE_PATTERN,
    "min-height": SINGLE_SIZE_PATTERN,
    "max-height": SINGLE_SIZE_PATTERN,
    margin: QUAD_SPACING_PATTERN,
    "margin-top": SINGLE_SIZE_PATTERN,
    "margin-right": SINGLE_SIZE_PATTERN,
    "margin-bottom": SINGLE_SIZE_PATTERN,
    "margin-left": SINGLE_SIZE_PATTERN,
    padding: QUAD_SPACING_PATTERN,
    "padding-top": SINGLE_SIZE_PATTERN,
    "padding-right": SINGLE_SIZE_PATTERN,
    "padding-bottom": SINGLE_SIZE_PATTERN,
    "padding-left": SINGLE_SIZE_PATTERN,
    gap: GAP_PATTERN,
    "row-gap": SINGLE_SIZE_PATTERN,
    "column-gap": SINGLE_SIZE_PATTERN,
    "border-radius": QUAD_SPACING_PATTERN,
    "border-spacing": GAP_PATTERN,
    "line-height": /^(?:normal|\d+(?:\.\d+)?(?:px|%|rem|em)?)$/i,
};

/**
 * Filters an inline style string against an explicit layout-only CSS property
 * and value allowlist, rejecting `url()`, `expression()`, `position`, and any
 * active scripting tokens.
 */
function sanitizeSafeInlineStyle(rawStyle: string): string {
    const declarations = rawStyle.split(";");
    const safeDeclarations: string[] = [];

    for (const declaration of declarations) {
        const colonIdx = declaration.indexOf(":");
        if (colonIdx === -1) continue;

        const prop = declaration.slice(0, colonIdx).trim().toLowerCase();
        const val = declaration.slice(colonIdx + 1).trim();
        if (!prop || !val || val.length > 120) continue;
        if (UNSAFE_STYLE_TOKEN_PATTERN.test(val)) continue;

        const validator = SAFE_LAYOUT_STYLE_VALIDATORS[prop];
        if (!validator || !validator.test(val)) continue;

        safeDeclarations.push(`${prop}: ${val}`);
    }

    return safeDeclarations.join("; ");
}

function sanitizeHtmlWithAllowlist(
    html: string,
    allowedTags: Set<string>,
    allowedAttrsByTag: Record<string, Set<string>>,
    globalAllowedAttrs: Set<string>,
    options: { allowSafeLayoutStyles?: boolean } = {},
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
            // Unconditionally strip event handlers & srcdoc; allow strictly-filtered layout styles only when opted in
            if (name.startsWith("on") || name === "srcdoc") continue;
            if (name === "style") {
                if (!options.allowSafeLayoutStyles) continue;
                const safeStyle = sanitizeSafeInlineStyle(value);
                if (safeStyle) {
                    safeAttrs.push(`style="${escapeHtmlAttr(safeStyle)}"`);
                }
                continue;
            }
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
            table: new Set(["width", "align", "border", "cellpadding", "cellspacing"]),
            tr: new Set(["align", "valign"]),
            th: new Set(["align", "valign", "width", "colspan", "rowspan"]),
            td: new Set(["align", "valign", "width", "colspan", "rowspan"]),
        },
        new Set(["align", "class", "id", "title", "data-importer"]),
        { allowSafeLayoutStyles: true },
    );
}
