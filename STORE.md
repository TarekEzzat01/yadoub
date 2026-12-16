# ملفات المتجر — يادوب (مسودة)

> مفيش أي حاجة اترفعت. الرفع بوابة إيقاف (EAS submit وApp Store Connect وPlay Console). كل الأرقام هنا تحت `config.ts`، والأسعار الحقيقية بتيجي من المتجر.

## الهوية
| | |
|---|---|
| الاسم | يادوب (Yadoub) |
| Bundle ID / Package | `app.yadoub` |
| التصنيف | Finance |
| السن | حسب استبيان التقييم: غالبًا 4+ على App Store وEveryone على Play، والسياسة بتقول إن التطبيق للبالغين |
| اللغات | العربية (أساسية)، الإنجليزية |
| أقل نسخة | iOS 16.4 / Android 8 (حسب Expo SDK 58) |

## نص المتجر — عربي
**الاسم (30 حرف بالكتير):** يادوب: مصاريفك لوحدها
**العنوان الفرعي (30 حرف بالكتير):** باقي لك كام لحد الراتب؟

**الوصف:**
يادوب بيقولك باقي لك كام لحد الراتب، من غير ما تكتب حاجة.

• مصاريفك بتتسجل لوحدها من رسايل البنك. الرسالة بتتقري على موبايلك وماتطلعش منه.
• تابي وتمارا والبطاقات في لوحة واحدة بإجمالي واحد. القسط اللي اتدفع بيتقفل لوحده، وعمره ما يظهر متأخر.
• تنبيه قبل كل قسط بيوم.
• الشهر بيبدأ يوم ما الراتب ينزل، مش يوم 1.
• التحويل لمصر بيتحسب لوحده، بالريال والجنيه.
• التصنيف بيتعلم منك، والسؤال بيجيلك مرة واحدة بس.

الاشتراك: تجربة 7 أيام ببلاش، وبعدها 29.99 ر.س في الشهر أو 199 ر.س في السنة. الاشتراك بيتجدد لوحده لحد ما تلغيه من إعدادات حسابك في المتجر، قبل نهاية الفترة بـ 24 ساعة على الأقل.
شروط الاستخدام: `[TERMS_URL]` · الخصوصية: `[PRIVACY_URL]`

**الكلمات المفتاحية (100 حرف بالكتير، App Store):**
`مصاريف,ميزانية,راتب,تابي,تمارا,أقساط,بنك,ادخار,حسابات,مصروف,تحويل مصر,مدى`

## Store text — English
**Name:** Yadoub: Spending on autopilot
**Subtitle:** What's left until payday?
**Description:** Yadoub tells you what's left until payday, without typing anything. It logs spending from your bank messages, read on your phone (they never leave it). Tabby, Tamara and cards sit on one honest board: a paid installment closes itself and never shows as late. You get a reminder the day before each installment, your month starts the day your salary lands, and transfers to Egypt show in SAR and EGP. 7-day free trial, then SAR 29.99/month or SAR 199/year. Auto-renews until cancelled in your store account settings at least 24 hours before the period ends.

## الاشتراكات
| Product ID | المدة | السعر | العرض الافتتاحي |
|---|---|---|---|
| `yadoub_pro_monthly` | شهر | 29.99 ر.س | 7 أيام ببلاش |
| `yadoub_pro_yearly` | سنة | 199 ر.س (D-012: ممكن أبل تعرض 199.99 حسب درجات الأسعار) | 7 أيام ببلاش |

- **Subscription group:** "Yadoub"، وفيه المنتجين بنفس المستوى.
- **RevenueCat:** entitlement اسمه `pro`، وoffering واحد `default` فيه `$rc_monthly` و`$rc_annual`.

## ملاحظات للمراجعة (App Review Notes)
```
Yadoub logs spending from bank SMS on iPhone through an Apple Shortcuts automation the user
creates (Settings > onboarding explains each step). The app never reads SMS directly.
Demo / review mode (no Saudi bank SMS needed): start the free trial with a Sandbox account; the
app then shows an example home with a "Start setup" panel. Tap "عندي رمز مراجعة" (I have a review
code) under it, enter YADOUB2026 and tap "ادخل". The example data stays as a working demo. On Home, tap
"Try it: send a test bank message" to watch a message get logged live.
The app only reads bank messages the user forwards via their own Shortcut (iOS) or, on Android,
notifications from the bank apps they selected, after an in-app disclosure. It never moves money.
Video of the Shortcut setup: [LINK].
The subscription page appears right after the welcome screen; use a Sandbox account to start
the 7-day free trial. "Restore purchases", Terms and Privacy are on that page.
Account deletion: Settings > "Delete my account & data" (no login is required to use the app).
```

**Play Console — Notification listener:** لازم إقرار في قسم الصلاحيات الحساسة:
- **الغرض:** قراءة إشعارات تطبيقات البنوك وتابي وتمارا اللي المستخدم اختارها عشان العمليات تتسجل.
- **الحماية:** فيه شاشة إفصاح قبل الطلب، وقايمة تطبيقات مسموحة، والنص مابيطلعش من الجهاز.
- **SMS:** مش مستخدم.

## الصور (Screenshots)
6.9" و6.5" لآيفون، وتليفون لأندرويد. **بيانات خيالية بس.**
1. الرئيسية: "باقي لك" والتسلسل اليومي.
2. "اتسجلت لوحدها" (الإشعار والكارت).
3. "ديوني": تابي وتمارا والبطاقات بإجمالي واحد.
4. سؤال القسط الجديد (الورقة السفلية).
5. التصنيفات مقارنة بالشهر اللي فات.
6. تقويم المدفوعات.

## قبل الرفع (Checklist)
- [ ] `TERMS_URL` و`PRIVACY_URL` صفحات حقيقية.
- [ ] الأيقونة النهائية بدل "Y" المؤقتة.
- [ ] رابط الشورت كات في iCloud (`EXPO_PUBLIC_SHORTCUT_URL`).
- [ ] App Privacy وData safety من `PRIVACY.md`.
- [ ] المنتجات والعرض الافتتاحي متعملين في المتجرين ومربوطين بـ RevenueCat.
- [ ] Build إنتاج اتجرّب على TestFlight / Internal testing على موبايل حقيقي.
