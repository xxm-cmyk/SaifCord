/*
 * SaifCord Arabic style variants
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * Curated Saudi-Gulf UI phrasing. Keys are the formal Arabic strings already
 * used by SaifCord/Discord; unmatched strings deliberately remain in Fusha.
 * Additions must preserve the original meaning and placeholders.
 */
const SAUDI_ARABIC: Readonly<Record<string, string>> = {
    "الإضافات": "البلوقنز",
    "إضافة": "بلوقن",
    "الإضافة": "البلوقن",
    "إعدادات الإضافات": "إعدادات البلوقنز",
    "وصف الإضافة": "وصف البلوقن",
    "الثيمات": "الثيمات",
    "السمة": "الثيم",
    "السمات": "الثيمات",
    "حدث خطأ": "صار خطأ",
    "حدث خطأ غير متوقع": "صار خطأ غير متوقع",
    "لم يتم العثور على نتائج": "ما لقينا نتائج",
    "لم يتم العثور على أي نتائج": "ما لقينا أي نتائج",
    "يرجى المحاولة مرة أخرى": "جرّب مرة ثانية",
    "حاول مرة أخرى": "جرّب مرة ثانية",
    "إعادة المحاولة": "جرّب مرة ثانية",
    "الرجاء الانتظار": "انتظر شوي",
    "جارٍ التحميل...": "جاري التحميل...",
    "جارٍ التحميل": "جاري التحميل",
    "تم الحفظ": "انحفظ",
    "لم يتم الحفظ": "ما انحفظ",
    "يمكنك": "تقدر",
    "لا يمكنك": "ما تقدر",
    "تعذّر تحميل البيانات": "ما قدرنا نحمّل البيانات",
    "تعذّر الاتصال بالخادم": "ما قدرنا نتصل بالخادم",
    "هل أنت متأكد؟": "متأكد؟",
    "إلغاء": "إلغاء",
    "حفظ التغييرات": "حفظ التغييرات",
    "العودة": "رجوع",
    "التالي": "التالي",
    "السابق": "اللي قبله",
    "تم التفعيل": "تم التفعيل",
    "تم التعطيل": "تم التعطيل",
    "لم يتم التفعيل": "ما تفعل",
    "لم يتم التعطيل": "ما تعطل",
    "التحديثات": "التحديثات",
    "لا توجد تحديثات جديدة": "ما فيه تحديثات جديدة",
    "لا توجد نتائج": "ما فيه نتائج",
    "لا يوجد شيء هنا": "ما فيه شيء هنا",
    "يرجى إدخال قيمة": "اكتب قيمة",
    "الرجاء إدخال قيمة": "اكتب قيمة",
    "اسم المستخدم": "اسم المستخدم",
    "كلمة المرور": "كلمة المرور"
};

/** Exact phrase lookup avoids risky word-by-word substitutions and broken grammar. */
export function toSaudiArabic(text: string): string {
    return SAUDI_ARABIC[text] ?? text;
}

/** Translate only visible text nodes in Discord's structured message parts. */
export function toSaudiMessageParts(parts: readonly unknown[]): unknown[] {
    return parts.map(part => {
        if (typeof part === "string") return toSaudiArabic(part);
        if (!Array.isArray(part) || part.length === 0) return part;

        const kind = part[0];
        if (kind === 5 || kind === 6) {
            const branches = part[2] as Record<string, readonly unknown[]>;
            return [...part.slice(0, 2), Object.fromEntries(
                Object.entries(branches).map(([key, value]) => [key, toSaudiMessageParts(value)])
            ), ...part.slice(3)];
        }
        if (kind === 8) {
            return [...part.slice(0, 2), toSaudiMessageParts(part[2] as readonly unknown[]),
                ...(part[3] ? [toSaudiMessageParts(part[3] as readonly unknown[])] : [])];
        }
        return part;
    });
}
