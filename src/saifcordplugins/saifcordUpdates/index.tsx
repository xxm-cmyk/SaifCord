/*
 * SaifCord — public announcements tab
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import * as DataStore from "@api/DataStore";
import { BackupRestoreIcon } from "@components/Icons";
import { t } from "@utils/esharqI18n";
import definePlugin from "@utils/types";
import { createRoot, useEffect, useState } from "@webpack/common";

interface Announcement {
    id: string;
    title: string;
    description: string;
    date: string;
    category?: string;
}

interface AnnouncementResponse {
    announcements?: unknown;
}

const FEED_URL = "https://raw.githubusercontent.com/xxm-cmyk/SaifCord/main/saifcord-updates.json";
const NOTIFIED_ANNOUNCEMENTS_KEY = "saifcord-notified-announcements";
const TAB_SELECTOR = 'a[data-list-item-id$="___saifcord-updates"]';

function isAnnouncement(value: unknown): value is Announcement {
    if (typeof value !== "object" || value === null) return false;

    const item = value as Record<string, unknown>;
    return typeof item.id === "string"
        && typeof item.title === "string"
        && typeof item.description === "string"
        && typeof item.date === "string"
        && (item.category === undefined || typeof item.category === "string");
}

function UpdatesPage({ onClose }: { onClose: () => void; }) {
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadAnnouncements() {
            setStatus("loading");

            try {
                const response = await fetch(FEED_URL, {
                    cache: "no-store",
                    signal: controller.signal
                });

                if (!response.ok) throw new Error(`Feed request failed: ${response.status}`);

                const payload = await response.json() as AnnouncementResponse;
                if (!Array.isArray(payload.announcements)) {
                    throw new Error("Invalid announcements feed");
                }

                const validAnnouncements = payload.announcements.filter(isAnnouncement);
                setAnnouncements(validAnnouncements);
                setStatus("loaded");

                // Deliver new public announcements through SaifCord's in-app
                // notification system. These are also stored in its notification log.
                const knownIds = await DataStore.get(NOTIFIED_ANNOUNCEMENTS_KEY) as string[] | undefined;
                const known = new Set(Array.isArray(knownIds) ? knownIds : []);
                const unseen = validAnnouncements.filter(item => !known.has(item.id));

                // On first launch, announce only the newest item to avoid flooding
                // a fresh install with the entire historical feed.
                const toNotify = knownIds === undefined ? unseen.slice(0, 1) : unseen;
                for (const item of toNotify) {
                    await showNotification({
                        title: item.title,
                        body: item.description.length > 220 ? `${item.description.slice(0, 217)}…` : item.description,
                        onClick: openUpdates
                    });
                }

                await DataStore.set(
                    NOTIFIED_ANNOUNCEMENTS_KEY,
                    validAnnouncements.map(item => item.id)
                );
            } catch {
                if (!controller.signal.aborted) setStatus("error");
            }
        }

        void loadAnnouncements();
        return () => controller.abort();
    }, [retry]);

    return (
        <main style={{ position: "fixed", inset: 0, zIndex: 1000, overflowY: "auto", background: "var(--background-primary)", color: "var(--text-normal)" }}>
            <div style={{ maxWidth: 960, margin: "0 auto", padding: "32px 24px 48px" }}>
                <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: 12, background: "var(--background-secondary)", color: "var(--text-brand)" }}>
                            <BackupRestoreIcon width={24} height={24} />
                        </div>
                        <div>
                            <h1 style={{ margin: 0, color: "var(--header-primary)", fontSize: 24, fontWeight: 800 }}>{t("التحديثات", "Updates")}</h1>
                            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t("آخر أخبار وإعلانات SaifCord", "SaifCord news and announcements")}</div>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} style={{ border: 0, borderRadius: 8, padding: "9px 14px", background: "var(--background-secondary)", color: "var(--text-normal)", cursor: "pointer", fontWeight: 600 }}>
                        {t("العودة", "Back")}
                    </button>
                </header>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14, padding: 16, borderRadius: 12, background: "var(--background-secondary)" }}>
                    <div style={{ display: "grid", placeItems: "center", width: 44, height: 44, flexShrink: 0, borderRadius: 12, background: "var(--background-tertiary)", color: "var(--text-brand)" }}>
                        <BackupRestoreIcon width={24} height={24} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <div style={{ color: "var(--header-primary)", fontSize: 18, fontWeight: 700 }}>
                            {t("آخر أخبار SaifCord", "What's new in SaifCord")}
                        </div>
                        <div style={{ color: "var(--text-muted)", fontSize: 13, lineHeight: 1.5 }}>
                            {t("هنا تلقى الإعلانات العامة والميزات الجديدة والتغييرات المهمة.", "Public announcements, new features, and important changes appear here.")}
                        </div>
                    </div>
                </div>

                {status === "loading" && (
                    <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)" }}>
                        {t("جاري تحميل التحديثات...", "Loading updates...")}
                    </div>
                )}

                {status === "error" && (
                    <div style={{ padding: 20, borderRadius: 10, background: "var(--background-secondary)", textAlign: "center" }}>
                        <div style={{ color: "var(--header-primary)", fontWeight: 600, marginBottom: 6 }}>
                            {t("ما قدرنا نحمّل التحديثات", "Couldn't load updates")}
                        </div>
                        <div style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 14 }}>
                            {t("تأكد من اتصالك بالإنترنت وجرّب مرة ثانية.", "Check your internet connection and try again.")}
                        </div>
                        <button
                            type="button"
                            onClick={() => setRetry(value => value + 1)}
                            style={{ border: 0, borderRadius: 6, padding: "8px 14px", background: "var(--button-secondary-background)", color: "var(--text-normal)", cursor: "pointer", fontWeight: 600 }}
                        >
                            {t("إعادة المحاولة", "Try again")}
                        </button>
                    </div>
                )}

                {status === "loaded" && announcements.length === 0 && (
                    <div style={{ padding: 28, borderRadius: 10, background: "var(--background-secondary)", textAlign: "center" }}>
                        <div style={{ color: "var(--header-primary)", fontWeight: 600, marginBottom: 6 }}>
                            {t("ما فيه إعلانات جديدة حاليًا", "No new announcements yet")}
                        </div>
                        <div style={{ color: "var(--text-muted)", fontSize: 13, lineHeight: 1.5 }}>
                            {t("إذا نزلنا ميزة جديدة أو إعلان عام، بتلقاه هنا. التفاصيل التقنية بتبقى في سيرفر SaifCord.", "When a new feature or public announcement is released, you'll find it here. Technical release details will stay in the SaifCord server.")}
                        </div>
                    </div>
                )}

                {status === "loaded" && announcements.map(item => (
                    <article key={item.id} style={{ padding: 16, borderRadius: 10, background: "var(--background-secondary)", border: "1px solid var(--border-subtle)" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                            <div style={{ color: "var(--header-primary)", fontSize: 16, fontWeight: 700 }}>{item.title}</div>
                            {item.category && (
                                <span style={{ flexShrink: 0, padding: "3px 8px", borderRadius: 999, background: "var(--background-tertiary)", color: "var(--text-muted)", fontSize: 11 }}>
                                    {item.category}
                                </span>
                            )}
                        </div>
                        <div style={{ color: "var(--text-normal)", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{item.description}</div>
                        <div style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 12 }}>{item.date}</div>
                    </article>
                ))}
                </div>
            </div>
        </main>
    );
}

let updatesPageRoot: ReturnType<typeof createRoot> | undefined;
let updatesPageHost: HTMLDivElement | undefined;

function closeUpdates(): void {
    updatesPageRoot?.unmount();
    updatesPageRoot = undefined;
    updatesPageHost?.remove();
    updatesPageHost = undefined;
}

function openUpdates(): void {
    if (updatesPageHost?.isConnected) return;
    updatesPageHost = document.createElement("div");
    updatesPageHost.id = "saifcord-updates-page";
    document.body.appendChild(updatesPageHost);
    updatesPageRoot = createRoot(updatesPageHost);
    updatesPageRoot.render(<UpdatesPage onClose={closeUpdates} />);
}

const mountedRoots = new Map<HTMLElement, { unmount(): void; }>();

const HOME_TAB_SELECTORS = [
    'a[data-list-item-id$="___friends"]',
    'a[data-list-item-id$="___nitro"]',
    'a[data-list-item-id$="___shop"]',
    'a[data-list-item-id$="___quests"]'
];

function getTabItem(anchor: HTMLAnchorElement): HTMLElement {
    return anchor.closest<HTMLElement>('li, [class*="listItem"], [role="listitem"]') ?? anchor.parentElement ?? anchor;
}

function cleanupRemovedTabs(): void {
    for (const [element, root] of mountedRoots) {
        if (!element.isConnected) {
            root.unmount();
            mountedRoots.delete(element);
        }
    }
}

function replaceTabText(tab: HTMLAnchorElement, label: string): void {
    // Discord's navigation markup can change between builds. Do not depend on
    // the cloned template containing a visible text node: create our own label.
    const walker = document.createTreeWalker(tab, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.nodeValue?.trim()) node.nodeValue = "";
    }

    let labelElement = tab.querySelector<HTMLElement>("[data-saifcord-updates-label]");
    if (!labelElement) {
        labelElement = document.createElement("span");
        labelElement.dataset.saifcordUpdatesLabel = "true";
        labelElement.style.cssText = [
            "display: block",
            "visibility: visible",
            "opacity: 1",
            "height: auto",
            "max-height: none",
            "overflow: visible",
            "color: var(--interactive-text-default, var(--text-normal))",
            "font-size: 12px",
            "font-weight: 600",
            "line-height: 16px",
            "text-align: center",
            "white-space: nowrap",
            "user-select: none",
            "pointer-events: none"
        ].join(";");
        tab.appendChild(labelElement);
    }

    labelElement.textContent = label;
}

function createUpdatesTab(templateAnchor: HTMLAnchorElement): HTMLElement {
    const templateItem = getTabItem(templateAnchor);
    const item = templateItem.cloneNode(true) as HTMLElement;
    const tab = item.matches("a") ? item as HTMLAnchorElement : item.querySelector<HTMLAnchorElement>("a");

    if (!tab) return item;

    const label = t("التحديثات", "Updates");

    item.id = "saifcord-updates-list-item";
    tab.id = "saifcord-updates-tab";
    tab.href = "#saifcord-updates";
    tab.setAttribute("data-list-item-id", "private-channels-0___saifcord-updates");
    tab.setAttribute("data-testid", "saifcord-updates-tab");
    tab.setAttribute("aria-label", label);
    tab.setAttribute("title", label);
    tab.style.cursor = "pointer";
    tab.removeAttribute("aria-current");
    tab.removeAttribute("aria-describedby");

    for (const element of [item, ...Array.from(item.querySelectorAll<HTMLElement>("*"))]) {
        element.removeAttribute("aria-current");
        element.classList.remove(...Array.from(element.classList).filter(name => /selected|active/i.test(name)));
    }

    replaceTabText(tab, label);

    const oldIcon = tab.querySelector("svg");
    if (oldIcon) {
        const iconHost = document.createElement("span");
        iconHost.className = oldIcon.getAttribute("class") ?? "";
        oldIcon.replaceWith(iconHost);

        const root = createRoot(iconHost);
        root.render(<BackupRestoreIcon width={20} height={20} />);
        mountedRoots.set(item, root);
    }

    tab.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        openUpdates();
    }, true);

    return item;
}

function ensureUpdatesTab(): void {
    if (document.querySelector('a[data-list-item-id$="___saifcord-updates"]')) return;

    const anchors = HOME_TAB_SELECTORS
        .map(selector => document.querySelector<HTMLAnchorElement>(selector))
        .filter((anchor): anchor is HTMLAnchorElement => anchor !== null);

    const friendsAnchor = anchors.find(anchor => anchor.matches(HOME_TAB_SELECTORS[0]));
    if (!friendsAnchor) return;

    const friendsItem = getTabItem(friendsAnchor);
    const parent = friendsItem.parentElement;
    if (!parent) return;

    // Insert as a sibling list item after the existing Home tabs, never inside Quests/Nitro.
    const siblingItems = anchors
        .map(getTabItem)
        .filter(item => item.parentElement === parent);

    const lastExistingItem = siblingItems.reduce((last, item) =>
        last.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING ? item : last
    , friendsItem);

    const previousTab = lastExistingItem.querySelector<HTMLAnchorElement>("a") ?? friendsAnchor;
    const tabItem = createUpdatesTab(previousTab);
    parent.insertBefore(tabItem, lastExistingItem.nextSibling);
}

let observer: MutationObserver | undefined;

export default definePlugin({
    name: "SaifCordUpdates",
    description: "Adds a public SaifCord announcements tab to Discord's home navigation.",
    authors: [{ name: "SaifCord", id: 0n }],
    tags: ["Utility", "Appearance"],
    enabledByDefault: true,

    start() {
        if (!document.documentElement) return;

        ensureUpdatesTab();
        observer = new MutationObserver(() => {
            cleanupRemovedTabs();
            ensureUpdatesTab();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
    },

    stop() {
        closeUpdates();
        observer?.disconnect();
        observer = undefined;

        const tab = document.querySelector<HTMLAnchorElement>(TAB_SELECTOR);
        if (tab) {
            const item = getTabItem(tab);
            mountedRoots.get(item)?.unmount();
            mountedRoots.delete(item);
            item.remove();
        }

        for (const [element, root] of mountedRoots) {
            root.unmount();
            mountedRoots.delete(element);
        }
    }
});
