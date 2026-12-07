"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

const FormFieldContext = createContext<string | undefined>(undefined);

interface FormFieldProps {
    label: string;
    required?: boolean;
    hint?: string;
    helperText?: string;
    error?: string;
    warning?: string;
    children: ReactNode;
    className?: string;
    labelRight?: ReactNode;
    charCount?: { current: number; max: number };
}

export function FormField({
    label,
    required,
    hint,
    helperText,
    error,
    warning,
    children,
    className = "",
    labelRight,
    charCount,
}: FormFieldProps) {
    const fieldId = useId();
    return (
        <FormFieldContext.Provider value={fieldId}>
            <div className={className}>
                <div className="flex items-center justify-between gap-2 mb-1 min-h-[1.125rem]">
                    <label htmlFor={fieldId} className="min-w-0 truncate text-xs font-medium text-foreground/75">
                        {label}
                        {required && <span className="text-accent ml-0.5">*</span>}
                        {hint && <span className="font-normal text-foreground/45 ml-1">({hint})</span>}
                    </label>
                    <div className="shrink-0 flex items-center gap-2">
                        {charCount && (
                            <span className={`text-[11px] tabular-nums ${charCount.current > charCount.max ? "text-red-500" : "text-foreground/45"}`}>
                                {charCount.current}/{charCount.max}
                            </span>
                        )}
                        {labelRight}
                    </div>
                </div>
                {children}
                {error && <p className="mt-1 text-xs text-red-500 leading-snug">{error}</p>}
                {warning && !error && <p className="mt-1 text-xs text-yellow-500 leading-snug">{warning}</p>}
                {helperText && !error && !warning && <p className="mt-1 text-[11px] text-foreground/45 leading-snug">{helperText}</p>}
            </div>
        </FormFieldContext.Provider>
    );
}

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    hasError?: boolean;
    hasWarning?: boolean;
    restrictToPositiveInteger?: boolean;
}

export function FormInput({ hasError, hasWarning, restrictToPositiveInteger, className = "", id, ...props }: FormInputProps) {
    const fieldId = useContext(FormFieldContext);
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (restrictToPositiveInteger && ["+", "-", "e", "E"].includes(e.key)) {
            e.preventDefault();
        }
        props.onKeyDown?.(e);
    };

    return (
        <input
            {...props}
            id={id ?? fieldId}
            onKeyDown={handleKeyDown}
            className={`h-9 w-full px-2.5 rounded-lg border bg-background text-foreground text-sm focus:outline-none focus:ring-1 transition-colors ${hasError
                    ? "border-red-500 focus:ring-red-500/50"
                    : hasWarning
                        ? "border-yellow-500 focus:ring-yellow-500/50"
                        : "border-(--border-color) focus:border-accent focus:ring-accent/40"
                } ${className}`}
        />
    );
}

interface FormTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
    hasError?: boolean;
    hasWarning?: boolean;
}

export function FormTextarea({ hasError, hasWarning, className = "", id, ...props }: FormTextareaProps) {
    const fieldId = useContext(FormFieldContext);
    return (
        <textarea
            {...props}
            id={id ?? fieldId}
            className={`w-full px-2.5 py-2 rounded-lg border bg-background text-foreground text-sm focus:outline-none focus:ring-1 transition-colors resize-none ${hasError
                    ? "border-red-500 focus:ring-red-500/50"
                    : hasWarning
                        ? "border-yellow-500 focus:ring-yellow-500/50"
                        : "border-(--border-color) focus:border-accent focus:ring-accent/40"
                } ${className}`}
        />
    );
}

// Styled dropdown matching SelectDropdown design
interface SelectOption {
    value: string | number;
    label: string;
}

interface FormSelectDropdownProps {
    options: SelectOption[];
    value?: string;
    placeholder?: string;
    className?: string;
    onChange?: (value: string) => void;
    hasError?: boolean;
    required?: boolean;
    name?: string;
    disabled?: boolean;
}

export function FormSelectDropdown({
    options,
    value = "",
    placeholder = "",
    className = "",
    onChange,
    hasError,
    name,
    disabled,
}: FormSelectDropdownProps) {
    const fieldId = useContext(FormFieldContext);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find((opt) => String(opt.value) === value);
    const displayText = selectedOption?.label || placeholder;

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false);
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, []);

    const handleSelect = (optValue: string | number) => {
        onChange?.(String(optValue));
        setIsOpen(false);
    };

    return (
        <div ref={dropdownRef} className={`relative ${className}`}>
            {/* Hidden input for form compatibility */}
            <input type="hidden" name={name} value={value} />

            <button
                id={fieldId}
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                className={`h-9 w-full px-2.5 pr-8 rounded-lg border bg-background text-sm text-left flex items-center justify-between transition-colors ${disabled
                        ? "opacity-50 cursor-not-allowed"
                        : "cursor-pointer"
                    } ${hasError
                        ? "border-red-500"
                        : "border-(--border-color) hover:border-foreground/25"
                    } ${value ? "text-foreground" : "text-foreground/60"}`}
            >
                <span className="truncate">{displayText}</span>
                <ChevronDown
                    size={15}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-foreground/60 transition-transform ${isOpen ? "rotate-180" : ""
                        }`}
                />
            </button>

            {isOpen && (
                <div className="absolute z-[120] space-y-0.5 w-full mt-1 p-1 rounded-lg border border-(--border-color) bg-background shadow-lg max-h-[210px] overflow-auto">
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelect(opt.value)}
                            className={`w-full flex items-center px-3 py-2 text-sm rounded-md cursor-pointer transition-colors text-left ${String(opt.value) === value
                                    ? "bg-accent/20 text-accent"
                                    : "text-foreground hover:bg-accent/20"
                                }`}
                        >
                            <span className="truncate">{opt.label}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

interface FormMessageProps {
    type: "error" | "success";
    message: string;
}

export function FormMessage({ type, message }: FormMessageProps) {
    if (!message) return null;

    const styles = type === "error"
        ? "text-red-500 bg-red-500/10 border-red-500/20"
        : "text-green-500 bg-green-500/10 border-green-500/20";

    return (
        <div className={`text-sm text-center py-2 px-3 rounded-md border ${styles}`}>
            {message}
        </div>
    );
}
