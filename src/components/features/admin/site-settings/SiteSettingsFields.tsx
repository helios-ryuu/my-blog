"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef } from "react";

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface AutoWrapFieldProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    spellCheck?: boolean;
    stripNewlines?: "space" | "none" | false;
    className: string;
}

/** Auto-growing single-value textarea so long strings wrap instead of clipping horizontally. */
export function AutoWrapField({
    id,
    value,
    onChange,
    placeholder,
    spellCheck,
    stripNewlines = "space",
    className,
}: AutoWrapFieldProps) {
    const ref = useRef<HTMLTextAreaElement>(null);

    const syncHeight = useCallback(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = "0px";
        const borderHeight = el.offsetHeight - el.clientHeight;
        el.style.height = `${el.scrollHeight + borderHeight}px`;
    }, []);

    useIsomorphicLayoutEffect(() => {
        syncHeight();
    }, [value, syncHeight]);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === "undefined") return;
        let lastWidth = el.clientWidth;
        const observer = new ResizeObserver(() => {
            if (el.clientWidth !== lastWidth) {
                lastWidth = el.clientWidth;
                syncHeight();
            }
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [syncHeight]);

    function sanitize(raw: string): string {
        if (!stripNewlines) return raw;
        return raw.replace(/[\r\n]+/g, stripNewlines === "space" ? " " : "");
    }

    return (
        <textarea
            ref={ref}
            id={id}
            rows={1}
            value={value}
            spellCheck={spellCheck}
            placeholder={placeholder}
            onKeyDown={(e) => {
                if (stripNewlines && e.key === "Enter") {
                    e.preventDefault();
                }
            }}
            onChange={(e) => onChange(sanitize(e.target.value))}
            className={`block w-full resize-none overflow-hidden ${className}`}
        />
    );
}

export function ColorField({
    value,
    onChange,
    label,
}: {
    value: string;
    onChange: (v: string) => void;
    label: string;
}) {
    const inputId = useId();
    const pickerValue = HEX_COLOR_RE.test(value) ? value : "#000000";
    const valid = HEX_COLOR_RE.test(value);

    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="text-[11px] font-medium truncate text-foreground/70" title={label}>
                {label}
            </label>
            <div
                className={`flex items-center gap-1.5 rounded-md border bg-background p-1 transition-colors ${
                    valid
                        ? "border-(--border-color) focus-within:border-accent"
                        : "border-red-500/80 focus-within:border-red-500"
                }`}
            >
                <label className="relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-(--border-color)/80">
                    <span className="absolute inset-0" style={{ backgroundColor: pickerValue }} />
                    <input
                        type="color"
                        value={pickerValue}
                        onChange={(e) => onChange(e.target.value.toUpperCase())}
                        className="absolute inset-0 cursor-pointer opacity-0"
                        aria-label={label}
                    />
                </label>
                <input
                    id={inputId}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    maxLength={7}
                    spellCheck={false}
                    className="h-6 w-full min-w-0 bg-transparent font-mono text-[11px] uppercase outline-none"
                />
            </div>
        </div>
    );
}
