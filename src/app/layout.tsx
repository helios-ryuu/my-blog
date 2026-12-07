import type { CSSProperties } from "react";
import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Lexend } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import AppShell from "@/components/layout/AppShell";
import { SITE_NAME } from "@/config/site";
import { getCurrentUser } from "@/lib/auth/server";
import { getAccentColor, getBannerConfig, getOverlayEffectsPublicConfig } from "@/lib/site-settings";
import "./globals.css";

const lexend = Lexend({
    subsets: ["latin", "vietnamese"],
    variable: "--font-lexend",
    display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin", "vietnamese"],
    variable: "--font-jetbrains-mono",
    display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3456";
const ogImageUrl = "/assets/profile/avatar-full.jpg";

export const viewport: Viewport = { viewportFit: "cover" };

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("common");
    const description = t("siteDescription");
    return {
        title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
        description,
        metadataBase: new URL(siteUrl),
        openGraph: {
            title: SITE_NAME,
            description,
            url: siteUrl,
            siteName: SITE_NAME,
            images: [{ url: ogImageUrl, width: 1200, height: 630, alt: SITE_NAME }],
            type: "website",
        },
        twitter: {
            card: "summary_large_image",
            title: SITE_NAME,
            description,
            images: [ogImageUrl],
        },
    };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
    const [locale, messages, accentColor, bannerConfig, overlayEffectsConfig, initialUser] = await Promise.all([
        getLocale(),
        getMessages(),
        getAccentColor(),
        getBannerConfig(),
        getOverlayEffectsPublicConfig(),
        getCurrentUser(),
    ]);
    const accentStyle = {
        "--site-accent": accentColor,
    } as CSSProperties;

    return (
        <html lang={locale} suppressHydrationWarning style={accentStyle} className={`${lexend.variable} ${jetbrainsMono.variable}`}>
            <body className="antialiased">
                <NextIntlClientProvider locale={locale} messages={messages}>
                    <AppShell
                        initialAccentColor={accentColor}
                        initialBannerConfig={bannerConfig}
                        initialOverlayEffectsConfig={overlayEffectsConfig}
                        initialUser={initialUser}
                    >
                        {children}
                    </AppShell>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
