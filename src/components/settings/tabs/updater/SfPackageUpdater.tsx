/*
 * SaifCord signed update package controls.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Flex } from "@components/Flex";
import { Paragraph } from "@components/Paragraph";
import { t } from "@utils/esharqI18n";
import { useState } from "@webpack/common";

interface SfPackageInfo {
    version: string;
    commit: string;
    size: number;
    sha256: string;
}

function formatBytes(bytes: number) {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SfPackageUpdater() {
    const [packageInfo, setPackageInfo] = useState<SfPackageInfo | null>(null);
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState("");

    async function downloadLatestPackage() {
        setBusy(true);
        setStatus(t("جارٍ جلب آخر إصدار رسمي والتحقق من توقيعه…", "Fetching the latest official release and verifying its signature…"));
        try {
            const result = await VencordNative.updater.downloadLatestSfPackage();
            if (!result.ok) throw new Error(result.error?.message ?? "Could not download the latest signed package.");
            if (!result.value) {
                setPackageInfo(null);
                setStatus(t("SaifCord محدّث بالفعل. لا يوجد تحديث أحدث لهذا البناء.", "SaifCord is already up to date. No newer build is available."));
                return;
            }

            setPackageInfo(result.value);
            setStatus(t("تم تنزيل الحزمة الرسمية والتحقق من التوقيع والبصمة. جاهزة للتثبيت.", "The official package was downloaded and its signature and hash were verified. Ready to install."));
        } catch (error) {
            setPackageInfo(null);
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            setBusy(false);
        }
    }

    async function choosePackage() {
        setBusy(true);
        setStatus(t("جارٍ فتح الحزمة والتحقق من التوقيع الرقمي وبصمة SHA-256…", "Reading the package and verifying its digital signature and SHA-256…"));
        try {
            const result = await VencordNative.updater.pickSfPackage();
            if (!result.ok) throw new Error(result.error?.message ?? "Package verification failed.");
            if (!result.value) {
                setPackageInfo(null);
                setStatus(t("SaifCord محدّث بالفعل. الحزمة تطابق البناء المثبّت.", "SaifCord is already up to date. The package matches the installed build."));
                return;
            }

            setPackageInfo(result.value);
            setStatus(t("تم التحقق من التوقيع والبصمة. الحزمة جاهزة للتثبيت.", "The signature and file hash are valid. The package is ready to install."));
        } catch (error) {
            setPackageInfo(null);
            setStatus(error instanceof Error ? error.message : String(error));
        } finally {
            setBusy(false);
        }
    }

    async function installPackage() {
        if (!packageInfo || busy) return;
        setBusy(true);
        setStatus(t("جارٍ تجهيز التحديث. سيُغلق Discord ثم يُطبّق التحديث ويُعاد تشغيله…", "Preparing the update. Discord will close, apply the update, and restart…"));
        try {
            const result = await VencordNative.updater.applySfPackage();
            if (!result.ok) throw new Error(result.error?.message ?? "Could not start the update helper.");
            if (!result.value) throw new Error("The update helper did not start.");
        } catch (error) {
            setStatus(error instanceof Error ? error.message : String(error));
            setBusy(false);
        }
    }

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Paragraph>
                {t(
                    "افحص آخر إصدار رسمي أو اختر ملف .sf من SaifCord. يتحقق التطبيق من توقيع Ed25519 وبصمة SHA-256 قبل استبدال حمولة SaifCord المستقلة. لا يحدّث هذا Discord الأصلي أو قوقعة Equibop.",
                    "Check the latest official release or choose a SaifCord .sf file. The app verifies its Ed25519 signature and SHA-256 before replacing the standalone SaifCord payload. This does not update Discord itself or the Equibop shell."
                )}
            </Paragraph>
            <Button variant="primary" disabled={busy} onClick={downloadLatestPackage}>
                {busy && !packageInfo
                    ? t("جارٍ الفحص والتنزيل…", "Checking and downloading…")
                    : t("فحص وتنزيل آخر تحديث", "Check and download latest update")}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={choosePackage}>
                {t("اختيار ملف .sf يدويًا", "Choose a .sf file manually")}
            </Button>
            {packageInfo && (
                <>
                    <Paragraph>
                        {t("الإصدار: ", "Version: ")}<strong>{packageInfo.version}</strong>
                        {" · "}{formatBytes(packageInfo.size)}
                    </Paragraph>
                    <Paragraph color="text-subtle">
                        {t("معرّف البناء: ", "Build: ")}{packageInfo.commit.slice(0, 12)}
                    </Paragraph>
                    <Button variant="primary" disabled={busy} onClick={installPackage}>
                        {t("تثبيت التحديث وإعادة التشغيل", "Install update and restart")}
                    </Button>
                </>
            )}
            {status && <Paragraph color="text-subtle">{status}</Paragraph>}
        </Flex>
    );
}
