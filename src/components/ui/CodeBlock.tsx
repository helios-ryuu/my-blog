"use client";

import { useState, useRef } from "react";
import { Clipboard, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { copyToClipboard } from "@/lib/clipboard";

interface CodeBlockProps {
    children: React.ReactNode;
    className?: string;
    "data-language"?: string;
}

export default function CodeBlock({ children, className, ...props }: CodeBlockProps) {
    const t = useTranslations("common");
    const [copied, setCopied] = useState(false);
    const preRef = useRef<HTMLPreElement>(null);

    // Extract language from data attribute or className
    const language = props["data-language"] ||
        className?.match(/language-(\w+)/)?.[1] ||
        'code';

    const handleCopy = async () => {
        const text = preRef.current?.textContent || "";
        if (await copyToClipboard(text)) {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="my-4 rounded-md border border-(--code-block-border) overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pl-4 pr-3 py-1 bg-(--code-block) border-b border-(--code-block-border)">
                <span className="mt-0.5 text-xs text-gray-400 font-mono">
                    {language}
                </span>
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
                className={`mdx-code-pre py-2.5 px-4 overflow-x-auto m-0 rounded-none border-0 ${className || ''}`}
            >
                {children}
            </pre>
        </div>
    );
}
