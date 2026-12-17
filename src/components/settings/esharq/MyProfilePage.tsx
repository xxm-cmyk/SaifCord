/*
 * SaifCord local profile and badge preferences.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./myProfile.css";

import { isPluginEnabled } from "@api/PluginManager";
import { FormSwitch } from "@components/FormSwitch";
import {
    getIdentity, isFakeProfileOn, isIdentityLoaded, isValidCreatedAt, type LocalIdentity,
    onIdentityChange, setFakeProfile, setIdentityField
} from "@saifcordplugins/myBadges/localIdentity";
import {
    clearOfficial, isOfficialLoaded, isOfficialOn, OFFICIAL_BADGES, OFFICIAL_GROUPS,
    type OfficialGroup, onOfficialChange, selectedOfficialBadges, toggleOfficial
} from "@saifcordplugins/myBadges/officialBadges";
import { t } from "@utils/esharqI18n";
import { useEffect, useMemo, useReducer, UserStore } from "@webpack/common";

import { Card, NoticeStrip } from "./Card";
import { stagger } from "./motion";

/**
 * هويّة محليّة واختيارات شارات محليّة فقط.
 *
 * لا تتصل هذه الصفحة ببوت خارجي أو خدمة شارات مستضافة، ولا تطلب روابط موقّعة.
 * شارات SaifCord التي تمنحها المنظومة تظهر تلقائياً عبر BadgeAPI، أمّا شاراتك
 * الشخصية فتُدار من إضافة MyBadges وتبقى على جهازك.
 */

function LocalIdentityFields({ real }: { real: { name: string; tag: string; }; }) {
    const [, bump] = useReducer((n: number) => n + 1, 0);
    useEffect(() => onIdentityChange(bump), []);
    const identity = getIdentity();

    const field = (
        key: keyof LocalIdentity,
        label: string,
        placeholder: string,
        invalid?: boolean
    ) => (
        <label className="esharq-mp-field">
            <span className="esharq-mp-field-label">{label}</span>
            <input
                className={"esharq-mp-input" + (invalid ? " bad" : "")}
                type="text"
                value={identity[key] ?? ""}
                placeholder={placeholder}
                spellCheck={false}
                onChange={event => setIdentityField(key, event.currentTarget.value)}
            />
        </label>
    );

    const dateBad = !!identity.createdAt && !isValidCreatedAt(identity.createdAt);

    return (
        <>
            <div className="esharq-mp-fields">
                {field("displayName", t("الاسم المعروض", "Display name"), real.name)}
                {field("username", t("اسم المستخدم", "Username"), real.tag)}
                {field("createdAt", t("تاريخ إنشاء الحساب", "Account created"), "2015-05-13", dateBad)}
            </div>
            {dateBad && (
                <NoticeStrip tone="danger">
                    {t("التاريخ بصيغة YYYY-MM-DD ولا يكون في المستقبل.",
                        "Use YYYY-MM-DD, and not a date in the future.")}
                </NoticeStrip>
            )}
        </>
    );
}

function OfficialBadgePicker() {
    const [group, setGroup] = useReducer((_old: OfficialGroup, next: OfficialGroup) => next, "nitro");
    const [, bump] = useReducer((n: number) => n + 1, 0);
    useEffect(() => onOfficialChange(bump), []);

    const items = useMemo(() => OFFICIAL_BADGES.filter(badge => badge.group === group), [group]);
    const chosen = selectedOfficialBadges().length;

    return (
        <>
            <div className="esharq-mp-tabs">
                {OFFICIAL_GROUPS.map(item => (
                    <button
                        key={item.key}
                        type="button"
                        className={"esharq-mp-tab" + (group === item.key ? " on" : "")}
                        aria-pressed={group === item.key}
                        onClick={() => setGroup(item.key)}
                    >
                        {t(item.ar, item.en)}
                    </button>
                ))}
                {chosen > 0 && (
                    <button type="button" className="esharq-mp-tab" onClick={clearOfficial}>
                        {t("إلغاء الكلّ", "Clear all")}
                    </button>
                )}
            </div>

            <div className="esharq-mp-grid">
                {items.map((badge, index) => {
                    const selected = isOfficialOn(badge.id);
                    return (
                        <button
                            key={badge.id}
                            type="button"
                            className={"esharq-mp-badge esharq-mp-pick esharq-rise" + (selected ? " on" : "")}
                            style={stagger(index, 8)}
                            aria-pressed={selected}
                            onClick={() => toggleOfficial(badge.id)}
                        >
                            <div className="esharq-mp-badge-art">
                                <img src={badge.icon} alt="" width={32} height={32} loading="lazy" />
                            </div>
                            <span className="esharq-mp-pick-name">{t(badge.ar, badge.en)}</span>
                        </button>
                    );
                })}
            </div>
        </>
    );
}

export function MyProfilePage() {
    const [, bump] = useReducer((n: number) => n + 1, 0);
    const myBadgesEnabled = isPluginEnabled("MyBadges");
    const identityLoaded = isIdentityLoaded();
    const officialLoaded = isOfficialLoaded();

    useEffect(() => {
        const offBadges = onOfficialChange(bump);
        const offIdentity = onIdentityChange(bump);

        // Storage reads may finish between the first render and effect setup.
        if (isIdentityLoaded() !== identityLoaded || isOfficialLoaded() !== officialLoaded)
            bump();

        return () => {
            offBadges();
            offIdentity();
        };
    }, []);

    const identityReady = myBadgesEnabled && identityLoaded;
    const officialReady = myBadgesEnabled && officialLoaded;
    const officialCount = selectedOfficialBadges().length;
    const fakeProfileOn = identityReady && isFakeProfileOn();

    const me = useMemo(() => {
        try { return UserStore.getCurrentUser(); } catch { return null; }
    }, []);

    if (me == null) {
        return <NoticeStrip tone="danger">{t("لم أتمكّن من قراءة حسابك.", "I couldn't read your account.")}</NoticeStrip>;
    }

    const avatar = me.getAvatarURL?.(undefined, 128) ?? "";

    return (
        <>
            <Card
                index={0}
                title={t("ملفّك الشخصيّ", "Your profile")}
                subtitle={t("كما يظهر داخل SaifCord.", "As it appears inside SaifCord.")}
                badge="SaifCord"
                badgeTone="info"
            >
                <div className="esharq-mp-head">
                    {avatar !== "" && <img className="esharq-mp-avatar" src={avatar} alt="" width={72} height={72} />}
                    <div className="esharq-mp-who">
                        <div className="esharq-mp-name">{me.globalName ?? me.username}</div>
                        <div className="esharq-mp-tag">@{me.username}</div>
                    </div>
                </div>
            </Card>

            <Card
                index={1}
                title={t("ملفّك الشخصيّ المحلّي", "Your local profile")}
                subtitle={t(
                    "اسمٌ وتاريخُ إنشاءٍ تراهما أنت وحدك داخل العميل. عند إطفاء المفتاح يعود كلّ شيء إلى بيانات حسابك الحقيقية.",
                    "A name and creation date only you see inside the client. Turning the switch off restores your real account details."
                )}
                badge={!identityReady ? t("غير متاح", "Unavailable") : fakeProfileOn ? t("مُفعَّل", "On") : t("مُطفأ", "Off")}
                badgeTone={!identityReady ? "warn" : fakeProfileOn ? "ok" : "info"}
            >
                {!identityReady ? (
                    <NoticeStrip tone="danger">
                        {!myBadgesEnabled
                            ? t("إضافة MyBadges مُطفأة. فعّلها لتقرأ هويّتك المحفوظة وتديرها. أخفينا الحقول حتى لا تُكتب بيانات فارغة فوق المحفوظ.",
                                "The MyBadges plugin is off. Enable it to load and manage your saved identity. The fields are hidden to prevent blank values overwriting saved data.")
                            : t("لم تُقرأ هويّتك المحفوظة بعد. لن نكتب فوق بيانات لا نستطيع قراءتها.",
                                "Your saved identity has not loaded yet. We will not overwrite data we cannot read.")}
                    </NoticeStrip>
                ) : (
                    <>
                        <FormSwitch
                            value={fakeProfileOn}
                            onChange={(value: boolean) => setFakeProfile(value)}
                            title={t("فعّل الملف الشخصيّ المحلّي", "Enable local profile")}
                            description={t(
                                "عند الإطفاء يعود اسمك وتاريخ إنشائك الحقيقيان وتختفي اختيارات الشارات الرسمية.",
                                "When off, your real name and creation date return, and your selected official badge visuals are hidden."
                            )}
                        />
                        <div className={fakeProfileOn ? "" : "esharq-mp-dimmed"}>
                            <LocalIdentityFields real={{ name: me.globalName ?? me.username, tag: me.username }} />
                        </div>
                    </>
                )}
            </Card>

            <Card
                index={2}
                title={t("شارات ديسكورد الرسمية", "Official Discord badges")}
                subtitle={t(
                    "اختيارات شكلية محلية على ملفّك أنت فقط. لا تُرسل إلى ديسكورد ولا تغيّر حالة حسابك.",
                    "Local visual choices on your profile only. They are not sent to Discord and do not change your account state."
                )}
                badge={!officialReady ? t("غير متاح", "Unavailable") : officialCount > 0 ? String(officialCount) : t("محلّية", "Local")}
                badgeTone={!officialReady ? "warn" : officialCount > 0 ? "ok" : "info"}
            >
                {!officialReady ? (
                    <NoticeStrip tone="danger">
                        {!myBadgesEnabled
                            ? t("فعّل إضافة MyBadges لقراءة اختياراتك المحفوظة وإدارتها.",
                                "Enable MyBadges to load and manage your saved selections.")
                            : t("لم تُقرأ اختياراتك المحفوظة بعد. لن نكتب فوقها قبل اكتمال القراءة.",
                                "Your saved selections have not loaded yet. They will not be overwritten before loading completes.")}
                    </NoticeStrip>
                ) : <OfficialBadgePicker />}
            </Card>

            <Card
                index={3}
                title={t("شاراتك المخصّصة", "Your custom badges")}
                subtitle={t("إدارة محلية بلا بوت أو خدمة خارجية.", "Local management without a bot or external badge service.")}
                badge={t("MyBadges", "MyBadges")}
                badgeTone="info"
            >
                <NoticeStrip>
                    {t(
                        "أضف شاراتك الشخصية من إعدادات إضافة MyBadges. تُخزَّن على جهازك ولا يراها غيرك. أمّا شارات فريق SaifCord فتُمنح تلقائياً حسب الاستحقاق.",
                        "Add your personal badges in the MyBadges plugin settings. They are stored on your device and only you can see them. SaifCord team badges are granted automatically based on eligibility."
                    )}
                </NoticeStrip>
                {!myBadgesEnabled && (
                    <NoticeStrip tone="info">
                        {t("فعّل MyBadges من قائمة الإضافات لإظهار مدير الشارات الشخصية.", "Enable MyBadges in the Plugins list to open your personal badge manager.")}
                    </NoticeStrip>
                )}
            </Card>
        </>
    );
}
