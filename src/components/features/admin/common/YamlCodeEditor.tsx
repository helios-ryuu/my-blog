"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
    AlertCircle,
    AlertTriangle,
    CheckCircle2,
    Download,
    FolderOpen,
    Image as ImageIcon,
    X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import MediaPickerModal from "@/components/features/admin/modals/MediaPickerModal";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { copyToClipboard } from "@/lib/clipboard";
import type { YamlValidationError, YamlValidationWarning } from "@/lib/yaml-validation";

interface BucketIndex {
    publicBaseUrl: string;
    paths: string[];
}

interface MatchedBucketAsset {
    url: string;
    key: string;
    folder: string;
    filename: string;
}

function renderYamlScalarToken(token: string, keyPrefix: string): ReactNode {
    const trimmed = token.trim();
    if (!trimmed) return token;

    if (/^(true|false|null|~)$/i.test(trimmed)) {
        return <span key={keyPrefix} className="text-purple-600 dark:text-purple-400">{token}</span>;
    }
    if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
        return <span key={keyPrefix} className="text-amber-600 dark:text-amber-400">{token}</span>;
    }
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
        return (
            <span key={keyPrefix}>
                {token.split(/(\[|\]|\{|\}|,|-?\d+(?:\.\d+)?|true|false|null|"[^"]*"|'[^']*')/g).map((part, idx) => {
                    if (!part) return null;
                    if (/^(\[|\]|\{|\}|,)$/.test(part)) {
                        return <span key={idx} className="text-foreground/55">{part}</span>;
                    }
                    if (/^(true|false|null)$/i.test(part)) {
                        return <span key={idx} className="text-purple-600 dark:text-purple-400">{part}</span>;
                    }
                    if (/^-?\d+(?:\.\d+)?$/.test(part)) {
                        return <span key={idx} className="text-amber-600 dark:text-amber-400">{part}</span>;
                    }
                    if (/^["']/.test(part)) {
                        return <span key={idx} className="text-emerald-700 dark:text-emerald-300">{part}</span>;
                    }
                    return <span key={idx} className="text-sky-600 dark:text-sky-400">{part}</span>;
                })}
            </span>
        );
    }
    return <span key={keyPrefix} className="text-emerald-700 dark:text-emerald-300">{token}</span>;
}

function highlightYamlLine(line: string, lineIndex: number): ReactNode {
    if (!line) return "\n";

    let commentStart = -1;
    let inSingle = false;
    let inDouble = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === "'" && !inDouble) inSingle = !inSingle;
        else if (ch === '"' && !inSingle && line[i - 1] !== "\\") inDouble = !inDouble;
        else if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(line[i - 1]))) {
            commentStart = i;
            break;
        }
    }

    const codePart = commentStart >= 0 ? line.slice(0, commentStart) : line;
    const commentPart = commentStart >= 0 ? line.slice(commentStart) : "";

    const kvMatch = codePart.match(/^(\s*)(-\s+)?([A-Za-z0-9_.-]+)(\s*:)(.*)$/);
    let renderedCode: ReactNode = codePart;

    if (kvMatch) {
        const [, indent, dash, key, colon, rest] = kvMatch;
        renderedCode = (
            <>
                {indent}
                {dash && <span className="text-accent">{dash}</span>}
                <span className="text-sky-600 dark:text-sky-400">{key}</span>
                <span className="text-foreground/55">{colon}</span>
                {renderYamlScalarToken(rest, `line-${lineIndex}-val`)}
            </>
        );
    } else {
        const listMatch = codePart.match(/^(\s*)(-\s+)(.*)$/);
        if (listMatch) {
            const [, indent, dash, rest] = listMatch;
            renderedCode = (
                <>
                    {indent}
                    <span className="text-accent">{dash}</span>
                    {renderYamlScalarToken(rest, `line-${lineIndex}-item`)}
                </>
            );
        }
    }

    return (
        <span key={lineIndex}>
            {renderedCode}
            {commentPart && <span className="text-foreground/40">{commentPart}</span>}
            {"\n"}
        </span>
    );
}

function extractUrlsFromYaml(yaml: string): string[] {
    const matches = new Set<string>();
    const urlRegex = /(?:https?:\/\/[^\s"'#]+|\/api\/media\/[^\s"'#]+|\/assets\/[^\s"'#]+)/gi;
    let m: RegExpExecArray | null;
    while ((m = urlRegex.exec(yaml)) !== null) {
        const candidate = m[0].replace(/[,}\]]+$/, "").trim();
        if (candidate) matches.add(candidate);
    }
    return Array.from(matches);
}

function matchUrlToBucketKey(url: string, bucket: BucketIndex): string | null {
    const cleanUrl = url.split(/[?#]/)[0].trim();
    const pathSet = new Set(bucket.paths);

    if (bucket.publicBaseUrl && cleanUrl.startsWith(`${bucket.publicBaseUrl}/`)) {
        const rawKey = cleanUrl.slice(bucket.publicBaseUrl.length + 1);
        const decoded = rawKey.split("/").map((p) => {
            try { return decodeURIComponent(p); } catch { return p; }
        }).join("/");
        if (pathSet.has(decoded)) return decoded;
        if (pathSet.has(rawKey)) return rawKey;
    }

    if (cleanUrl.startsWith("/api/media/")) {
        const rawKey = cleanUrl.slice("/api/media/".length);
        const decoded = rawKey.split("/").map((p) => {
            try { return decodeURIComponent(p); } catch { return p; }
        }).join("/");
        if (pathSet.has(decoded)) return decoded;
        if (pathSet.has(rawKey)) return rawKey;
    }

    return null;
}

export interface YamlCodeModalProps {
    mode: "add" | "edit";
    title: string;
    subtitle: string;
    value: string;
    initialValue: string;
    onChange: (next: string) => void;
    placeholder?: string;
    validation:
        | { ok: true; warnings: YamlValidationWarning[] }
        | { ok: false; errors: YamlValidationError[]; warnings: YamlValidationWarning[] };
    serverError?: string | null;
    isSaving?: boolean;
    saveDisabled?: boolean;
    primaryLabel: string;
    primaryIcon?: ReactNode;
    downloadFileName: string;
    fallbackErrorMessage: string;
    enableBucketPicker?: boolean;
    onPickBucketAsset?: (url: string, replaceUrl?: string) => void;
    extraModalOpen?: boolean;
    onSave: () => void | Promise<void>;
    onClose: () => void;
    children?: ReactNode;
}

/**
 * Shared syntax-highlighted YAML configuration modal with validation panels,
 * optional R2 inline asset switcher, download button, and unsaved-changes guard.
 */
export default function YamlCodeModal({
    mode,
    title,
    subtitle,
    value,
    initialValue,
    onChange,
    placeholder,
    validation,
    serverError,
    isSaving = false,
    saveDisabled = false,
    primaryLabel,
    primaryIcon,
    downloadFileName,
    fallbackErrorMessage,
    enableBucketPicker = false,
    onPickBucketAsset,
    extraModalOpen = false,
    onSave,
    onClose,
    children,
}: YamlCodeModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { showToast } = useToast();

    const [pickerState, setPickerState] = useState<{ initialPrefix?: string; replaceUrl?: string } | null>(null);
    const [showDiscardWarning, setShowDiscardWarning] = useState(false);
    const [bucketIndex, setBucketIndex] = useState<BucketIndex | null>(null);
    const [brokenAssetUrls, setBrokenAssetUrls] = useState<string[]>([]);

    const preRef = useRef<HTMLPreElement | null>(null);
    const errorBoxRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!enableBucketPicker) return;
        let cancelled = false;
        async function loadBucketPaths() {
            try {
                const res = await fetch("/api/admin/bucket?action=list-all", { cache: "no-store" });
                const json = await res.json();
                if (!cancelled && json.success && json.data) {
                    setBucketIndex({
                        publicBaseUrl: typeof json.data.publicBaseUrl === "string" ? json.data.publicBaseUrl : "",
                        paths: Array.isArray(json.data.paths) ? json.data.paths : [],
                    });
                }
            } catch {
                // Non-critical: inline bucket chip enhancement stays optional
            }
        }
        void loadBucketPaths();
        return () => {
            cancelled = true;
        };
    }, [enableBucketPicker]);

    const yamlUrls = useMemo(
        () => (enableBucketPicker ? extractUrlsFromYaml(value) : []),
        [enableBucketPicker, value],
    );

    const matchedBucketAssets = useMemo<MatchedBucketAsset[]>(() => {
        if (!enableBucketPicker || !bucketIndex || yamlUrls.length === 0) return [];
        const matched: MatchedBucketAsset[] = [];
        for (const url of yamlUrls) {
            const key = matchUrlToBucketKey(url, bucketIndex);
            if (!key) continue;
            const slash = key.lastIndexOf("/");
            matched.push({
                url,
                key,
                folder: slash >= 0 ? key.slice(0, slash) : "",
                filename: slash >= 0 ? key.slice(slash + 1) : key,
            });
        }
        return matched;
    }, [bucketIndex, enableBucketPicker, yamlUrls]);

    useEffect(() => {
        if (!enableBucketPicker || yamlUrls.length === 0 || typeof Image === "undefined") {
            setBrokenAssetUrls([]);
            return;
        }
        let cancelled = false;
        const timer = window.setTimeout(() => {
            const matchedSet = new Set(matchedBucketAssets.map((m) => m.url));
            const probeTargets = yamlUrls.filter((u) => !matchedSet.has(u));
            if (probeTargets.length === 0) {
                if (!cancelled) setBrokenAssetUrls([]);
                return;
            }
            const results = new Set<string>();
            let pending = probeTargets.length;
            for (const targetUrl of probeTargets) {
                const img = new Image();
                img.onload = () => {
                    pending -= 1;
                    if (!cancelled && pending === 0) setBrokenAssetUrls(Array.from(results));
                };
                img.onerror = () => {
                    results.add(targetUrl);
                    pending -= 1;
                    if (!cancelled && pending === 0) setBrokenAssetUrls(Array.from(results));
                };
                img.src = targetUrl;
            }
        }, 450);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [enableBucketPicker, matchedBucketAssets, yamlUrls]);

    const isDirty = value !== initialValue;
    const shouldWarnOnClose = mode === "add" ? value.trim().length > 0 && isDirty : isDirty || !validation.ok;

    function requestClose() {
        if (isSaving || extraModalOpen) return;
        if (shouldWarnOnClose) {
            setShowDiscardWarning(true);
            return;
        }
        onClose();
    }

    useEscapeKey(() => {
        if (showDiscardWarning) {
            setShowDiscardWarning(false);
            return;
        }
        requestClose();
    }, !isSaving && !pickerState && !extraModalOpen);

    function syncScroll(target: HTMLTextAreaElement) {
        if (!preRef.current) return;
        preRef.current.scrollTop = target.scrollTop;
        preRef.current.scrollLeft = target.scrollLeft;
    }

    function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (event.key !== "Tab") return;
        event.preventDefault();
        const target = event.currentTarget;
        const start = target.selectionStart;
        const end = target.selectionEnd;
        onChange(`${value.slice(0, start)}  ${value.slice(end)}`);
        requestAnimationFrame(() => {
            target.selectionStart = target.selectionEnd = start + 2;
        });
    }

    function handleDownloadYaml() {
        const blob = new Blob([value], { type: "text/yaml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${downloadFileName || "config"}.yaml`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    async function handlePickedMedia(url: string) {
        await copyToClipboard(url);
        onPickBucketAsset?.(url, pickerState?.replaceUrl);
        showToast("success", t("overlayEffectsAssetApplied"));
    }

    function handlePrimarySubmit() {
        if (!validation.ok) {
            const first = validation.errors[0];
            const loc = first?.line ? ` (L${first.line}${first.col ? `:C${first.col}` : ""})` : "";
            const reason = first ? `${first.path}: ${first.message}${loc}` : fallbackErrorMessage;
            showToast("error", reason);
            errorBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
            return;
        }
        void onSave();
    }

    const highlightedNodes = useMemo(
        () => value.split("\n").map((line, idx) => highlightYamlLine(line, idx)),
        [value],
    );

    const allWarnings = useMemo(() => {
        const list = [...validation.warnings];
        for (const brokenUrl of brokenAssetUrls) {
            list.push({
                path: "asset.url",
                message: `Asset URL could not be loaded as an image: ${brokenUrl}`,
            });
        }
        return list;
    }, [brokenAssetUrls, validation.warnings]);

    if (typeof document === "undefined") return null;

    return (
        <>
            {createPortal(
                <div
                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5"
                    onClick={requestClose}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={title}
                        className="bg-background border border-(--border-color) rounded-xl w-full max-w-4xl h-[86vh] max-h-[820px] flex flex-col overflow-hidden shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-3.5 border-b border-(--border-color)">
                            <div className="min-w-0">
                                <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
                                    {title}
                                </h3>
                                <p className="text-xs text-foreground/55 mt-0.5 truncate">
                                    {subtitle}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label={tCommon("close")}
                                disabled={isSaving}
                                onClick={requestClose}
                                className="p-1.5 rounded hover:bg-foreground/10 cursor-pointer text-foreground/60 hover:text-foreground transition-colors disabled:opacity-50"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-(--border-color)/70 bg-foreground/[0.02]">
                            <div className="flex flex-wrap items-center gap-2">
                                {enableBucketPicker && (
                                    <Button
                                        variant="utility"
                                        size="xs"
                                        icon={<ImageIcon size={13} />}
                                        onClick={() => setPickerState({})}
                                    >
                                        {t("overlayEffectsPickAsset")}
                                    </Button>
                                )}
                                <Button
                                    variant="cancel"
                                    size="xs"
                                    icon={<Download size={13} />}
                                    aria-label={t("overlayEffectsDownloadYaml")}
                                    title={t("overlayEffectsDownloadYaml")}
                                    onClick={handleDownloadYaml}
                                >
                                    {t("overlayEffectsDownloadYaml")}
                                </Button>
                            </div>

                            <div className="flex items-center gap-3 text-xs">
                                {allWarnings.length > 0 && (
                                    <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                                        <AlertTriangle size={13} />
                                        {t("overlayEffectsWarningCount", { count: allWarnings.length })}
                                    </span>
                                )}
                                {validation.ok ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                        <CheckCircle2 size={14} />
                                        {t("overlayEffectsYamlValid")}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 text-red-500 font-medium">
                                        <AlertCircle size={14} />
                                        {t("overlayEffectsYamlInvalidCount", { count: validation.errors.length })}
                                    </span>
                                )}
                            </div>
                        </div>

                        {matchedBucketAssets.length > 0 && (
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 px-5 py-2 border-b border-(--border-color)/60 bg-foreground/[0.015]">
                                <span className="text-[11px] font-medium text-foreground/55 mr-1">
                                    {t("overlayEffectsDetectedAssets")}:
                                </span>
                                {matchedBucketAssets.map((asset) => (
                                    <button
                                        key={asset.url}
                                        type="button"
                                        onClick={() => setPickerState({ initialPrefix: asset.folder, replaceUrl: asset.url })}
                                        title={`${asset.key} — ${t("overlayEffectsChangeAssetTooltip")}`}
                                        className="inline-flex items-center gap-1.5 rounded-md border border-blue-500/35 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 cursor-pointer transition-colors"
                                    >
                                        <FolderOpen size={11} className="shrink-0" />
                                        <span className="truncate max-w-[220px]">
                                            {asset.folder ? `${asset.folder}/${asset.filename}` : asset.filename}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
                            <div className="relative flex-1 min-h-0 w-full rounded-lg border border-(--border-color) bg-background-hover/50 overflow-hidden focus-within:border-accent">
                                <pre
                                    ref={preRef}
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 m-0 overflow-hidden p-3.5 font-mono text-xs leading-relaxed whitespace-pre"
                                >
                                    {highlightedNodes}
                                </pre>
                                <textarea
                                    value={value}
                                    onChange={(e) => onChange(e.target.value)}
                                    onScroll={(e) => syncScroll(e.currentTarget)}
                                    onKeyDown={handleTextareaKeyDown}
                                    spellCheck={false}
                                    wrap="off"
                                    placeholder={placeholder ?? "apiVersion: v1\nkind: ...\nmetadata:\n  name: ...\nspec:\n  ..."}
                                    aria-label={title}
                                    className="relative z-10 h-full w-full resize-none bg-transparent p-3.5 font-mono text-xs leading-relaxed text-transparent caret-foreground placeholder:text-foreground/30 outline-none overflow-auto whitespace-pre"
                                />
                            </div>

                            {(!validation.ok || serverError) && (
                                <div
                                    ref={errorBoxRef}
                                    className="max-h-28 shrink-0 overflow-y-auto rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 space-y-1"
                                >
                                    {serverError && (
                                        <div className="text-xs text-red-500 font-mono font-semibold">
                                            {serverError}
                                        </div>
                                    )}
                                    {!validation.ok && validation.errors.slice(0, 8).map((err, idx) => (
                                        <div key={`${err.path}-${idx}`} className="text-xs text-red-500 font-mono">
                                            {err.line ? `[L${err.line}${err.col ? `:C${err.col}` : ""}] ` : ""}
                                            <span className="font-semibold">{err.path}</span>: {err.message}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {allWarnings.length > 0 && (
                                <div className="max-h-24 shrink-0 overflow-y-auto rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 space-y-1">
                                    {allWarnings.slice(0, 6).map((warn, idx) => (
                                        <div key={`${warn.path}-${idx}`} className="text-xs text-amber-600 dark:text-amber-400 font-mono flex items-start gap-1.5">
                                            <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                                            <span>
                                                <span className="font-semibold">{warn.path}</span>: {warn.message}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-2 px-5 py-3 border-t border-(--border-color)">
                            <Button variant="cancel" size="sm" onClick={requestClose} disabled={isSaving}>
                                {tCommon("cancel")}
                            </Button>
                            <Button
                                variant="save"
                                size="sm"
                                icon={primaryIcon}
                                isLoading={isSaving}
                                disabled={isSaving || saveDisabled}
                                onClick={handlePrimarySubmit}
                            >
                                {primaryLabel}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}

            {showDiscardWarning && createPortal(
                <div
                    className="fixed inset-0 z-[125] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
                    onClick={() => setShowDiscardWarning(false)}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={mode === "add" ? t("overlayEffectsUnsavedAddTitle") : t("overlayEffectsUnsavedEditTitle")}
                        className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3 p-5">
                            <div className="rounded-lg bg-amber-500/15 p-2 text-amber-500 shrink-0">
                                <AlertTriangle size={18} />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-foreground">
                                    {mode === "add" ? t("overlayEffectsUnsavedAddTitle") : t("overlayEffectsUnsavedEditTitle")}
                                </h4>
                                <p className="text-xs text-foreground/65 mt-1 leading-relaxed">
                                    {mode === "add" ? t("overlayEffectsUnsavedAddBody") : t("overlayEffectsUnsavedEditBody")}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)/70">
                            <Button variant="cancel" size="xs" onClick={() => setShowDiscardWarning(false)}>
                                {t("overlayEffectsKeepEditing")}
                            </Button>
                            <Button
                                variant="danger"
                                size="xs"
                                onClick={() => {
                                    setShowDiscardWarning(false);
                                    onClose();
                                }}
                            >
                                {t("overlayEffectsDiscardClose")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}

            {enableBucketPicker && pickerState && (
                <MediaPickerModal
                    zIndexClass="z-[130]"
                    initialPrefix={pickerState.initialPrefix}
                    onClose={() => setPickerState(null)}
                    onPick={(file) => {
                        void handlePickedMedia(file.publicUrl);
                    }}
                />
            )}

            {children}
        </>
    );
}
