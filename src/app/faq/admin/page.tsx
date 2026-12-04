import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import FAQPage from "@/components/features/faq/FAQPage";
import { getCurrentUser } from "@/lib/auth/server";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("faq");
    return {
        title: t("adminPageTitle"),
        description: t("adminPageSubtitle"),
    };
}

export default async function AdminFAQRoute() {
    const current = await getCurrentUser();
    if (current?.role !== "admin") redirect("/faq");
    return <FAQPage mode="admin" />;
}
