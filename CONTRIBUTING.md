# المساهمة في SaifCord

يسعدنا استقبال إصلاحات الأخطاء وتحسينات التوثيق والترجمة والإضافات.

## قبل إرسال التغيير

1. افتح Issue أو ناقش التغيير الكبير قبل البدء.
2. اجعل التعديل محدداً وواضحاً، ولا تخلط تغييرات غير مرتبطة في Commit واحد.
3. لا ترفع مفاتيح API أو كلمات مرور أو رموز جلسات أو ملفات إعدادات خاصة.
4. لا تحذف إشعارات حقوق النشر أو الرخص من الملفات المشتقة.
5. اذكر ما تغيّر وكيف اختبرته، وأضف صوراً عند الحاجة لتغييرات الواجهة.

## الفحوصات

تأكد من تثبيت الاعتماديات باستخدام ملف القفل، ثم شغّل الفحوصات المناسبة:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm testSaifCord
```

قد تستغرق الفحوصات وقتاً، ويجب توضيح أي فحص لم تتمكن من تشغيله.

## إضافات المجتمع

إضافات المجتمع شيفرة طرف ثالث وتعمل بصلاحيات واجهة Discord. اقرأ [دليل مساهمة إضافات المجتمع](.github/COMMUNITY_PLUGINS_CONTRIBUTING.md) قبل إرسال إضافة.

---

# Contributing in English

Keep changes focused, preserve upstream license notices, never commit secrets, and describe the tests you ran. Run `pnpm test` and `pnpm testSaifCord` where possible. For community plugins, follow the dedicated guide linked above.
