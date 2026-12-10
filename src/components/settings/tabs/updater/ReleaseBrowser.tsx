/*
 * SaifCord, an Arabic-first Discord client mod
 * Copyright (c) 2026 SaifCord contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Flex } from "@components/Flex";
import { Paragraph } from "@components/Paragraph";
import { Span } from "@components/Span";
import { t } from "@utils/esharqI18n";
import { React } from "@webpack/common";

const RELEASES_API = "https://api.github.com/repos/xxm-cmyk/SaifCord/releases?per_page=12";

interface ReleaseAsset {
    name: string;
    browser_download_url: string;
}

interface GitHubRelease {
    id: number;
    name: string | null;
    tag_name: string;
    published_at: string | null;
    draft: boolean;
    prerelease: boolean;
    assets: ReleaseAsset[];
}

function openExternal(url: string) {
    if (IS_WEB) {
        window.open(url, "_blank", "noopener,noreferrer");
        return;
    }

    VencordNative.native.openExternal(url);
}

export default function ReleaseBrowser() {
    const [releases, setReleases] = React.useState<GitHubRelease[] | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);

    const loadReleases = React.useCallback(async () => {
        setLoading(true);
        setError(false);

        try {
            const response = await fetch(RELEASES_API, {
                headers: { Accept: "application/vnd.github+json" },
                cache: "no-store"
            });

            if (!response.ok) throw new Error(`GitHub returned ${response.status}`);

            const data = await response.json() as GitHubRelease[];
            setReleases(data.filter(release => !release.draft));
        } catch (err) {
            console.error("[SaifCord] Failed to load releases", err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        void loadReleases();
    }, [loadReleases]);

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex style={{ alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <Paragraph color="text-subtle">
                    {t("كل إصدار يحتوي على ثلاثة ملفات رسمية فقط.", "Each release contains only the three official SaifCord files.")}
                </Paragraph>
                <Button variant="link" onClick={() => void loadReleases()} disabled={loading}>
                    {loading ? t("جارٍ الفحص…", "Checking…") : t("تحديث القائمة", "Refresh list")}
                </Button>
            </Flex>

            {loading && releases === null && (
                <Paragraph>{t("جارٍ تحميل الإصدارات من GitHub…", "Loading releases from GitHub…")}</Paragraph>
            )}

            {error && (
                <Card variant="warning">
                    <Paragraph>{t("تعذّر تحميل الإصدارات. تحقق من اتصالك وحاول مجدداً.", "Could not load releases. Check your connection and try again.")}</Paragraph>
                </Card>
            )}

            {releases?.map(release => {
                const chrome = release.assets.find(asset => asset.name === "SaifCord-Chrome.zip");
                const installer = release.assets.find(asset => asset.name === "SaifCord-Setup.exe");
                const sfPackage = release.assets.find(asset => asset.name === "SaifCord.sf");
                const title = release.name || release.tag_name;
                const date = release.published_at
                    ? new Date(release.published_at).toLocaleDateString("ar-SA", {
                        year: "numeric",
                        month: "short",
                        day: "numeric"
                    })
                    : t("تاريخ النشر غير متاح", "Publication date unavailable");

                return (
                    <Card key={release.id} style={{ gap: 10 }}>
                        <Flex style={{ alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                            <Span weight="semibold">{title}</Span>
                            <Span color="text-subtle" size="sm">
                                {release.prerelease ? t("نسخة تجريبية", "Pre-release") : t("إصدار رسمي", "Official release")}
                            </Span>
                        </Flex>
                        <Paragraph color="text-subtle">{release.tag_name} · {date}</Paragraph>
                        <Flex style={{ alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            {chrome && (
                                <Button variant="primary" onClick={() => openExternal(chrome.browser_download_url)}>
                                    {t("إضافة Chrome", "Chrome extension")}
                                </Button>
                            )}
                            {installer && (
                                <Button variant="secondary" onClick={() => openExternal(installer.browser_download_url)}>
                                    {t("مثبّت Windows (.exe)", "Windows installer (.exe)")}
                                </Button>
                            )}
                            {sfPackage && (
                                <Button variant="secondary" onClick={() => openExternal(sfPackage.browser_download_url)}>
                                    {t("حزمة SaifCord (.sf)", "SaifCord package (.sf)")}
                                </Button>
                            )}
                        </Flex>
                    </Card>
                );
            })}

            {!loading && !error && releases?.length === 0 && (
                <Paragraph>{t("لا توجد إصدارات منشورة حالياً.", "There are no published releases yet.")}</Paragraph>
            )}
        </Flex>
    );
}
