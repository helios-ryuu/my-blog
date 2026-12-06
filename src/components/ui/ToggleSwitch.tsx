"use client";

interface ToggleSwitchProps {
    checked: boolean;
    onChange: (next: boolean) => void;
    disabled?: boolean;
    label: string;
    size?: "sm" | "md";
}

/**
 * Accessible toggle switch primitive shared across Admin Workspace panels.
 */
export default function ToggleSwitch({
    checked,
    onChange,
    disabled,
    label,
    size = "md",
}: ToggleSwitchProps) {
    const isSm = size === "sm";
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                isSm ? "h-4 w-7" : "h-5 w-9"
            } ${
                checked
                    ? "border-accent bg-accent"
                    : "border-(--border-color) bg-foreground/15"
            }`}
        >
            <span
                className={`inline-block rounded-full bg-white shadow-xs transition-transform ${
                    isSm
                        ? `h-2.5 w-2.5 ${checked ? "translate-x-[13px]" : "translate-x-[2px]"}`
                        : `h-3.5 w-3.5 ${checked ? "translate-x-[18px]" : "translate-x-[2px]"}`
                }`}
            />
        </button>
    );
}
