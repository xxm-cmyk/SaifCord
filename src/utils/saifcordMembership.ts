/*
 * SaifCord membership helpers.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { SAIFCORD_INVITE_URL } from "@utils/saifcordConstants";

/**
 * SaifCord is now used locally without requiring membership in a Discord server.
 * Keep the helper API so existing UI components remain compatible.
 */
export function isSaifCordMember(): boolean {
    return true;
}

/** Membership is no longer a runtime requirement. */
export function useSaifCordMembership(): boolean {
    return true;
}

export function openSaifCordInvite(): void {
    const native = (window as any).VencordNative?.native;
    if (typeof native?.openExternal === "function") {
        native.openExternal(SAIFCORD_INVITE_URL);
    } else {
        window.open(SAIFCORD_INVITE_URL, "_blank", "noopener,noreferrer");
    }
}
