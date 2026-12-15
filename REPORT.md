# يادوب — التقرير النهائي (MVP)

آخر تحديث: 15 ديسمبر 2026 · الريبو: `TarekEzzat01/yadoub` (main)

## 1. المراحل

| المرحلة | اتعمل إيه | اتأكدنا إزاي | الحالة |
|---|---|---|---|
| M0 | SPEC وPLAN وDECISIONS، واختيار Expo SDK 58 | مراجعة | ✅ |
| M1 | المشروع، والـ RTL، والهوية المؤقتة (Y)، وTokens التصميم | تشغيل على الويب + screenshots | ✅ |
| M2 | قراءة الرسايل (8 بنوك + تابي/تمارا)، والتنقية، والتصنيف وقاموس التجار | Jest (47 رسالة خيالية) | ✅ |
| M3 | منطق تابي وتمارا (المطابقة، والسداد بدري، والاسترداد، و"اتدفع؟")، والميزانية | Jest (القسط المدفوع عمره ما يبقى متأخر) | ✅ |
| M4 | الشاشات كلها + المعاينة الحية | Playwright على 390×844 | ✅ |
| M5 | الالتقاط native: App Intent وطابور App Group على iOS، وNotificationListener على Android | `expo prebuild` + Jest للـ allowlist | ✅ الكود · ⚠️ ماتبناش على Xcode/Gradle لسه |
| M6 | Supabase: الجداول وRLS والتخزين و3 دوال، والـ LLM (Haiku 5.5)، والنسخة الاحتياطية المشفرة | `deno check` + اتنشر على المشروع + advisors نضيفة | ✅ (النسخة الاحتياطية مستخبية لـ 1.1) |
| M7 | باقة واحدة + تجربة من المتجر في الإعداد، وصفحة القفل، والإلغاء، والمسح، وقواعد UX-SPEC | Jest + Playwright | ✅ · ⚠️ الشراء الحقيقي محتاج مفاتيح RevenueCat |
| M8 | الإشعارات المحلية، وحالة التسجيل، وPostHog وSentry من غير بيانات شخصية | Jest (planner + scrub) + Playwright | ✅ · ⚠️ الإشعارات الحقيقية على موبايل بس |
| M9 | أسوأ بيانات ممكنة، والإتاحة، وإصلاح RTL، وeas.json، وPRIVACY.md وSTORE.md | screenshots + expo-doctor 20/20 + prebuild | ✅ |

**الاختبارات:** 187 ناجحة (`npm test`). **TypeScript:** نضيف. **expo-doctor:** 20/20.

## 2. التجربة على موبايل حقيقي (بعد أول dev build)

**آيفون**
1. افتح التطبيق. لازم الواجهة تبقى عربي من اليمين للشمال (لو الموبايل إنجليزي، التطبيق بيعمل reload مرة واحدة).
2. الترحيب، بعده صفحة الاشتراك. ابدأ التجربة بحساب Sandbox.
3. اختار البنوك، وبعدها "إعداد الشورت كات".
4. افتح الشورت كات من iCloud، واعمل أوتوميشن: Message ← فيها "ريال" ← Run Immediately.
5. دوس "جرّب" ولازم تظهر "شغّال". حدد يوم الراتب.
6. ابعت لنفسك SMS بنص رسالة بنك خيالية (من `src/core/parser/__fixtures__/messages.ts`)، وافتح التطبيق: العملية لازم تظهر.
7. **ديوني:** اعمل خطة تابي وشوف تنبيه 7 بالليل (للتجربة السريعة غيّر ساعة الموبايل).
8. الإعدادات ← الاشتراك ← "إلغاء أو تغيير": لازم تفتح صفحة الاشتراكات بتاعة أبل.
9. "امسح حسابي وبياناتي": التطبيق يرجع لأول شاشة.

**أندرويد**
1. نفس خطوات الإعداد. في خطوة الصلاحية: إعدادات Notification Access ← فعّل يادوب ← ارجع للتطبيق (لازم يكتشفها لوحده).
2. ابعت إشعار من تطبيق بنك أو تابي/تمارا متسطب. تطبيق مش في القايمة **مايتقريش**.
3. اقفل الصلاحية من الإعدادات وارجع للتطبيق: لازم يظهر بانر "الصلاحية اتشالت".
4. "Back Tap" مش موجود على أندرويد، والإضافة السريعة من زرار +.

## 3. الحسابات والمفاتيح (إنت اللي تحطها، ومتبعتهاش في الشات)

| الحاجة | تتعمل فين | المتغير / المكان |
|---|---|---|
| Supabase URL + publishable key | Dashboard ← Settings ← API | `.env`: `EXPO_PUBLIC_SUPABASE_URL` و`EXPO_PUBLIC_SUPABASE_ANON_KEY` (الـ URL: `https://aqotbzazitzygmrjrujt.supabase.co`) |
| تفعيل الدخول المجهول | Supabase ← Authentication ← Sign In / Providers ← Allow anonymous sign-ins | — |
| مفتاح Anthropic | console.anthropic.com | Supabase ← Edge Functions ← Secrets: `ANTHROPIC_API_KEY` |
| حد الـ LLM اليومي (اختياري) | — | Supabase Secrets: `LLM_DAILY_LIMIT` (الافتراضي 50) |
| RevenueCat | app.revenuecat.com: مشروع، وentitlement `pro`، وoffering فيه شهري وسنوي | `.env`: `EXPO_PUBLIC_REVENUECAT_IOS_KEY` و`EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` |
| Webhook الخاص بـ RevenueCat | RevenueCat ← Integrations ← Webhooks ← URL: `…/functions/v1/revenuecat-webhook`، Authorization: `Bearer <سر>` | نفس السر في Supabase Secrets: `REVENUECAT_WEBHOOK_SECRET` |
| PostHog (EU) | eu.posthog.com | `.env`: `EXPO_PUBLIC_POSTHOG_KEY` |
| Sentry | sentry.io | `.env`: `EXPO_PUBLIC_SENTRY_DSN` (ورفع الـ source maps هيتظبط مع EAS) |
| Apple Developer | developer.apple.com | App ID `app.yadoub` + App Group `group.app.yadoub` + المنتجين بعرض 7 أيام |
| Google Play | play.google.com/console | Package `app.yadoub` + المنتجين بعرض 7 أيام + إقرار Notification Listener |
| Expo / EAS | expo.dev | `npx eas-cli init` (هيضيف projectId) و`eas update:configure`، والمتغيرات في EAS Environment (development/preview/production) |
| رابط الشورت كات | iCloud | `.env`: `EXPO_PUBLIC_SHORTCUT_URL` |
| صفحات الشروط والخصوصية | موقع | `src/config.ts`: `TERMS_URL` و`PRIVACY_URL` |

## 4. أوامر التشغيل

```bash
npm install
npm test                       # Jest (187)
npx tsc --noEmit               # الأنواع
EXPO_PUBLIC_DEMO=1 npx expo start --web     # معاينة ببيانات خيالية (‎?stress=1 أو ‎?empty=1 لاختبار الشكل)
node scripts/build-preview.mjs              # ملف HTML واحد للمعاينة

# بعد ما الحسابات تتعمل (بوابة إيقاف):
npx eas-cli build --profile development -p ios       # dev build لموبايل حقيقي
npx eas-cli build --profile development -p android
npx eas-cli build --profile production               # للمتاجر
```

## 5. مخاطر مفتوحة

1. **الكود native ماتبناش لسه.** Swift (App Intents وApp Group) وKotlin (NotificationListener) اتكتبوا واتولّدوا بـ prebuild، بس ماتبنوش على Xcode/Gradle. أول EAS build ممكن يطلّع أخطاء compile.
2. **الشورت كات على iOS:** بيعتمد إن المستخدم يعمل أوتوميشن بنفسه، وأبل ممكن ترجّع "Ask Before Running" بعد تحديث. شاشة حالة التسجيل وتنبيه الـ 3 أيام بيقللوا الخطر ده بس مابيلغوهوش.
3. **قوالب رسايل البنوك** اتكتبت على رسايل خيالية، ولازم تتظبط على رسايل حقيقية من كل بنك (بعد التنقية).
4. **سعر السنوي على أبل:** 199 ممكن يبقى 199.99 حسب درجات الأسعار (D-012). الصفحة بتعرض سعر المتجر.
5. **Hard paywall في أول الإعداد** هيقلل اللي بيكمّلوا مقارنة بـ "القيمة الأول" (قرار المنتج، تعديل 1.2).
6. **النسخة الاحتياطية للجهاز:** على أندرويد قفلنا `allowBackup`. على آيفون، نسخة iCloud للجهاز ممكن تشمل قاعدة البيانات، ودي نسخة المستخدم نفسه بس مش مشفّرة من طرفنا. ممكن نستثني الملف من النسخة لاحقًا بكود native.
7. **إشعار "اتسجلت" والتطبيق مقفول (N1):** محتاج Swift/Kotlin، ومؤجل.
8. **التصميم:** الألوان الحالية لسه أخضر. قرار "الأبيض أساسي والبرتقالي ثانوي" هيتركب لما شات UI & UX يسلّم الـ tokens والـ components.
9. **قانوني:** PRIVACY.md مسودة، ولازم مراجعة قانونية (PDPL ونقل البيانات برا المملكة لـ Supabase لندن وAnthropic).
10. **Supabase في لندن** مش فرانكفورت (D-022).
