/*
 * SaifCord signed update package verifier and installer.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { spawn } from "child_process";
import { createHash, createPublicKey, randomUUID, verify } from "crypto";
import { app, dialog, ipcMain } from "electron";
import { mkdir, readFile, writeFile } from "fs/promises";
import { join } from "path";

import { fetchJson } from "@main/utils/http";
import { IpcEvents } from "@shared/IpcEvents";
import { VENCORD_USER_AGENT } from "@shared/vencordUserAgent";

import gitHash from "~git-hash";

import { serializeErrors } from "./common";

const MAGIC = Buffer.from("SAIFSF1\0", "ascii");
const SIGNATURE_BYTES = 64;
const MAX_MANIFEST_BYTES = 16 * 1024;
const MAX_PACKAGE_BYTES = 512 * 1024 * 1024;
const PUBLIC_KEY = createPublicKey({
    key: Buffer.from("MCowBQYDK2VwAyEA+Q9Sz3T8LCX1ZRDOxEIKqScHMs5f64YE/c4epTu2VY8=", "base64"),
    format: "der",
    type: "spki"
});

interface SfManifest {
    format: "SaifCord SF Package";
    formatVersion: 1;
    product: "SaifCord";
    component: "desktop-payload";
    fileName: "saifcord.asar";
    version: string;
    commit: string;
    size: number;
    sha256: string;
    createdAt: string;
}

interface PendingPackage {
    path: string;
    sha256: string;
    manifest: SfManifest;
}

let pendingPackage: PendingPackage | null = null;

function sameCommit(a: string, b: string): boolean {
    const x = a.trim().toLowerCase();
    const y = b.trim().toLowerCase();
    if (!/^[0-9a-f]{7,40}$/.test(x) || !/^[0-9a-f]{7,40}$/.test(y)) return false;
    const length = Math.min(x.length, y.length);
    return x.slice(0, length) === y.slice(0, length);
}

function getPackageDirectory() {
    // Keep this derivation identical to installer/install.mjs. The installer
    // stores one payload per Discord resources directory, not in the SaifCord
    // root, so updates must target the active client only.
    const payloadKey = createHash("sha256")
        .update(process.resourcesPath.toLowerCase())
        .digest("hex")
        .slice(0, 16);

    return join(app.getPath("appData"), "SaifCord", "clients", payloadKey);
}

function validateManifest(value: unknown, payload: Buffer): SfManifest {
    if (!value || typeof value !== "object") throw new Error("ملف الحزمة لا يحتوي على بيانات تعريف صالحة.");
    const manifest = value as Partial<SfManifest>;

    if (
        manifest.format !== "SaifCord SF Package" ||
        manifest.formatVersion !== 1 ||
        manifest.product !== "SaifCord" ||
        manifest.component !== "desktop-payload" ||
        manifest.fileName !== "saifcord.asar"
    ) {
        throw new Error("هذه الحزمة ليست تحديث SaifCord رسميًا أو أن نوعها غير مدعوم.");
    }

    if (typeof manifest.version !== "string" || !/^\d+(?:\.\d+){2,3}(?:[-+][0-9A-Za-z.-]+)?$/.test(manifest.version)) {
        throw new Error("رقم إصدار الحزمة غير صالح.");
    }
    if (typeof manifest.commit !== "string" || !/^[0-9a-f]{40}$/i.test(manifest.commit)) {
        throw new Error("معرّف بناء الحزمة غير صالح.");
    }
    if (manifest.size !== payload.length) throw new Error("حجم محتوى الحزمة لا يطابق بياناتها.");
    if (typeof manifest.sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(manifest.sha256)) {
        throw new Error("بصمة SHA-256 في الحزمة غير صالحة.");
    }

    const actualHash = createHash("sha256").update(payload).digest("hex");
    if (actualHash !== manifest.sha256.toLowerCase()) {
        throw new Error("فشل التحقق من SHA-256. قد تكون الحزمة تالفة أو معدّلة.");
    }

    return manifest as SfManifest;
}

async function verifyAndStagePackage(file: Buffer) {
    if (file.length < 12 + SIGNATURE_BYTES || file.length > MAX_PACKAGE_BYTES) {
        throw new Error("حجم ملف .sf خارج النطاق المسموح.");
    }
    if (!file.subarray(0, MAGIC.length).equals(MAGIC)) {
        throw new Error("ترويسة ملف .sf غير معروفة.");
    }

    const manifestLength = file.readUInt32BE(8);
    if (manifestLength < 2 || manifestLength > MAX_MANIFEST_BYTES) {
        throw new Error("حجم بيانات تعريف الحزمة غير صالح.");
    }

    const payloadStart = 12 + manifestLength;
    const payloadEnd = file.length - SIGNATURE_BYTES;
    if (payloadStart >= payloadEnd) throw new Error("الحزمة لا تحتوي على ملف SaifCord.");

    const signedBytes = file.subarray(0, payloadEnd);
    const signature = file.subarray(payloadEnd);
    if (!verify(null, signedBytes, PUBLIC_KEY, signature)) {
        throw new Error("التوقيع الرقمي غير صحيح. رُفضت الحزمة لأنها ليست موقّعة بمفتاح SaifCord الموثوق.");
    }

    let rawManifest: unknown;
    try {
        rawManifest = JSON.parse(file.subarray(12, payloadStart).toString("utf8"));
    } catch {
        throw new Error("بيانات تعريف الحزمة ليست JSON صالحًا.");
    }

    const payload = file.subarray(payloadStart, payloadEnd);
    const manifest = validateManifest(rawManifest, payload);

    if (sameCommit(manifest.commit, gitHash)) {
        pendingPackage = null;
        return null;
    }

    const packageDirectory = getPackageDirectory();
    const updateDirectory = join(packageDirectory, "updates");
    await mkdir(updateDirectory, { recursive: true });

    const stagedPath = join(updateDirectory, `saifcord-${randomUUID()}.pending`);
    await writeFile(stagedPath, payload, { flag: "wx", mode: 0o600 });

    pendingPackage = {
        path: stagedPath,
        sha256: manifest.sha256.toLowerCase(),
        manifest
    };

    return {
        version: manifest.version,
        commit: manifest.commit,
        size: manifest.size,
        sha256: manifest.sha256
    };
}

async function pickAndVerifyPackage() {
    pendingPackage = null;
    if (!IS_STANDALONE || !IS_DISCORD_DESKTOP) {
        throw new Error("تحديثات .sf متاحة فقط لنسخة SaifCord المستقلة على Discord Desktop.");
    }

    const selection = await dialog.showOpenDialog({
        title: "اختر حزمة تحديث SaifCord",
        properties: ["openFile"],
        filters: [{ name: "SaifCord Update Package", extensions: ["sf"] }]
    });

    if (selection.canceled || !selection.filePaths[0]) {
        pendingPackage = null;
        return null;
    }

    const selectedPath = selection.filePaths[0];
    if (!selectedPath.toLowerCase().endsWith(".sf")) {
        throw new Error("اختر ملفًا بامتداد .sf فقط.");
    }

    return verifyAndStagePackage(await readFile(selectedPath));
}

async function downloadLatestPackage() {
    pendingPackage = null;
    if (!IS_STANDALONE || !IS_DISCORD_DESKTOP) {
        throw new Error("تنزيل تحديثات .sf متاح فقط لنسخة SaifCord المستقلة على Discord Desktop.");
    }
    if (process.platform !== "win32") {
        throw new Error("التحديث المباشر مدعوم حاليًا على Windows فقط.");
    }

    const release = await fetchJson<{
        assets?: Array<{ name: string; browser_download_url: string; size: number; }>;
    }>("https://api.github.com/repos/xxm-cmyk/SaifCord/releases/latest", {
        headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": VENCORD_USER_AGENT
        }
    });

    const asset = release.assets?.find(item => item.name === "SaifCord.sf");
    if (!asset) throw new Error("آخر إصدار رسمي لا يحتوي على حزمة SaifCord.sf.");

    const assetUrl = new URL(asset.browser_download_url);
    if (
        assetUrl.origin !== "https://github.com" ||
        assetUrl.username ||
        assetUrl.password ||
        !assetUrl.pathname.startsWith("/xxm-cmyk/SaifCord/releases/download/")
    ) {
        throw new Error("رابط حزمة التحديث ليس من صفحة إصدارات SaifCord الرسمية.");
    }
    if (!Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_PACKAGE_BYTES) {
        throw new Error("حجم حزمة التحديث المنشورة غير صالح.");
    }

    const file = await downloadReleaseAsset(asset.browser_download_url, asset.size);
    return verifyAndStagePackage(file);
}

async function downloadReleaseAsset(url: string, expectedSize: number): Promise<Buffer> {
    const response = await fetch(url, {
        headers: { "User-Agent": VENCORD_USER_AGENT },
        redirect: "follow"
    });

    if (!response.ok) {
        throw new Error(`تعذّر تنزيل حزمة التحديث من GitHub: HTTP ${response.status}.`);
    }

    const finalUrl = new URL(response.url);
    if (
        finalUrl.protocol !== "https:" ||
        (finalUrl.hostname !== "github.com" && !finalUrl.hostname.endsWith(".githubusercontent.com"))
    ) {
        await response.body?.cancel();
        throw new Error("حوّل رابط التحديث إلى مضيف غير موثوق. رُفض التنزيل.");
    }

    const contentLength = response.headers.get("content-length");
    if (contentLength !== null && Number(contentLength) !== expectedSize) {
        await response.body?.cancel();
        throw new Error("حجم استجابة GitHub لا يطابق حجم الحزمة المنشور.");
    }
    if (!response.body) throw new Error("استجابة GitHub لا تحتوي على ملف للتنزيل.");

    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let received = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;

            received += value.byteLength;
            if (received > expectedSize || received > MAX_PACKAGE_BYTES) {
                await reader.cancel();
                throw new Error("تجاوز تنزيل التحديث الحجم المعلن. أُوقف التنزيل لحماية الذاكرة.");
            }

            chunks.push(Buffer.from(value));
        }
    } finally {
        reader.releaseLock();
    }

    if (received !== expectedSize) {
        throw new Error("اكتمل التنزيل بحجم لا يطابق الحزمة المنشورة في GitHub.");
    }

    return Buffer.concat(chunks, received);
}

function encode(value: string) {
    return Buffer.from(value, "utf8").toString("base64");
}

async function applyVerifiedPackage() {
    if (!IS_STANDALONE || !IS_DISCORD_DESKTOP) {
        throw new Error("تحديثات .sf متاحة فقط لنسخة SaifCord المستقلة على Discord Desktop.");
    }
    if (process.platform !== "win32") {
        throw new Error("تطبيق حزم .sf وإعادة التشغيل التلقائية مدعومان حاليًا على Windows فقط.");
    }
    if (!pendingPackage) throw new Error("لم يتم التحقق من أي حزمة .sf بعد.");

    const packageDirectory = getPackageDirectory();
    await mkdir(packageDirectory, { recursive: true });

    const stagePath = pendingPackage.path;
    const targetPath = join(packageDirectory, "saifcord.asar");
    const backupPath = join(packageDirectory, "saifcord.asar.previous");
    const executablePath = process.execPath;
    const logPath = join(packageDirectory, "sf-update.log");
    const scriptPath = join(packageDirectory, `apply-sf-${randomUUID()}.ps1`);
    const expectedHash = pendingPackage.sha256;

    // Base64 keeps filesystem paths out of PowerShell source syntax.
    const script = `
$ErrorActionPreference = "Stop"
$stage = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${encode(stagePath)}"))
$target = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${encode(targetPath)}"))
$backup = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${encode(backupPath)}"))
$exe = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${encode(executablePath)}"))
$log = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String("${encode(logPath)}"))
$expectedHash = "${expectedHash}"
$targetProcessName = [IO.Path]::GetFileNameWithoutExtension($exe)
$deadline = (Get-Date).AddMinutes(2)
$replacementCompleted = $false
$backupCreated = $false

function Write-UpdateLog([string]$message) {
    Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format "yyyy-MM-dd HH:mm:ss") + "] " + $message)
}

try {
    Write-UpdateLog "Waiting for SaifCord to exit."
    while (@(Get-Process -Name $targetProcessName -ErrorAction SilentlyContinue | Where-Object {
        $_.Path -and [string]::Equals($_.Path, $exe, [StringComparison]::OrdinalIgnoreCase)
    }).Count -gt 0) {
        if ((Get-Date) -gt $deadline) {
            throw "The selected SaifCord client is still running. Close that client and retry."
        }
        Start-Sleep -Milliseconds 400
    }

    if (-not (Test-Path -LiteralPath $stage -PathType Leaf)) {
        throw "The staged update package is missing."
    }

    $actualHash = (Get-FileHash -LiteralPath $stage -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actualHash -ne $expectedHash) {
        throw "The staged package SHA-256 changed after verification."
    }

    $hadTarget = Test-Path -LiteralPath $target -PathType Leaf
    try {
        if ($hadTarget) {
            # Both files live under the same AppData directory. File.Replace
            # performs the payload swap atomically and keeps the old payload
            # as the rollback file, avoiding a crash window with no target.
            [IO.File]::Replace($stage, $target, $backup, $true)
            $backupCreated = Test-Path -LiteralPath $backup -PathType Leaf
        } else {
            [IO.File]::Move($stage, $target)
        }
        $replacementCompleted = $true
        Write-UpdateLog "SaifCord payload replaced successfully."
    } catch {
        if ($backupCreated -and (Test-Path -LiteralPath $backup -PathType Leaf)) {
            if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
            Move-Item -LiteralPath $backup -Destination $target -Force
            Write-UpdateLog "Previous payload restored after update failure."
        }
        throw
    }

    Start-Process -FilePath $exe -ErrorAction Stop
    Write-UpdateLog "Discord restarted."
} catch {
    Write-UpdateLog ("Update failed: " + $_.Exception.Message)
    if ($replacementCompleted -and $backupCreated -and (Test-Path -LiteralPath $backup -PathType Leaf)) {
        try {
            if (Test-Path -LiteralPath $target -PathType Leaf) { Remove-Item -LiteralPath $target -Force }
            Move-Item -LiteralPath $backup -Destination $target -Force
            Write-UpdateLog "Previous payload restored because the updated client could not be launched."
        } catch {
            Write-UpdateLog ("Rollback failed: " + $_.Exception.Message)
        }
    }
    if (Test-Path -LiteralPath $exe -PathType Leaf) {
        try { Start-Process -FilePath $exe } catch { Write-UpdateLog ("Restart failed: " + $_.Exception.Message) }
    }
} finally {
    Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue
}
`;

    await writeFile(scriptPath, script, { flag: "wx", mode: 0o600 });

    const child = spawn("powershell.exe", [
        "-NoLogo",
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy", "Bypass",
        "-File", scriptPath
    ], {
        detached: true,
        stdio: "ignore",
        windowsHide: true
    });

    if (!child.pid) {
        throw new Error("تعذّر تشغيل مساعد التحديث الخارجي.");
    }

    child.unref();
    pendingPackage = null;

    // Let Electron return the IPC response before the host process begins exiting.
    setTimeout(() => app.quit(), 350);
    return true;
}

ipcMain.handle(IpcEvents.SAIFCORD_SF_PICK, serializeErrors(pickAndVerifyPackage));
ipcMain.handle(IpcEvents.SAIFCORD_SF_DOWNLOAD, serializeErrors(downloadLatestPackage));
ipcMain.handle(IpcEvents.SAIFCORD_SF_APPLY, serializeErrors(applyVerifiedPackage));
