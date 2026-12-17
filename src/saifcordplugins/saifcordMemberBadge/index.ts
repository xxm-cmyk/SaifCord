/*
 * SaifCord, a Discord client mod
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { BadgePosition, ProfileBadge } from "@api/Badges";
import { t } from "@utils/esharqI18n";
import definePlugin from "@utils/types";
import { GuildMemberStore } from "@webpack/common";

import { SAIFCORD_LOGO } from "@components/settings/esharqLogo";
import { SAIFCORD_GUILD_ID } from "@utils/saifcordConstants";

const memberBadge: ProfileBadge = {
    id: "saifcord-member",
    key: "SaifCord Member",
    description: t("عضو مجتمع SaifCord", "SaifCord Community Member"),
    iconSrc: SAIFCORD_LOGO,
    position: BadgePosition.END,
    shouldShow: ({ userId }) => GuildMemberStore.isMember(SAIFCORD_GUILD_ID, userId)
};

export default definePlugin({
    name: "SaifCordMemberBadge",
    description: t("تعرض شارة عضو مجتمع SaifCord في ملفات المستخدمين المنتمين إلى خادم المجتمع.", "Displays the SaifCord community member badge on profiles of users who belong to the SaifCord Discord server."),
    authors: [{ name: "SaifCord Team", id: 0n }],
    enabledByDefault: true,
    dependencies: ["BadgeAPI"],
    userProfileBadges: [memberBadge]
});
