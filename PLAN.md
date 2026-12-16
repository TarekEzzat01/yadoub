# يادوب — PLAN

> التحقق الافتراضي لكل مرحلة: `npm test` أخضر + `npx tsc --noEmit` نضيف. الـ Native مش بيتجرب غير على جهاز حقيقي.
> Skills: العشرة اتثبتوا. من M2 وطالع بشتغل بيهم.

## M0 — الأساس
- [x] قراءة المصادر الـ 3 (الموك أب، الستاك، تحليل Say)
- [x] فولدر المشروع + `git init` (`/home/user/yadoub`، مش Downloads)
- [x] التأكد من النسخ: Expo SDK 58.1.3 (59 لسه next)، expo-app-intents 0.5.22/0.6.1 (alpha)
- [x] SPEC.md / PLAN.md / DECISIONS.md
- [x] تثبيت الـ Skills العشرة (`~/.agents/skills`، symlink لـ Claude Code)
**تحقق:** الملفات موجودة + commit.

## M1 — الهيكل والهوية
Skills: expo-router, expo-design-system, ui-ux-pro-max, vercel-react-native-skills
- [x] Expo Router (`src/app`)، typed routes، tabs (formSheet لسه)
- [x] i18n (ar/en) + RTL (`I18nManager.forceRTL` + `expo-localization`)، أرقام إنجليزي
- [ ] Design tokens (`src/design/tokens.ts`): ألوان، مسافات، radius، typography + مكوّنات أساسية (Text, Button, Card, Chip, Money, BankBadge)
- [x] خط IBM Plex Sans Arabic
- [x] `assets/brand/logo-y.svg` + سكريبت يطلّع كل مقاسات الأيقونة/adaptive/splash
- [x] Jest + jest-expo
**تحقق:** web يفتح، screenshot 390×844، `npm test`.

## M2 — البيانات
Skills: react-native-best-practices
- [x] schema + migrations (Drizzle + expo-sqlite)
- [x] seed (عبر الـ pipeline الحقيقي): تصنيفات، قاموس تجار، بيانات تجريبية (3 كروت، 60 عملية، خطتين تابي، خطة تمارا، بطاقة ائتمان)
- [x] repositories (واجهة نضيفة فوق الـ DB)
**تحقق:** tests للـ repositories على better-sqlite3 (نفس الـ SQL).

## M3 — العقل (TypeScript بس)
- [x] `parser/`: قوالب 8 بنوك + تابي/تمارا، ≥ 40 رسالة وهمية
- [x] `sanitize.ts` + tests
- [x] `categorize.ts` + القاموس + `otherShare` < 15%
- [x] `bnpl/`: إنشاء، مطابقة، مبكر، refund، غرامة، paid elsewhere، pay later + tests "اتدفع ≠ متأخر"
- [x] `budget.ts`: باقي لك كام + tests
- [x] `ingest.ts`: الطابور → parser → DB → review cards
**تحقق:** `npm test` (coverage على `src/core`).

## M4 — الشاشات
Skills: ui-ux-pro-max, mobile-ios-design, react-native-design, expo-ui, expo-router
- [x] الرئيسية → العمليات + التفاصيل → سؤال الأقساط → الديون → التصنيفات → الاشتراكات/التقويم → الإعدادات → الإعداد (+ الإضافة اليدوية، Back Tap، النسخة الاحتياطية (واجهة)، الخصوصية)
**تحقق:** screenshots Playwright 390×844 لكل شاشة (ar + en).

## M5 — Native
Skills: expo-module
- [x] `modules/yadoub-capture`: Swift AppIntent `LogBankMessage` + `AddTransaction` + App Group queue (JSONL) + `drain()`
- [x] Kotlin `NotificationListenerService` + allowlist + queue + `openSettings()`/`isEnabled()`
- [x] Config plugin: App Group entitlement + Info.plist + ملف الـ intents في الـ app target + allowlist في الـ manifest (اتأكدت بـ `expo prebuild`)
- [x] JS bridge + fallback للويب + `useCaptureSync` (drain عند الفتح والرجوع للتطبيق)
- [ ] **compile لـ Swift وKotlin**: مفيش Xcode ولا Android SDK هنا. أول compile في EAS development build (بوابة إيقاف)
- [ ] تجربة على جهاز حقيقي: Shortcut automation على iOS، وإشعارات كل بنك على Android 15+
**تحقق:** `tsc` + prebuild بيعدّي (`npx expo prebuild --no-install` على Linux للـ Android). **التشغيل الحقيقي محتاج جهاز.**

## M6 — الباك إند
Skills: claude-api
- [x] `supabase/migrations`: entitlements, llm_usage (عدّاد atomic)، bucket للنسخ الاحتياطية بـ RLS لكل مستخدم
- [x] Edge Function `classify` (Haiku 5.5، structured output، rate limit، entitlement check، رفض النص غير المنضف)
- [x] Edge Function `revenuecat-webhook` (Authorization header secret)
- [x] Edge Function `delete-account`
- [x] backup: AES-256-GCM على الموبايل + كود استرجاع + upload/restore + import (tests)
- [x] `LlmProvider` interface + `BackendClient` interface (للنقل لـ Nest بعدين)
- [x] `deno check` للـ functions عدّى
- [x] نشر على Supabase (migration + 3 دوال، advisors نضيفة). الـ secrets لسه عند صاحب المشروع
- [ ] تسجيل الدخول بـ Google (محتاج OAuth client IDs)
**تحقق:** tests للـ crypto round-trip والـ client بـ mocks. النشر = بوابة إيقاف.

## M7 — الاشتراكات
- [x] RevenueCat wrapper + mock، `useEntitlement()` (باقة واحدة، UX-SPEC 1.2، D-024)
- [x] صفحة الاشتراك = الشاشة التانية في الإعداد (hard paywall + trial من المتجر)، صفحة القفل، شاشة الاشتراك في الإعدادات (إلغاء ≤3 ضغطات)، بانر مشكلة الدفع، كارت "التجربة بتخلص" قبلها بـ 48 ساعة
- [x] شيل كل الـ gating: حد الـ 40، PRO على ديوني، LLM للـ Pro بس
- [x] مسح البيانات (رحلة 12): السيرفر + الموبايل + طابور الشورت كات + التنبيهات، وإعادة المحاولة لو أوفلاين
- [x] منطق UX-SPEC: R4 متأخر، مطابقة ±3، 3 كروت/يوم، dedupe 10 دقايق، بداية الشهر يوم الإيداع، كشف الراتب (B4)، "تقديري" و"عدّيت بـ"، تجاهل 7 أيام، ثقة LLM < 0.7
**تحقق:** tests (entitlement، mock، wipe)، Playwright على الويب، screenshots.

## M8 — الإشعارات والتحليلات
- [x] جدولة تنبيه قبل القسط بيوم الساعة 7 بالليل (planner pure + إعادة الجدولة بعد كل تغيير، إشعار واحد لكل يوم، جملة الرصيد لو معروف بس، deep link)
- [x] تذكير التجربة قبلها بـ 48 ساعة، وتذكير "لسه" تاني يوم، وتنبيه "التسجيل وقف" بعد 3 أيام (مرة واحدة) + "أنا مسافر"
- [x] شاشة حالة التسجيل (X3) + بانر في الرئيسية (صلاحية أندرويد / 3 أيام)
- [x] PostHog wrapper (allow-list للأحداث والخصائص، من غير مبالغ ولا تجار) + Sentry `beforeSend`/`beforeBreadcrumb` + tests
- [ ] N1 (إشعار "اتسجلت" والتطبيق مقفول): محتاج كود native، مؤجل
**تحقق:** tests (planner 13، telemetry 9)، Playwright.

## M9 — الجودة والمتجر
Skills: react-native-best-practices, mobile-ios-design, eas-app-stores
- [x] بيانات أسوأ حالة (`?stress=1` و`?empty=1`): أسماء طويلة، ومبالغ 7 أرقام، وصفر عمليات. اتصلحت: الأسماء بتتقص وبتتعزل bidi، والنسبة فوق 100% بتتعرض كده، وكل الحالات الفاضية بقى ليها نص
- [x] الإتاحة: كل الأزرار اللي فيها أيقونة بس ليها label، والأحجام ≥ 44 (مع hitSlop)، وDynamic Type مش مقفول
- [x] مراجعة RTL: **bug** اتصلح (الاتجاه ماكانش بيتطبق عند التشغيل)، وعلامة المقياس بقت `start`
- [x] `eas.json` (development/preview/production) + `.easignore`، و`PRIVACY.md`، و`STORE.md`، و`REPORT.md`، و`allowBackup=false`
**تحقق:** screenshots + expo-doctor 20/20 + prebuild + 187 test.
**تحقق:** screenshots + checklist.

## بعد أول تجربة على الموبايل
- [ ] SQLCipher (D-029): الخيار في plugin بتاع expo-sqlite، ومفتاح في SecureStore، و`PRAGMA key` قبل الـ migrations، والمسح يشيل المفتاح. اختبار: البيانات القديمة بتتنقل للقاعدة المشفرة.

## المرحلة 1 من UX 1.3/1.4 (D-030, D-031)
- [x] «يحتاج ردّك» من غير حد، ومقروء/مش مقروء، و«علّم الكل»، و«امسح الكل» (العمليات بتفضل «غير مصنّف»)
- [x] حوالات خارجية لأي بلد + سعر صرف يومي من السيرفر (`fx`)
- [x] ترتيب الإعداد الجديد: ترحيب ← اشتراك ← رئيسية مثال + gate ← بنوك + موافقة AI إجبارية ← توصيل ← راتب ← إشعارات ← جرّب
- [x] رحلة 13: زرار المتجر، وسطر الاسترداد، وكارت الإلغاء ومعاه سبب اختياري
- [ ] أول تجربة على الموبايل (الجلسة المحلية)
- [ ] المرحلة 3: الميزانية، والالتزامات، والتصنيفات، والأهداف، والدخل، والتصدير (1.5)
- [ ] المرحلة 4: «اسأل يادوب» والصوت
