"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { menuItems } from "@/config/navigation";
import { COPYRIGHT_YEAR, SITE_NAME, SOCIAL_LINKS } from "@/config/site";
import { useUser } from "@/contexts/UserContext";

export default function Footer({ transparent = false }: { transparent?: boolean }) {
    const t = useTranslations("footer");
    const tNav = useTranslations("nav");
    const { user } = useUser();
    const links = menuItems.filter((item) => !item.requiresAdmin || user?.role === "admin");

    return (
        <footer className={`shrink-0 border-t border-(--border-color) ${transparent ? "bg-transparent" : "bg-background"}`}>
            <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 md:grid-cols-[1.2fr_1fr_1fr]">
                <div>
                    <div className="flex items-center gap-3">
                        <Image src="/favicon.ico" alt="" width={34} height={34} className="h-8 w-8" />
                        <div>
                            <div className="font-semibold text-foreground">{SITE_NAME}</div>
                            <div className="text-xs text-foreground/65">{t("tagline")}</div>
                        </div>
                    </div>
                    <p className="mt-3 max-w-md text-xs leading-relaxed text-foreground/70">
                        {t("copyright", { year: COPYRIGHT_YEAR })}
                    </p>
                </div>

                <div>
                    <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-foreground">{t("navigation")}</h3>
                    <nav aria-label={t("navigation")} className="grid grid-cols-2 gap-1">
                        {links.map((item) => (
                            <Link key={item.href} href={item.href} className="text-sm text-foreground transition-colors hover:text-accent">
                                {tNav(item.labelKey)}
                            </Link>
                        ))}
                    </nav>
                </div>

                <div>
                    <h3 className="mb-2 text-sm font-semibold uppercase tracking-widest text-foreground">{t("contact")}</h3>
                    <div className="flex flex-col items-start gap-1.5">
                        <a
                            href={SOCIAL_LINKS.github}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm text-foreground/70 transition-colors hover:text-accent"
                        >
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
                                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                            </svg>
                            <span>{t("githubProfile")}</span>
                        </a>
                        <a
                            href={SOCIAL_LINKS.instagram}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-sm text-foreground/70 transition-colors hover:text-accent"
                        >
                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4 shrink-0" aria-hidden="true">
                                <path fillRule="evenodd" clipRule="evenodd" d="M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2Zm9.75 4a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5ZM12 7.25a4.75 4.75 0 1 0 0 9.5 4.75 4.75 0 0 0 0-9.5Zm0 2a2.75 2.75 0 1 1 0 5.5 2.75 2.75 0 0 1 0-5.5Z" />
                            </svg>
                            <span>{t("instagramProfile")}</span>
                        </a>
                    </div>
                </div>
            </div>
        </footer>
    );
}
