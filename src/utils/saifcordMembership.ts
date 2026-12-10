/*
 * SaifCord membership helpers.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { GuildStore, useStateFromStores } from "@webpack/common";

export const SAIFCORD_GUILD_ID = "1260838143276355608";
export const SAIFCORD_INVITE_URL = "https://discord.gg/nxt1";

/** Membership is read from Discord's live guild cache, never from a saved local flag. */
export function isSaifCordMember(): boolean {
    return GuildStore?.getGuild(SAIFCORD_GUILD_ID) != null;
}

/** Re-renders when Discord's guild store changes, including after joining or leaving. */
export function useSaifCordMembership(): boolean {
    return useStateFromStores([GuildStore], isSaifCordMember);
}

export function openSaifCordInvite(): void {
    const native = (window as any).VencordNative?.native;
    if (typeof native?.openExternal === "function") {
        native.openExternal(SAIFCORD_INVITE_URL);
    } else {
        window.open(SAIFCORD_INVITE_URL, "_blank", "noopener,noreferrer");
    }
}
