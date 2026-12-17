/*
 * SaifCord Windows installer helper
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import {
    copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync,
    renameSync, rmSync, statSync, writeFileSync
} from "node:fs";
import { basename, dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { packAsar, readAsarFile } from "./asar.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PAYLOAD_SOURCE = join(ROOT, "saifcord.asar");
const MARKER = "saifcord";
const BRANCHES = { stable: "Discord", ptb: "DiscordPTB", canary: "DiscordCanary" };
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf("--" + name); return i < 0 ? undefined : args[i + 1]; };
const uninstall = args.includes("--uninstall");
const cleanupClients = args.includes("--cleanup-clients");
const branch = flag("branch") ?? "stable";
const selectedPath = flag("path");
const local = process.env.LOCALAPPDATA;
const roaming = process.env.APPDATA ?? process.env.HOME;
const ROOT_PAYLOAD_DIR = join(roaming, "SaifCord");
const argsLog = join(ROOT_PAYLOAD_DIR, "installer.log");

function fail(message) {
    try {
        mkdirSync(ROOT_PAYLOAD_DIR, { recursive: true });
        writeFileSync(argsLog, message + "\n", "utf8");
    } catch {}
    console.error("SaifCord: " + message);
    process.exit(1);
}
function guarded(fn, target = "ملف Discord") {
    try { fn(); }
    catch (e) {
        if (["EPERM", "EBUSY", "EACCES"].includes(e.code))
            fail("تعذّر تعديل " + target + " لأن Windows يمنع الوصول إليه (" + e.code + "). أغلق النسخة المحددة، ثم أعد المحاولة.\nالتفاصيل: " + (e.message ?? e));
        throw e;
    }
}
function copyPathSync(source, destination) {
    cpSync(source, destination, { recursive: true, errorOnExist: true, force: false });
}
function hasDiscordArchive(resources) {
    return ["app.asar", "_app.asar", "app.saudicord.original.asar", "app.saifcord.rollback.tmp"]
        .some(name => existsSync(join(resources, name)));
}
function latestResources(base) {
    if (!existsSync(base)) return undefined;
    const versions = readdirSync(base)
        .filter(x => x.startsWith("app-"))
        .map(name => ({ name, parts: name.slice(4).split(".").map(Number) }))
        .filter(x => x.parts.length && x.parts.every(Number.isFinite))
        .sort((a, b) => {
            for (let i = 0; i < Math.max(a.parts.length, b.parts.length); i++) {
                const d = (b.parts[i] ?? 0) - (a.parts[i] ?? 0);
                if (d) return d;
            }
            return 0;
        });
    for (const v of versions) {
        const p = join(base, v.name, "resources");
        if (hasDiscordArchive(p)) return p;
    }
}
function resolveCustomResources(selected) {
    const chosen = resolvePath(selected);
    if (!existsSync(chosen) || !statSync(chosen).isDirectory())
        fail("المجلد المحدد غير موجود أو ليس مجلداً صالحاً: " + chosen);

    const leaf = basename(chosen).toLowerCase();
    if (leaf === "resources" && hasDiscordArchive(chosen)) return chosen;
    if (leaf.startsWith("app-") && hasDiscordArchive(join(chosen, "resources")))
        return join(chosen, "resources");
    if (hasDiscordArchive(join(chosen, "resources"))) return join(chosen, "resources");

    const found = latestResources(chosen);
    if (found) return found;
    fail("ما لقينا ملفات Discord في المسار المحدد. اختر مجلد Discord الرئيسي أو مجلد app-* أو resources.");
}
function resolveResources() {
    if (process.platform !== "win32" || !local) fail("هذا المثبّت مخصص لنظام Windows.");
    const folder = BRANCHES[branch];
    if (!folder) fail("فرع غير معروف. اختر Stable أو PTB أو Canary أو حدّد مساراً مخصصاً.");
    const result = latestResources(join(local, folder));
    if (!result) fail("لم يتم العثور على Discord " + branch.toUpperCase() + ". ثبّت النسخة أولاً أو حدّد مسارها يدوياً.");
    return result;
}
const RESOURCES = selectedPath ? resolveCustomResources(selectedPath) : resolveResources();
// Each Discord installation gets its own runtime payload so uninstalling one
// client cannot remove the shared bridge used by another installed client.
const payloadKey = createHash("sha256").update(RESOURCES.toLowerCase()).digest("hex").slice(0, 16);
const PAYLOAD_DIR = join(ROOT_PAYLOAD_DIR, "clients", payloadKey);
const PAYLOAD = join(PAYLOAD_DIR, "saifcord.asar");
const APP = join(RESOURCES, "app.asar");
const LEGACY_BACKUP = join(RESOURCES, "_app.asar");
const SAUDI_BACKUP = join(RESOURCES, "app.saudicord.original.asar");
const TRANSACTION_BACKUP = join(RESOURCES, "app.saifcord.rollback.tmp");
const STAGED_APP = join(RESOURCES, "app.saifcord.staged.tmp");

// Recover a previous interrupted operation before checking the current install.
if (!existsSync(APP)) {
    const recovery = existsSync(TRANSACTION_BACKUP)
        ? TRANSACTION_BACKUP
        : existsSync(SAUDI_BACKUP) ? SAUDI_BACKUP
            : existsSync(LEGACY_BACKUP) ? LEGACY_BACKUP : undefined;
    if (recovery) {
        try {
            if (recovery === TRANSACTION_BACKUP) renameSync(recovery, APP);
            else copyFileSync(recovery, APP);
        } catch (error) {
            fail(`تعذّرت استعادة app.asar تلقائياً. الملف المحفوظ: ${recovery}. ${error.message}`);
        }
    }
}
if (existsSync(APP) && existsSync(TRANSACTION_BACKUP)) {
    try { rmSync(TRANSACTION_BACKUP, { recursive: true, force: true }); } catch {}
}
function referencesPayload(text) {
    const p = PAYLOAD_DIR;
    return text.includes(p) || text.includes(p.split("\\").join("\\\\"));
}
function isOurs() {
    if (!existsSync(APP)) return false;
    if (statSync(APP).isDirectory()) {
        const index = join(APP, "index.js");
        if (!existsSync(index)) return false;
        try { return referencesPayload(readFileSync(index, "utf8")); } catch { return false; }
    }
    try {
        const pkg = readAsarFile(APP, "package.json");
        if (pkg) {
            const metadata = JSON.parse(pkg.toString("utf8"));
            if (metadata[MARKER] || metadata.saudicord) return true;
        }
    } catch {}
    try {
        const index = readAsarFile(APP, "index.js");
        return !!index && referencesPayload(index.toString("utf8"));
    } catch { return false; }
}

function sameArchive(first, second) {
    try {
        const firstStat = statSync(first);
        const secondStat = statSync(second);
        if (!firstStat.isFile() || !secondStat.isFile() || firstStat.size !== secondStat.size)
            return false;

        const firstHash = createHash("sha256").update(readFileSync(first)).digest("hex");
        const secondHash = createHash("sha256").update(readFileSync(second)).digest("hex");
        return firstHash === secondHash;
    } catch {
        return false;
    }
}
if (cleanupClients) {
    if (branch !== "stable")
        fail("ملفات العملاء الإضافية في مجلد بيانات مشترك. اختر Discord Stable حتى لا تتأثر بيانات النسخ الأخرى.");
    const candidates = ["Vencord", "BetterDiscord", "OpenAsar"]
        .map(name => ({ name, path: join(roaming, name) }))
        .filter(item => existsSync(item.path));
    if (!candidates.length) {
        console.log("لم يتم العثور على ملفات Vencord أو BetterDiscord أو OpenAsar.");
        process.exit(0);
    }
    for (const item of candidates) {
        guarded(() => rmSync(item.path, { recursive: true, force: true }), item.name);
        console.log("تمت إزالة ملفات " + item.name + ": " + item.path);
    }
    console.log("اكتملت إزالة ملفات العملاء الإضافية. لم يتم تعديل تثبيت Discord نفسه.");
    process.exit(0);
}
if (uninstall) {
    if (!isOurs()) fail("التثبيت الحالي ليس SaifCord؛ لم يتم تغيير أي ملف.");
    const restoreFrom = existsSync(SAUDI_BACKUP) ? SAUDI_BACKUP : LEGACY_BACKUP;
    if (!existsSync(restoreFrom)) fail("النسخة الأصلية مفقودة؛ أوقفت الإزالة لحماية Discord.");
    guarded(() => {
        // Move the bridge aside first; startup recovery can restore it if the
        // process is interrupted before the original Discord archive is placed.
        renameSync(APP, TRANSACTION_BACKUP);
        try {
            renameSync(restoreFrom, APP);
        } catch (error) {
            if (!existsSync(APP) && existsSync(TRANSACTION_BACKUP)) {
                try {
                    renameSync(TRANSACTION_BACKUP, APP);
                } catch (restoreError) {
                    throw new Error(
                        `Discord restore failed. The previous app.asar is preserved at ${TRANSACTION_BACKUP}: ${restoreError.message}`,
                        { cause: error }
                    );
                }
            }
            throw error;
        }
        try { rmSync(TRANSACTION_BACKUP, { recursive: true, force: true }); } catch {}
    });
    if (existsSync(PAYLOAD)) rmSync(PAYLOAD, { force: true });
    console.log("تمت إزالة SaifCord واستعادة Discord. النسخ الاحتياطية للعملاء السابقين محفوظة داخل " + PAYLOAD_DIR);
    process.exit(0);
}
if (!existsSync(PAYLOAD_SOURCE)) fail("ملف SaifCord غير موجود بجانب المثبّت.");
if (!existsSync(APP)) fail("ملف app.asar غير موجود؛ لم يتم إجراء أي تغيير.");
if (isOurs() && !existsSync(SAUDI_BACKUP) && !existsSync(LEGACY_BACKUP))
    fail("نسخة Discord الأصلية غير موجودة؛ أوقفت التثبيت لحماية الملفات.");
if (existsSync(SAUDI_BACKUP) && !isOurs() && !sameArchive(APP, SAUDI_BACKUP))
    fail("وجدت نسخة احتياطية سابقة لـ SaifCord لكن app.asar يختلف عنها. لم يتم تغيير أي ملف لحماية تثبيت Discord الحالي.");
mkdirSync(PAYLOAD_DIR, { recursive: true });
// Keep other Discord clients and their data untouched.
copyFileSync(PAYLOAD_SOURCE, PAYLOAD);
if (!existsSync(SAUDI_BACKUP)) {
    const restoreSource = existsSync(LEGACY_BACKUP) ? LEGACY_BACKUP : APP;
    if (restoreSource === APP) {
        guarded(() => copyPathSync(APP, SAUDI_BACKUP), "النسخة الاحتياطية الأصلية من Discord");
    } else {
        const quarantineRoot = join(PAYLOAD_DIR, "previous-clients-backup");
        mkdirSync(quarantineRoot, { recursive: true });
        guarded(() => copyPathSync(restoreSource, SAUDI_BACKUP), "النسخة الأصلية لاستعادة Discord");
    }
}
if (!existsSync(LEGACY_BACKUP)) {
    guarded(() => copyPathSync(SAUDI_BACKUP, LEGACY_BACKUP), "نسخة Discord الاحتياطية المتوافقة");
}
const indexJs = `// SaifCord bridge
require(${JSON.stringify(PAYLOAD)});
`;
const packageJson = JSON.stringify({
    name: "discord",
    main: "index.js",
    [MARKER]: { installedAt: new Date().toISOString() }
}, null, 2);
const bridge = packAsar({ "package.json": packageJson, "index.js": indexJs });
guarded(() => {
    if (existsSync(STAGED_APP)) rmSync(STAGED_APP, { recursive: true, force: true });

    // Stage and validate the archive before replacing the currently working app.
    writeFileSync(STAGED_APP, bridge);
    const stagedIndex = readAsarFile(STAGED_APP, "index.js");
    if (stagedIndex === undefined || stagedIndex.toString("utf8") !== indexJs) {
        rmSync(STAGED_APP, { force: true });
        fail("فشل التحقق من ملف SaifCord المؤقت؛ لم يتم تعديل Discord.");
    }

    try {
        if (existsSync(APP)) renameSync(APP, TRANSACTION_BACKUP);
        renameSync(STAGED_APP, APP);
    } catch (error) {
        try { if (existsSync(STAGED_APP)) rmSync(STAGED_APP, { recursive: true, force: true }); } catch {}
        if (!existsSync(APP) && existsSync(TRANSACTION_BACKUP)) {
            try {
                renameSync(TRANSACTION_BACKUP, APP);
            } catch (restoreError) {
                throw new Error(
                    `Installation failed. The previous app.asar is preserved at ${TRANSACTION_BACKUP}: ${restoreError.message}`,
                    { cause: error }
                );
            }
        }
        throw error;
    }

    // The permanent Discord backup remains separate; this is only the prior bridge.
    try { if (existsSync(TRANSACTION_BACKUP)) rmSync(TRANSACTION_BACKUP, { recursive: true, force: true }); } catch {}
}, APP);
console.log("تم تثبيت SaifCord على مسار Discord المحدد: " + RESOURCES + ". أعد تشغيل النسخة المختارة.");