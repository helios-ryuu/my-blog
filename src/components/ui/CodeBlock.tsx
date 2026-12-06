"use client";

import { useState, useRef } from "react";
import { Clipboard, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { copyToClipboard } from "@/lib/clipboard";

interface CodeBlockProps {
    children: React.ReactNode;
    className?: string;
    "data-language"?: string;
    "data-has-diff"?: string;
    "data-diff-added"?: string;
    "data-diff-removed"?: string;
    "data-no-line-numbers"?: string;
}

export default function CodeBlock({ children, className, ...props }: CodeBlockProps) {
    const t = useTranslations("common");
    const [copied, setCopied] = useState(false);
    const preRef = useRef<HTMLPreElement>(null);

    const rawLang =
        props["data-language"]
        || className?.match(/language-(\w+)/)?.[1]
        || "code";
    const language = rawLang === "plaintext" ? "text" : rawLang;

    const hasDiff = props["data-has-diff"] === "true";
    const diffAdded = Number(props["data-diff-added"] || 0);
    const diffRemoved = Number(props["data-diff-removed"] || 0);
    const noLineNumbers = props["data-no-line-numbers"] === "true";

    const handleCopy = async () => {
        const pre = preRef.current;
        if (!pre) return;

        const lineElements = pre.querySelectorAll<HTMLElement>("[data-line]");
        let text = "";
        if (lineElements.length > 0) {
            const keptLines: string[] = [];
            lineElements.forEach((lineEl) => {
                if (lineEl.getAttribute("data-diff") === "remove") {
                    return;
                }
                let lineText = lineEl.textContent ?? "";
                if (
                    rawLang.toLowerCase() === "diff"
                    && ((lineText.startsWith("+") && !lineText.startsWith("+++")) || lineText.startsWith(" "))
                ) {
                    lineText = lineText.slice(1);
                }
                keptLines.push(lineText);
            });
            text = keptLines.join("\n");
        } else {
            text = pre.textContent || "";
        }

        if (await copyToClipboard(text)) {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="my-4 rounded-md border border-(--code-block-border) overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pl-4 pr-3 py-1 bg-(--code-block) border-b border-(--code-block-border)">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="mt-0.5 text-xs text-gray-400 font-mono">
                        {language}
                    </span>
                    {hasDiff && (
                        <div className="inline-flex items-center gap-1 font-mono text-[11px] leading-none">
                            {diffAdded > 0 && (
                                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-400">
                                    +{diffAdded}
                                </span>
                            )}
                            {diffRemoved > 0 && (
                                <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-400">
                                    -{diffRemoved}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1.5 rounded hover:bg-white/10 text-gray-400 hover:text-gray-200 cursor-pointer"
                    title={t("copy")}
                    aria-label={copied ? t("copied") : t("copy")}
                >
                    {copied ? (
                        <Check className="w-4 h-4 text-accent" />
                    ) : (
                        <Clipboard className="w-4 h-4" strokeWidth={2.5} />
                    )}
                </button>
            </div>
            {/* Code content */}
            <pre
                ref={preRef}
                data-language={rawLang}
                data-has-diff={hasDiff ? "true" : undefined}
                data-no-line-numbers={noLineNumbers ? "true" : undefined}
                className={`mdx-code-pre py-2.5 overflow-x-auto m-0 rounded-none border-0 ${className || ''}`}
            >
                {children}
            </pre>
        </div>
    );
}
