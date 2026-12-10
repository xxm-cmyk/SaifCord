/*
 * SaifCord, a Discord client mod
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BadgePosition, ProfileBadge } from "@api/Badges";
import { EquicordDevs } from "@utils/constants";
import { definePlugin } from "@utils/types";
import { GuildMemberStore } from "@webpack/common";

import { SAIFCORD_LOGO } from "@components/settings/esharqLogo";
import { SAIFCORD_GUILD_ID } from "@utils/saifcordMembership";

const memberBadge: ProfileBadge = {
    id: "saifcord-member",
    key: "SaifCord Member",
    description: "عضو مجتمع SaifCord · SaifCord Community Member",
    iconSrc: SAIFCORD_LOGO,
    position: BadgePosition.END,
    shouldShow: ({ userId }) => GuildMemberStore.isMember(SAIFCORD_GUILD_ID, userId)
};

export default definePlugin({
    name: "SaifCordMemberBadge",
    description: "Displays the SaifCord community member badge on profiles of users who belong to the SaifCord Discord server.",
    authors: [EquicordDevs.LOSTSTR],
    enabledByDefault: true,
    dependencies: ["BadgeAPI"],
    userProfileBadges: [memberBadge]
});
