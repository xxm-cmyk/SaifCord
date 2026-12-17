/*
 * MetadataViewer URL allowlist regression tests.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import assert from "node:assert/strict";

import { isAllowedAttachmentUrl } from "../../src/saifcordplugins/MetadataViewer/urlValidation";

const allowed = [
    "https://cdn.discordapp.com/attachments/1/2/image.png",
    "https://media.discordapp.net/attachments/1/2/image.png?width=128",
    "https://images-ext-1.discordapp.net/external/example",
    "https://images-ext-2.discordapp.net/external/example"
];
for (const url of allowed) assert.equal(isAllowedAttachmentUrl(url), true, url);

const rejected = [
    "https://cdn.discordapp.com.attacker.example/steal",
    "https://cdn.discordapp.com@attacker.example/steal",
    "https://sub.cdn.discordapp.com/steal",
    "https://cdn.discordapp.com:8443/steal",
    "http://cdn.discordapp.com/steal",
    "https://user@cdn.discordapp.com/steal",
    "https://user:password@cdn.discordapp.com/steal",
    "javascript:alert(1)",
    "not a URL",
    null,
    42
];
for (const url of rejected) assert.equal(isAllowedAttachmentUrl(url), false, String(url));

console.log("MetadataViewer URL policy self-test: 0 errors");
