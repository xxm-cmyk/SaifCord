<div align="center">

# SaifCord

**SC_- · Founded by Saif**

### عميل ديسكورد مُعدّل بواجهة عربية وتجربة قابلة للتخصيص

**مشروع مستقل مبني على Equicord، المشتق من Vencord.**

[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)

</div>

---

## عن المشروع

SaifCord هو فرع مستقل يهدف إلى تقديم تجربة ديسكورد عربية، مع دعم اتجاه الكتابة من اليمين إلى اليسار وإضافات قابلة للتخصيص.

المشروع ما زال قيد التطوير. وجود الملفات في المستودع لا يعني أن كل ميزة أو أداة تثبيت جاهزة للاستخدام؛ سيتم توثيق الميزات بعد اختبارها.

## البناء من المصدر

المتطلبات الأساسية:
- Node.js 22 أو أحدث
- pnpm بالإصدار المحدد في package.json
- Git

~~~bash
git clone https://github.com/xxm-cmyk/SaifCord.git
cd SaifCord
pnpm install --frozen-lockfile
pnpm build
~~~

أوامر التطوير والفحص متاحة في package.json. لا تشغّل أوامر الحقن أو الإزالة قبل قراءة تعليماتها وفهم طريقة النسخ الاحتياطي والاستعادة.

## الإصدارات الرسمية

تُنشر الإصدارات الجاهزة عبر تبويب [GitHub Releases](https://github.com/xxm-cmyk/SaifCord/releases). لإنشاء إصدار جديد، حدّث رقم version في package.json، وادفع التغييرات إلى main، ثم شغّل workflow باسم **SaifCord Release** يدوياً من تبويب Actions على فرع main. ينفّذ workflow الفحوصات والبناء ثم ينشئ الوسم vX.Y.Z ويرفع ملفات الإصدار ومثبّت Windows.

إذا كانت صفحة Releases فارغة، فهذا يعني أنه لم يُنشر إصدار رسمي بعد. ملفات المصدر وحدها ليست ملف تثبيت جاهزاً.

## الحقوق والمصادر

SaifCord مشروع مشتق؛ يحتفظ بإشعارات الحقوق والتراخيص والإسناد للمشاريع والمساهمين الأصليين. راجع:
- NOTICE.md لسلسلة المشروع وإرشادات الإسناد الحالية.
- TRADEMARK.md لسياسة اسم وهوية SaifCord.
- UPSTREAM_NOTICE.md وUPSTREAM_TRADEMARK.md لحفظ إشعارات Esharq السابقة حيث تنطبق على الملفات المشتقة.
- LICENSE لشروط GPL-3.0-or-later.
- PRIVACY_POLICY.md لمعلومات الخصوصية والاتصالات الخارجية.

المحرك الأساسي مبني على [Equicord](https://github.com/Equicord/Equicord)، المبني بدوره على [Vencord](https://github.com/Vendicated/Vencord).

## تنبيه

SaifCord تعديل غير رسمي لعميل Discord، وليس تابعًا إلى Discord Inc. تعديلات العميل تتعارض مع شروط خدمة Discord وقد تؤدي إلى إجراءات على الحساب. استخدمه على مسؤوليتك.