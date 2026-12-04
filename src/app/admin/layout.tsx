import type { ReactNode } from "react";
import { AdminCacheProvider } from "@/contexts/AdminCacheContext";

export default function AdminLayout({ children }: { children: ReactNode }) {
    return <AdminCacheProvider>{children}</AdminCacheProvider>;
}
