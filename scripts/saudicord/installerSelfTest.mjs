/*
 * SaifCord installer recovery regression tests.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { packAsar, readAsarFile } from "./asar.mjs";

const REPO_ROOT = join(fileURLToPath(new URL("../../", import.meta.url)));
const TEMP_ROOT = mkdtempSync(join(tmpdir(), "saifcord-installer-test-"));

function scenario(name) {
    const root = join(TEMP_ROOT, name);
    const resources = join(root, "Discord", "resources");
    const appData = join(root, "Roaming");
    const helper = join(root, "helper");
    mkdirSync(resources, { recursive: true });
    mkdirSync(appData, { recursive: true });
    mkdirSync(helper, { recursive: true });

    copyFileSync(join(REPO_ROOT, "installer", "install.mjs"), join(helper, "install.mjs"));
    copyFileSync(join(REPO_ROOT, "scripts", "saudicord", "asar.mjs"), join(helper, "asar.mjs"));
    writeFileSync(join(helper, "saifcord.asar"), packAsar({ "index.js": "// SaifCord payload" }));

    const app = join(resources, "app.asar");
    const backup = join(resources, "app.saudicord.original.asar");
    const legacyBackup = join(resources, "_app.asar");
    const transactionBackup = join(resources, "app.saifcord.rollback.tmp");
    const env = {
        ...process.env,
        APPDATA: appData,
        LOCALAPPDATA: join(root, "Local"),
        HOME: root
    };

    function run(...args) {
        return spawnSync(process.execPath, [join(helper, "install.mjs"), "--branch", "custom", "--path", resources, ...args], {
            cwd: helper,
            env,
            encoding: "utf8"
        });
    }

    function assertInstalled() {
        assert.ok(existsSync(app), "Discord app.asar must remain present");
        const bridge = readAsarFile(app, "index.js")?.toString("utf8") ?? "";
        assert.ok(bridge.includes("SaifCord bridge"), "app.asar must contain the SaifCord bridge");
        const payloadKey = createHash("sha256").update(resources.toLowerCase()).digest("hex").slice(0, 16);
        const payloadFile = join(appData, "SaifCord", "clients", payloadKey, "saifcord.asar");
        assert.ok(existsSync(payloadFile), "installer must copy the payload into its isolated client directory");
        assert.ok(bridge.includes(payloadKey), "bridge must reference the isolated client payload");
    }

    return { root, resources, app, backup, legacyBackup, transactionBackup, run, assertInstalled };
}

function assertSuccess(result, label) {
    assert.equal(result.status, 0, `${label}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
}

try {
    console.log("── Installer recovery regression tests ──");

    // A first install interrupted after creating the permanent backup must be retryable.
    {
        const test = scenario("interrupted-first-install");
        const original = packAsar({ "package.json": JSON.stringify({ name: "discord" }), "index.js": "// original Discord" });
        writeFileSync(test.app, original);
        writeFileSync(test.backup, original);

        assertSuccess(test.run(), "retry after interrupted first install should succeed");
        test.assertInstalled();
        assert.ok(existsSync(test.legacyBackup), "legacy compatibility backup should be created");

        assertSuccess(test.run("--uninstall"), "uninstall after recovery should succeed");
        assert.deepEqual(readFileSync(test.app), original, "uninstall must restore the exact original archive");
    }

    // A mismatched existing backup must stop safely and leave the current app untouched.
    {
        const test = scenario("mismatched-backup");
        const current = packAsar({ "package.json": JSON.stringify({ name: "discord-new" }), "index.js": "// newer Discord" });
        const stale = packAsar({ "package.json": JSON.stringify({ name: "discord-old" }), "index.js": "// older Discord" });
        writeFileSync(test.app, current);
        writeFileSync(test.backup, stale);

        const result = test.run();
        assert.equal(result.status, 1, "mismatched backup must be rejected");
        assert.match(result.stderr, /يختلف عنها/);
        assert.deepEqual(readFileSync(test.app), current, "rejected install must not alter app.asar");
    }

    // Normal install, repeat repair, and uninstall remain idempotent.
    {
        const test = scenario("normal-cycle");
        const original = packAsar({ "package.json": JSON.stringify({ name: "discord" }), "index.js": "// original Discord" });
        writeFileSync(test.app, original);

        assertSuccess(test.run(), "fresh install should succeed");
        test.assertInstalled();
        assertSuccess(test.run(), "repair should succeed");
        test.assertInstalled();
        assertSuccess(test.run("--uninstall"), "uninstall should succeed");
        assert.deepEqual(readFileSync(test.app), original, "uninstall must restore the exact original archive");
    }

    console.log("Installer recovery self-test: 0 errors");
} finally {
    rmSync(TEMP_ROOT, { recursive: true, force: true });
}
