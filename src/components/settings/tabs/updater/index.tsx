/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { useSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Card as PlainCard } from "@components/Card";
import { Flex } from "@components/Flex";
import { FormSwitch } from "@components/FormSwitch";
import { HeadingSecondary } from "@components/Heading";
import { Link } from "@components/Link";
import { Paragraph } from "@components/Paragraph";
import { Card, StatRow, StatusRow } from "@components/settings/esharq/Card";
import { UNIT } from "@components/settings/esharq/tokens";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { t } from "@utils/esharqI18n";
import { Margins } from "@utils/margins";
import { useAwaiter } from "@utils/react";
import { getRepo, isNewer, UpdateLogger } from "@utils/updater";
import { React } from "@webpack/common";

import gitHash from "~git-hash";

import { HashLink, Newer, Updatable } from "./Components";
import ReleaseBrowser from "./ReleaseBrowser";
import SfPackageUpdater from "./SfPackageUpdater";

interface CommonProps {
    repo: string;
    repoPending: boolean;
}

function EquibopSection() {
    if (!IS_EQUIBOP) return null;

    const [isEquibopOutdated] = useAwaiter<boolean>(VesktopNative.app.isOutdated, { fallbackValue: false });

    return (
        <Flex className={Margins.bottom20} flexDirection="column" gap="1em">
            {/*
              * 🔴 كان هذا يُسمّي إكويبوب ويُحيل إلى equibop.org — والمستخدم داخل
              * «إشراق لسطح المكتب» لا يعرف إكويبوب ولا يُريده. الحقيقة أنّ
              * التطبيق شيئان: القوقعة (تُحدَّث من نافذتها) والمود (يُحدَّث من هنا).
              */}
            <PlainCard variant="brand">
                <HeadingSecondary>{t("SaifCord لسطح المكتب", "SaifCord Desktop")}</HeadingSecondary>
                <Paragraph>{t("التطبيق شيئان: القوقعة التي تُشغّل ديسكورد، والمود الذي يُعرّبه ويُضيف إليه. هذا المُحدِّث خاصّ بالمود.", "The app is two things: the shell that runs Discord, and the mod that arabises and extends it. This updater is for the mod.")}</Paragraph>
                <Paragraph className={Margins.top8}>
                    {t("القوقعة تُحدّث نفسها وتُخبرك بنافذةٍ منفصلة. ويمكنك متابعة إصدارات SaifCord من ", "The shell updates itself and tells you in a separate window. You can follow SaifCord releases on ")}
                    <Link href="https://github.com/xxm-cmyk/SaifCord/releases/latest">{t("صفحة الإصدارات", "the releases page")}</Link>.
                </Paragraph>
            </PlainCard>

            {isEquibopOutdated && (
                <PlainCard variant="warning">
                    <HeadingSecondary>{t("إصدار القوقعة قديم", "Shell outdated")}</HeadingSecondary>
                    <Flex flexDirection="column" gap="0.5em">
                        <Paragraph>{t("إصدار القوقعة لديك قديم.", "Your desktop shell is outdated.")}</Paragraph>
                        <Button variant="link" onClick={() => VesktopNative.app.openUpdater()}>{t("افتح مُحدِّث SaifCord لسطح المكتب", "Open the SaifCord Desktop updater")}</Button>
                    </Flex>
                </PlainCard>
            )}
        </Flex>
    );
}

function Updater() {
    const settings = useSettings(["autoUpdate", "autoUpdateNotification", "plugins.Settings.arabicMode"]);

    const [repo, err, repoPending] = useAwaiter(getRepo, { fallbackValue: t("جارٍ التحميل…", "Loading...") });

    React.useEffect(() => {
        if (err)
            UpdateLogger.error("Failed to retrieve repo", err);
    }, [err]);

    const commonProps: CommonProps = {
        repo,
        repoPending
    };

    const repoBroken = !repoPending && err !== undefined && err !== null;
    const repoName = repoPending || repoBroken ? repo : repo.split("/").slice(-2).join("/");

    return (
        <SettingsTab>
            <EquibopSection />

            <Card
                index={0}
                title={t("مُحدِّث SaifCord", "SaifCord Updater")}
                subtitle={t(
                    "يجلب SaifCord تحديثاته من المستودع الرسمي ويثبّتها عند طلبك.",
                    "SaifCord downloads and installs updates from its official repository when you ask."
                )}
                badge={isNewer
                    ? t("إصدار أحدث من المستودع", "Ahead of the repository")
                    : t("جاهز", "Ready")}
                badgeTone={isNewer ? "warn" : "ok"}
            />

            <Card
                index={1}
                title={t("حالة الإصدار", "Release status")}
                subtitle={t(
                    "الإصدار المُثبَّت ومن أين يأتي.",
                    "The installed release and where it comes from."
                )}
            >
                <StatRow items={[
                    { label: t("الإصدار الحالي", "Current version"), value: gitHash },
                    { label: t("المستودع", "Repository"), value: repoName },
                    {
                        label: t("التحديث التلقائي", "Auto update"),
                        value: settings.autoUpdate ? t("مُفعَّل", "On") : t("مُعطَّل", "Off")
                    }
                ]} />

                <div style={{ marginTop: UNIT * 2 }}>
                    <StatusRow
                        index={0}
                        title={t("مصدر التحديثات", "Update source")}
                        detail={repoBroken
                            ? t("تعذّر الجلب — راجع الكونسول", "Failed to retrieve — check the console")
                            : undefined}
                        state={repoPending
                            ? { text: t("جارٍ الفحص", "Checking"), tone: "idle" }
                            : repoBroken
                                ? { text: t("غير متاح", "Unavailable"), tone: "warn" }
                                : { text: t("متّصل", "Reachable"), tone: "ok" }}
                    />
                    <StatusRow
                        index={1}
                        title={t("الالتزام المُثبَّت", "Installed commit")}
                        state={{ text: gitHash, tone: "idle" }}
                    />
                </div>

                {!repoPending && !repoBroken && (
                    <Paragraph className={Margins.top16} color="text-subtle">
                        <Link href={repo}>{repoName}</Link>
                        {" "}(<HashLink hash={gitHash} repo={repo} disabled={repoPending} />)
                    </Paragraph>
                )}
            </Card>

            <Card
                index={2}
                title={t("أدوات التحكّم", "Update controls")}
                subtitle={IS_STANDALONE && IS_DISCORD_DESKTOP
                    ? t(
                        "افحص آخر حزمة موقّعة ونزّلها ثم طبّقها. سيُعاد تشغيل Discord أثناء تثبيت الحزمة.",
                        "Check for and download the latest signed package, then apply it. Discord restarts while the package is installed."
                    )
                    : t(
                        "افحص التحديثات وطبّقها. لا يُعاد تشغيل ديسكورد إلّا حين تطلب ذلك.",
                        "Check for updates and apply them. Discord restarts only when you ask it to."
                    )}
            >
                {IS_STANDALONE && IS_DISCORD_DESKTOP
                    ? (
                        <Paragraph>
                            {t(
                                "نسخة SaifCord المستقلة تستخدم حزم .sf الموقّعة فقط. استخدم قسم «تحديث بحزمة .sf» أدناه؛ تم تعطيل محدّث ملفات ASAR العام لهذه النسخة لحماية ملفات التثبيت.",
                                "Standalone SaifCord uses signed .sf packages only. Use the signed package section below. The generic ASAR updater is disabled for this client to protect the installation."
                            )}
                        </Paragraph>
                    )
                    : isNewer ? <Newer {...commonProps} /> : <Updatable />}
            </Card>

            <Card
                index={3}
                title={t("إصدارات GitHub", "GitHub releases")}
                subtitle={t(
                    "تصفّح الإصدارات المنشورة واختر النسخة التي تريد تنزيلها.",
                    "Browse published releases and choose the version you want to download."
                )}
            >
                <ReleaseBrowser />
            </Card>

            {IS_STANDALONE && IS_DISCORD_DESKTOP && (
                <Card
                    index={4}
                    title={t("تحديث بحزمة .sf", "Install a .sf package")}
                    subtitle={t(
                        "ثبّت حزمة SaifCord موقّعة بعد التحقق من مصدرها وسلامة محتواها.",
                        "Install a signed SaifCord package after verifying its origin and integrity."
                    )}
                >
                    <SfPackageUpdater />
                </Card>
            )}

            <Card
                index={5}
                title={t("تفضيلات التحديث", "Update preferences")}
                subtitle={t(
                    "تحكّم في كيفية تحديث SaifCord.",
                    "Control how SaifCord updates itself."
                )}
            >
                {IS_STANDALONE && IS_DISCORD_DESKTOP
                    ? (
                        <Paragraph color="text-subtle">
                            {t(
                                "التحديث التلقائي عبر حزم .sf غير متاح بعد. استخدم التحقق اليدوي من الحزمة الموقّعة لتحديث النسخة بأمان.",
                                "Automatic delivery of signed .sf updates is not wired up yet. Use the manual signed-package flow to update safely."
                            )}
                        </Paragraph>
                    )
                    : (
                        <>
                            <FormSwitch
                                title={t("تحديث تلقائي", "Auto update")}
                                description={t(
                                    "ينزّل SaifCord التحديثات ويثبّتها في الخلفية بلا سؤال. وتظهر التغييرات بعد إعادة تشغيل Discord.",
                                    "SaifCord downloads and installs updates in the background without asking. Changes appear after Discord restarts."
                                )}
                                value={settings.autoUpdate}
                                onChange={(v: boolean) => settings.autoUpdate = v}
                                hideBorder
                            />
                            <FormSwitch
                                value={settings.autoUpdateNotification}
                                onChange={(v: boolean) => settings.autoUpdateNotification = v}
                                title={t("إشعار عند اكتمال التحديث", "Notify when an update finishes")}
                                description={t(
                                    "يصلك إشعار حين ينتهي تنزيل تحديث SaifCord في الخلفية.",
                                    "You get a notification when a background update finishes downloading."
                                )}
                                disabled={!settings.autoUpdate}
                                hideBorder
                            />
                        </>
                    )}
            </Card>
        </SettingsTab>
    );
}

export default IS_UPDATER_DISABLED
    ? null
    : wrapTab(Updater, "Updater");
