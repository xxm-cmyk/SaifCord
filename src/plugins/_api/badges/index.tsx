/*
 * SaifCord Badge API
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./fixDiscordBadgePadding.css";
import "./saifcordBadges.css";

import { addMessageDecoration, removeMessageDecoration } from "@api/MessageDecorations";
import ErrorBoundary from "@components/ErrorBoundary";
import { CopyIcon, LinkIcon } from "@components/Icons";
import { openContributorModal } from "@components/settings/tabs";
import { BadgePosition, BadgeUserArgs, ProfileBadge, _getBadges } from "@api/Badges";
import { Devs } from "@utils/constants";
import { copyWithToast } from "@utils/discord";
import { t } from "@utils/esharqI18n";
import { Logger } from "@utils/Logger";
import { shouldShowContributorBadge, shouldShowEquicordContributorBadge } from "@utils/misc";
import definePlugin from "@utils/types";
import { ContextMenuApi, Menu, Toasts, Tooltip, UserStore } from "@webpack/common";

import { VencordDonorModal } from "./modals";
import Plugins, { PluginMeta } from "~plugins";

const logger = new Logger("BadgeAPI");
const CONTRIBUTOR_BADGE = "https://cdn.discordapp.com/emojis/1092089799109775453.png?size=64";
const EQUICORD_CONTRIBUTOR_BADGE = "https://equicord.org/assets/favicon.png";
const USERPLUGIN_CONTRIBUTOR_BADGE = "https://equicord.org/assets/icons/misc/userplugin.png";
const SAIFCORD_BADGES = "https://raw.githubusercontent.com/xxm-cmyk/SaifCord-Bored/main/badges/";

type SaifCordBadgeLabel = { ar: string; en: string; };
type SaifCordBadgeEntry = Record<string, SaifCordBadgeLabel>;
type DonorBadge = { tooltip: string; badge: string; };

let DonorBadges: Record<string, DonorBadge[]> = {};
let SaifCordBadges: Record<string, SaifCordBadgeEntry> = {};
let intervalId: ReturnType<typeof setInterval> | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function loadJson(url: string, noCache = false): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
        const response = await fetch(url, {
            cache: noCache ? "no-cache" : "default",
            signal: controller.signal
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } finally {
        clearTimeout(timeout);
    }
}

function parseDonorBadges(value: unknown): Record<string, DonorBadge[]> {
    if (!isRecord(value)) return {};

    const result: Record<string, DonorBadge[]> = {};
    for (const [userId, rawEntries] of Object.entries(value)) {
        if (!/^\d{17,20}$/.test(userId) || !Array.isArray(rawEntries)) continue;

        result[userId] = (rawEntries as unknown[]).filter((entry): entry is DonorBadge =>
            isRecord(entry) &&
            typeof entry.tooltip === "string" &&
            typeof entry.badge === "string" &&
            /^https:\/\//i.test(entry.badge)
        );
    }
    return result;
}

function parseSaifCordBadges(value: unknown): Record<string, SaifCordBadgeEntry> {
    if (!isRecord(value)) return {};
    const rawBadges = value.badges;
    if (!isRecord(rawBadges)) return {};

    const result: Record<string, SaifCordBadgeEntry> = {};
    for (const [folder, rawEntries] of Object.entries(rawBadges)) {
        if (!/^[a-z0-9 _-]+$/i.test(folder) || !isRecord(rawEntries)) continue;

        const entries: SaifCordBadgeEntry = {};
        for (const [userId, label] of Object.entries(rawEntries)) {
            if (
                /^\d{17,20}$/.test(userId) &&
                isRecord(label) &&
                typeof label.ar === "string" &&
                typeof label.en === "string"
            ) {
                entries[userId] = { ar: label.ar, en: label.en };
            }
        }
        result[folder] = entries;
    }
    return result;
}

async function loadAllBadges(noCache = false) {
    const [vencordData, saifCordData] = await Promise.all([
        loadJson("https://badges.vencord.dev/badges.json", noCache).catch(error => {
            logger.warn("could not refresh Vencord donor badges", error);
            return null;
        }),
        loadJson("https://raw.githubusercontent.com/xxm-cmyk/SaifCord-Bored/main/team.json", noCache).catch(error => {
            logger.warn("could not refresh SaifCord team badges", error);
            return null;
        })
    ]);

    DonorBadges = parseDonorBadges(vencordData);
    SaifCordBadges = parseSaifCordBadges(saifCordData);
}

const badgeImage = (folder: string) =>
    `${SAIFCORD_BADGES}${encodeURIComponent(folder)}/${encodeURIComponent(folder.toLowerCase())}.png`;

function hasSaifCordTeamBadge(userId: string) {
    return Object.values(SaifCordBadges).some(entries => Boolean(entries[userId]));
}

const SaifCordTeamBadge: ProfileBadge = {
    id: "saifcord_team_badges",
    get description() { return t("شارة فريق SaifCord", "SaifCord team badge"); },
    position: BadgePosition.START,
    shouldShow: ({ userId }) => hasSaifCordTeamBadge(userId),
    component: ({ userId }: BadgeUserArgs) => (
        <>
            {Object.entries(SaifCordBadges).map(([folder, entries]) => {
                const label = entries[userId];
                if (!label) return null;
                const name = t(label.ar, label.en);
                return (
                    <Tooltip key={folder} text={name}>
                        {({ onMouseEnter, onMouseLeave }) => (
                            <span
                                className="saifcord-tier-badge"
                                data-tier={folder}
                                role="img"
                                aria-label={name}
                                onMouseEnter={onMouseEnter}
                                onMouseLeave={onMouseLeave}
                            >
                                <img src={badgeImage(folder)} alt="" />
                            </span>
                        )}
                    </Tooltip>
                );
            })}
        </>
    )
};

const SaifCordTeamChatBadges = ({ userId }: { userId: string; }) => (
    <>
        {Object.entries(SaifCordBadges).map(([folder, entries]) => {
            const label = entries[userId];
            if (!label) return null;
            const name = t(label.ar, label.en);
            return (
                <Tooltip key={folder} text={name}>
                    {({ onMouseEnter, onMouseLeave }) => (
                        <span className="saifcord-tier-chat-badge" role="img" aria-label={name}
                            onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
                            <img src={badgeImage(folder)} alt="" />
                        </span>
                    )}
                </Tooltip>
            );
        })}
    </>
);

const ContributorBadge: ProfileBadge = {
    id: "vencord_contributor_badge",
    get description() { return t("مساهم Vencord", "Vencord contributor"); },
    iconSrc: CONTRIBUTOR_BADGE,
    position: BadgePosition.START,
    shouldShow: ({ userId }) => shouldShowContributorBadge(userId),
    onClick: (_, { userId }) => openContributorModal(UserStore.getUser(userId))
};

const EquicordContributorBadge: ProfileBadge = {
    id: "equicord_contributor_badge",
    get description() { return t("مساهم Equicord", "Equicord contributor"); },
    iconSrc: EQUICORD_CONTRIBUTOR_BADGE,
    position: BadgePosition.START,
    shouldShow: ({ userId }) => shouldShowEquicordContributorBadge(userId),
    onClick: (_, { userId }) => openContributorModal(UserStore.getUser(userId)),
    props: {
        style: {
            borderRadius: "50%",
            transform: "scale(0.9)"
        }
    }
};

const UserPluginContributorBadge: ProfileBadge = {
    id: "user_plugin_contributor_badge",
    get description() { return t("مساهم إضافات المستخدم", "User plugin contributor"); },
    iconSrc: USERPLUGIN_CONTRIBUTOR_BADGE,
    position: BadgePosition.START,
    shouldShow: ({ userId }) => {
        if (!IS_DEV) return false;
        return Object.values(Plugins).some(plugin => {
            const meta = PluginMeta[plugin.name];
            return meta?.userPlugin && plugin.authors.some(author => author.id.toString() === userId);
        });
    },
    onClick: (_, { userId }) => openContributorModal(UserStore.getUser(userId)),
    props: {
        style: {
            borderRadius: "50%",
            transform: "scale(0.9)"
        }
    }
};

export function BadgeContextMenu({ badge }: { badge: Omit<ProfileBadge, "id"> & BadgeUserArgs; }) {
    return (
        <Menu.Menu navId="vc-badge-context" onClose={ContextMenuApi.closeContextMenu} aria-label="Badge Options">
            {badge.description && (
                <Menu.MenuItem
                    id="vc-badge-copy-name"
                    label={t("نسخ اسم الشارة", "Copy Badge Name")}
                    action={() => copyWithToast(badge.description!)}
                    leadingAccessory={{ type: "icon", icon: CopyIcon }}
                />
            )}
            {badge.iconSrc && (
                <Menu.MenuItem
                    id="vc-badge-copy-link"
                    label={t("نسخ رابط صورة الشارة", "Copy Badge Image Link")}
                    action={() => copyWithToast(badge.iconSrc!)}
                    leadingAccessory={{ type: "icon", icon: LinkIcon }}
                />
            )}
        </Menu.Menu>
    );
}

export default definePlugin({
    name: "BadgeAPI",
    description: "Shared badge rendering API for SaifCord and compatible plugins.",
    authors: [Devs.Megu, Devs.Ven, Devs.TheSun],
    required: true,
    dependencies: ["MessageDecorationsAPI"],

    userProfileBadges: [
        UserPluginContributorBadge,
        EquicordContributorBadge,
        ContributorBadge,
        SaifCordTeamBadge
    ],

    async start() {
        await loadAllBadges();
        clearInterval(intervalId);
        intervalId = setInterval(() => void loadAllBadges(), 30 * 60 * 1000);

        addMessageDecoration("saifcord-team-badges", ({ message }) => {
            const id = message?.author?.id ?? "";
            return Object.values(SaifCordBadges).some(entries => Boolean(entries[id]))
                ? <SaifCordTeamChatBadges userId={id} />
                : null;
        });
    },

    stop() {
        clearInterval(intervalId);
        removeMessageDecoration("saifcord-team-badges");
    },

    isSaifCordBadgeHolder(userId: string) {
        return hasSaifCordTeamBadge(userId);
    },

    getBadges(profile: BadgeUserArgs) {
        if (!profile) return [];
        try {
            return _getBadges(profile);
        } catch (error) {
            logger.error("could not compose profile badges", error);
            return [];
        }
    },

    renderBadgeComponent: ErrorBoundary.wrap((badge: ProfileBadge & BadgeUserArgs) => {
        const Component = badge.component!;
        return <Component {...badge} />;
    }, { noop: true }),

    getBadgeMouseEventHandlers(badge: ProfileBadge & BadgeUserArgs) {
        const handlers = {} as Record<string, (event: React.MouseEvent) => void>;
        if (!badge) return handlers;
        if (badge.onClick) handlers.onClick = event => badge.onClick!(event, badge);
        if (badge.onContextMenu) handlers.onContextMenu = event => badge.onContextMenu!(event, badge);
        return handlers;
    },

    getDonorBadges(userId: string) {
        return DonorBadges[userId]?.map((badge, index) => ({
            id: `vencord_donor_badge_${index}`,
            iconSrc: badge.badge,
            description: badge.tooltip,
            position: BadgePosition.START,
            props: {
                style: {
                    borderRadius: "50%",
                    transform: "scale(0.9)"
                }
            },
            onContextMenu(event: React.MouseEvent, profileBadge: ProfileBadge & BadgeUserArgs) {
                ContextMenuApi.openContextMenu(event, () => <BadgeContextMenu badge={profileBadge} />);
            },
            onClick() {
                return VencordDonorModal();
            }
        } satisfies ProfileBadge));
    },

    getEquicordDonorBadges(_userId: string): ProfileBadge[] {
        return [];
    },

    toolboxActions: {
        async "Refetch Badges"() {
            await loadAllBadges(true);
            Toasts.show({
                id: Toasts.genId(),
                message: t("تمت إعادة جلب الشارات بنجاح!", "Successfully refetched badges!"),
                type: Toasts.Type.SUCCESS
            });
        }
    }
});
