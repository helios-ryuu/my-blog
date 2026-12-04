import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import FAQPage from "@/components/features/faq/FAQPage";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("faq");
    return {
        title: t("pageTitle"),
        description: t("pageSubtitle"),
    };
}

export default function FAQRoute() {
    return <FAQPage />;
}
