import type { ShikiTransformer } from "shiki";

type CodeDiffKind = "add" | "remove";

const INLINE_DIFF_MARKER_RE =
    /\s*(?:\/\/|#|--)\s*\[!code\s*(\+\+|--)\]\s*$|(?:\s*\/\*\s*\[!code\s*(\+\+|--)\]\s*\*\/|\s*<!--\s*\[!code\s*(\+\+|--)\]\s*-->)\s*$/;

interface ExtractedCodeDiff {
    cleanedCode: string;
    lineDiffs: Map<number, CodeDiffKind>;
    added: number;
    removed: number;
}

function extractCodeDiffMetadata(code: string, lang: string): ExtractedCodeDiff {
    const normalizedLang = lang.trim().toLowerCase();
    const lines = code.split("\n");
    const lineDiffs = new Map<number, CodeDiffKind>();
    let added = 0;
    let removed = 0;

    const cleanedLines = lines.map((rawLine, index) => {
        const lineNumber = index + 1;
        const markerMatch = rawLine.match(INLINE_DIFF_MARKER_RE);
        if (markerMatch) {
            const symbol = markerMatch[1] ?? markerMatch[2] ?? markerMatch[3];
            const kind: CodeDiffKind = symbol === "++" ? "add" : "remove";
            lineDiffs.set(lineNumber, kind);
            if (kind === "add") added += 1;
            else removed += 1;
            return rawLine.slice(0, markerMatch.index).replace(/\s+$/, "");
        }

        if (normalizedLang === "diff") {
            if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
                lineDiffs.set(lineNumber, "add");
                added += 1;
            } else if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
                lineDiffs.set(lineNumber, "remove");
                removed += 1;
            }
        }

        return rawLine;
    });

    return {
        cleanedCode: cleanedLines.join("\n"),
        lineDiffs,
        added,
        removed,
    };
}

function hasNoLineNumbersFlag(meta?: string | null): boolean {
    if (!meta) return false;
    return /\bnoLineNumbers\b/i.test(meta);
}

interface TransformerMetaState {
    lineDiffs: Map<number, CodeDiffKind>;
    added: number;
    removed: number;
    noLineNumbers: boolean;
}

/**
 * Shiki transformer compatible with `rehype-pretty-code` that:
 * - Strips inline diff markers (`// [!code ++]`, `# [!code --]`, etc.) before tokenization
 * - Marks added/removed lines (`data-diff="add" | "remove"`) for both inline markers and `diff` fences
 * - Exposes diff counts and optional `noLineNumbers` metadata on `<pre>`
 */
function createCodeDiffTransformer(): ShikiTransformer {
    let activeState: TransformerMetaState = {
        lineDiffs: new Map(),
        added: 0,
        removed: 0,
        noLineNumbers: false,
    };

    return {
        name: "helios-code-diff-and-lines",
        preprocess(code, options) {
            const rawMeta = typeof options.meta?.__raw === "string" ? options.meta.__raw : "";
            const extracted = extractCodeDiffMetadata(code, options.lang ?? "");
            activeState = {
                lineDiffs: extracted.lineDiffs,
                added: extracted.added,
                removed: extracted.removed,
                noLineNumbers: hasNoLineNumbersFlag(rawMeta),
            };
            return extracted.cleanedCode;
        },
        pre(node) {
            if (activeState.noLineNumbers) {
                node.properties["data-no-line-numbers"] = "true";
            }
            if (activeState.added > 0 || activeState.removed > 0) {
                node.properties["data-has-diff"] = "true";
                node.properties["data-diff-added"] = String(activeState.added);
                node.properties["data-diff-removed"] = String(activeState.removed);
            }
        },
        line(node, lineNumber) {
            const kind = activeState.lineDiffs.get(lineNumber);
            if (kind) {
                node.properties["data-diff"] = kind;
            }
        },
    };
}

export const rehypePrettyCodeOptions = {
    theme: "github-dark",
    keepBackground: true,
    defaultLang: {
        block: "plaintext",
    },
    transformers: [createCodeDiffTransformer()],
};

interface HastNode {
    type: string;
    tagName?: string;
    value?: string;
    data?: { meta?: string };
    properties?: Record<string, unknown>;
    children?: HastNode[];
}

function collectPlainText(node: HastNode): string {
    if (node.type === "text") return node.value ?? "";
    if (!node.children) return "";
    return node.children.map(collectPlainText).join("");
}

function visitPreElements(node: HastNode, visitor: (el: HastNode) => void): void {
    if (node.type === "element" && node.tagName === "pre") {
        visitor(node);
        return;
    }
    if (node.children) {
        for (const child of node.children) {
            visitPreElements(child, visitor);
        }
    }
}

/**
 * Lightweight rehype plugin for client-side Admin Live Preview (`next-mdx-remote/serialize`)
 * so Code Diff highlights and line numbers match published SSR output.
 */
export function rehypeClientCodeDiff() {
    return (tree: HastNode) => {
        visitPreElements(tree, (preNode) => {
            const codeNode = preNode.children?.find(
                (child) => child.type === "element" && child.tagName === "code",
            );
            if (!codeNode) return;

            const classNames = Array.isArray(codeNode.properties?.className)
                ? (codeNode.properties.className as string[])
                : [];
            const langClass = classNames.find((c) => typeof c === "string" && c.startsWith("language-"));
            const lang = langClass ? langClass.slice("language-".length) : "plaintext";
            const meta =
                (typeof codeNode.data?.meta === "string" ? codeNode.data.meta : undefined)
                ?? (typeof codeNode.properties?.metastring === "string" ? codeNode.properties.metastring : "");

            const rawText = collectPlainText(codeNode).replace(/\n$/, "");
            const extracted = extractCodeDiffMetadata(rawText, lang);

            preNode.properties ??= {};
            preNode.properties["data-language"] = lang;
            codeNode.properties ??= {};
            codeNode.properties["data-language"] = lang;
            if (hasNoLineNumbersFlag(meta)) {
                preNode.properties["data-no-line-numbers"] = "true";
            }
            if (extracted.added > 0 || extracted.removed > 0) {
                preNode.properties["data-has-diff"] = "true";
                preNode.properties["data-diff-added"] = String(extracted.added);
                preNode.properties["data-diff-removed"] = String(extracted.removed);
            }

            const lines = extracted.cleanedCode.split("\n");
            codeNode.children = lines.map((lineText, idx) => {
                const diffKind = extracted.lineDiffs.get(idx + 1);
                const properties: Record<string, unknown> = { "data-line": "" };
                if (diffKind) {
                    properties["data-diff"] = diffKind;
                }
                return {
                    type: "element",
                    tagName: "span",
                    properties,
                    children: [{ type: "text", value: lineText.length > 0 ? lineText : " " }],
                };
            });
        });
    };
}
