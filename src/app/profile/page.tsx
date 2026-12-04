import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getProfileReadmeHtml } from "@/lib/profile";
import ProfileView from "@/components/features/profile/ProfileView";

export async function generateMetadata(): Promise<Metadata> {
    const [tNav, tProfile] = await Promise.all([
        getTranslations("nav"),
        getTranslations("profile"),
    ]);
    return {
        title: tNav("profile"),
        description: tProfile("metaDescription"),
    };
}

export default async function ProfilePage() {
    const readmeHtml = await getProfileReadmeHtml();
    return <ProfileView readmeHtml={readmeHtml} />;
}

