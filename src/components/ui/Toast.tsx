"use client";

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from "lucide-react";

type ToastType = "success" | "error" | "info" | "warning";

interface Toast {
    id: string;
    type: ToastType;
    message: string;
}

interface ToastContextValue {
    showToast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error("useToast must be used within a ToastProvider");
    }
    return context;
}

export function setFlashToast(type: ToastType, message: string) {
    if (typeof window !== "undefined") {
        try {
            sessionStorage.setItem("flash_toast", JSON.stringify({ type, message }));
        } catch {
            // ignore storage errors
        }
    }
}

interface ToastProviderProps {
    children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
    const [toasts, setToasts] = useState<Toast[]>([]);

    const showToast = useCallback((type: ToastType, message: string) => {
        const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        setToasts((prev) => [...prev, { id, type, message }]);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 4000);
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            const raw = sessionStorage.getItem("flash_toast");
            if (raw) {
                sessionStorage.removeItem("flash_toast");
                const parsed = JSON.parse(raw);
                if (parsed?.type && parsed?.message) {
                    showToast(parsed.type, parsed.message);
                }
            }
        } catch {
            // ignore JSON error
        }
    }, [showToast]);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <ToastContainer toasts={toasts} onRemove={removeToast} />
        </ToastContext.Provider>
    );
}

interface ToastContainerProps {
    toasts: Toast[];
    onRemove: (id: string) => void;
}

function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
    if (toasts.length === 0) return null;

    return (
        <div
            aria-live="polite"
            aria-atomic="true"
            className="fixed bottom-4 right-4 z-9999 flex flex-col gap-2 max-w-sm"
        >
            {toasts.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onRemove={() => onRemove(toast.id)} />
            ))}
        </div>
    );
}

interface ToastItemProps {
    toast: Toast;
    onRemove: () => void;
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
    const tCommon = useTranslations("common");
    const icons = {
        success: <CheckCircle size={18} />,
        error: <AlertCircle size={18} />,
        info: <Info size={18} />,
        warning: <AlertTriangle size={18} />,
    };

    const styles = {
        success: "bg-green-500/10 border-green-500/30 text-green-500",
        error: "bg-red-500/10 border-red-500/30 text-red-500",
        info: "bg-blue-500/10 border-blue-500/30 text-blue-500",
        warning: "bg-yellow-500/10 border-yellow-500/30 text-yellow-500",
    };

    return (
        <div
            role={toast.type === "error" || toast.type === "warning" ? "alert" : "status"}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg border backdrop-blur-sm shadow-lg animate-slide-in ${styles[toast.type]}`}
        >
            <span className="shrink-0" aria-hidden="true">{icons[toast.type]}</span>
            <p className="text-sm font-medium flex-1">{toast.message}</p>
            <button
                type="button"
                aria-label={tCommon("close")}
                onClick={onRemove}
                className="shrink-0 p-1 hover:bg-foreground/10 rounded transition-colors cursor-pointer"
            >
                <X size={14} />
            </button>
        </div>
    );
}
