"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
    | "primary"
    | "secondary"
    | "publish"
    | "unpublish"
    | "danger"
    | "cancel"
    | "save"
    | "attention"
    | "utility"
    | "info";

type ButtonSize = "xs" | "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: ReactNode;
    iconPosition?: "left" | "right";
    isLoading?: boolean;
    loadingText?: string;
    fullWidth?: boolean;
    children: ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
    primary: "bg-accent text-white hover:bg-accent-hover",
    secondary: "border border-accent/70 bg-accent/20 text-foreground hover:border-accent hover:bg-accent/30",
    publish: "bg-green-600 text-white hover:bg-green-700",
    unpublish: "bg-amber-600 text-white hover:bg-amber-700",
    danger: "bg-red-600 text-white hover:bg-red-700",
    cancel: "border border-(--border-color) text-foreground/75 bg-foreground/5 hover:bg-foreground/10",
    save: "border border-accent text-accent bg-accent/15 hover:bg-accent/25",
    attention: "border border-amber-600/60 text-amber-700 dark:border-yellow-500/60 dark:text-yellow-400 bg-amber-500/15 hover:bg-amber-500/25",
    utility: "border border-blue-600/60 text-blue-700 dark:border-blue-500/60 dark:text-blue-400 bg-blue-500/15 hover:bg-blue-500/25",
    info: "bg-blue-600 text-white hover:bg-blue-700",
};

const sizeStyles: Record<ButtonSize, string> = {
    xs: "px-3 py-1 text-xs gap-1.5",
    sm: "px-3 py-1.5 text-sm gap-1.5",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-5 py-2.5 text-base gap-2",
};

const iconSizes: Record<ButtonSize, number> = {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = "primary",
            size = "md",
            type = "button",
            icon,
            iconPosition = "left",
            isLoading = false,
            loadingText,
            fullWidth = false,
            children,
            className = "",
            disabled,
            ...props
        },
        ref,
    ) => {
        const iconSize = iconSizes[size];
        const isDisabled = disabled || isLoading;

        return (
            <button
                ref={ref}
                type={type}
                disabled={isDisabled || undefined}
                className={`
                    inline-flex items-center justify-center font-medium rounded-md
                    transition-colors cursor-pointer
                    disabled:opacity-50 disabled:cursor-not-allowed
                    ${variantStyles[variant]}
                    ${sizeStyles[size]}
                    ${fullWidth ? "w-full" : ""}
                    ${className}
                `}
                {...props}
            >
                {isLoading ? (
                    <>
                        <Loader2 size={iconSize} className="animate-spin" />
                        {loadingText || children}
                    </>
                ) : (
                    <>
                        {icon && iconPosition === "left" && (
                            <span className="shrink-0">{icon}</span>
                        )}
                        {children}
                        {icon && iconPosition === "right" && (
                            <span className="shrink-0">{icon}</span>
                        )}
                    </>
                )}
            </button>
        );
    },
);

Button.displayName = "Button";
