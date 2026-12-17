/*
 * SaifCord MetadataViewer URL policy.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const ALLOWED_ORIGINS = new Set([
    "https://cdn.discordapp.com",
    "https://media.discordapp.net",
    "https://images-ext-1.discordapp.net",
    "https://images-ext-2.discordapp.net"
]);

/** Exact parsed-origin validation. Never use a string-prefix hostname check. */
export function isAllowedAttachmentUrl(input: unknown): input is string {
    if (typeof input !== "string") return false;

    try {
        const url = new URL(input);
        return url.protocol === "https:"
            && ALLOWED_ORIGINS.has(url.origin)
            && !url.username
            && !url.password;
    } catch {
        return false;
    }
}
