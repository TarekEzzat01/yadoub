# يادوب — PLAN

> التحقق الافتراضي لكل مرحلة: `npm test` أخضر + `npx tsc --noEmit` نضيف. الـ Native مش بيتجرب غير على جهاز حقيقي.
> Skills: التثبيت بـ `npx skills add ... -g` اترفض في الكونتينر (مستني موافقتك). لحد ما يتثبتوا بشتغل بـ Expo docs الرسمية (`docs.expo.dev/llms.txt` + v58) والـ AGENTS.md اللي جه مع القالب. Skill `claude-api` متاحة ومحمّلة لـ M6.

## M0 — الأساس
- [x] قراءة المصادر الـ 3 (الموك أب، الستاك، تحليل Say)
- [x] فولدر المشروع + `git init` (`/home/user/yadoub`، مش Downloads)
- [x] التأكد من النسخ: Expo SDK 58.1.3 (59 لسه next)، expo-app-intents 0.5.22/0.6.1 (alpha)
- [x] SPEC.md / PLAN.md / DECISIONS.md
- [ ] تثبيت الـ Skills (مستني موافقة) 
**تحقق:** الملفات موجودة + commit.

## M1 — الهيكل والهوية
Skills: expo-router, expo-design-system, ui-ux-pro-max, vercel-react-native-skills
- [ ] Expo Router (`src/app`)، typed routes، tabs + stacks + formSheet
- [ ] i18n (ar/en) + RTL (`I18nManager.forceRTL` + `expo-localization`)، أرقام إنجليزي
- [ ] Design tokens (`src/design/tokens.ts`): ألوان، مسافات، radius، typography + مكوّنات أساسية (Text, Button, Card, Chip, Money, BankBadge)
- [ ] خط IBM Plex Sans Arabic
- [ ] `assets/brand/logo-y.svg` + سكريبت يطلّع كل مقاسات الأيقونة/adaptive/splash
- [ ] Jest + jest-expo
**تحقق:** web يفتح، screenshot 390×844، `npm test`.

## M2 — البيانات
Skills: react-native-best-practices
- [ ] schema + migrations (Drizzle + expo-sqlite)
- [ ] seed: تصنيفات، قاموس تجار، بيانات تجريبية (3 كروت، 60 عملية، خطتين تابي، خطة تمارا، بطاقة ائتمان)
- [ ] repositories (واجهة نضيفة فوق الـ DB)
**تحقق:** tests للـ repositories على better-sqlite3 (نفس الـ SQL).

## M3 — العقل (TypeScript بس)
- [ ] `parser/`: قوالب 8 بنوك + تابي/تمارا، ≥ 40 رسالة وهمية
- [ ] `sanitize.ts` + tests
- [ ] `categorize.ts` + القاموس + `otherShare` < 15%
- [ ] `bnpl/`: إنشاء، مطابقة، مبكر، refund، غرامة، paid elsewhere، pay later + tests "اتدفع ≠ متأخر"
- [ ] `budget.ts`: باقي لك كام + tests
- [ ] `ingest.ts`: الطابور → parser → DB → review cards
**تحقق:** `npm test` (coverage على `src/core`).

## M4 — الشاشات
Skills: ui-ux-pro-max, mobile-ios-design, react-native-design, expo-ui, expo-router
- [ ] الرئيسية → العمليات + التفاصيل → سؤال الأقساط → الديون → التصنيفات → الاشتراكات/التقويم → الإعدادات → الإعداد
**تحقق:** screenshots Playwright 390×844 لكل شاشة (ar + en).

## M5 — Native
Skills: expo-module
- [ ] `modules/yadoub-capture`: Swift AppIntent `LogBankMessage` + App Group queue (JSONL) + `drainQueue()`
- [ ] Kotlin `NotificationListenerService` + allowlist + queue + `openSettings()`/`isEnabled()`
- [ ] Config plugin: App Group entitlement، service في الـ Manifest
- [ ] JS bridge + web/mock
**تحقق:** `tsc` + prebuild بيعدّي (`npx expo prebuild --no-install` على Linux للـ Android). **التشغيل الحقيقي محتاج جهاز.**

## M6 — الباك إند
Skills: claude-api
- [ ] `supabase/migrations`: profiles, entitlements, backups metadata (RLS)
- [ ] Edge Function `classify` (Haiku 5.5، structured output، rate limit، entitlement check)
- [ ] Edge Function `revenuecat-webhook` (Authorization header secret)
- [ ] Edge Function `delete-account`
- [ ] backup: AES-GCM على الموبايل + upload
- [ ] `LLMProvider` interface + `BackendClient` interface (للنقل لـ Nest بعدين)
**تحقق:** tests للـ crypto round-trip والـ client بـ mocks. النشر = بوابة إيقاف.

## M7 — الاشتراكات
- [ ] RevenueCat wrapper + mock، `useEntitlement()`
- [ ] Paywall + قواعد الظهور + ProGate
**تحقق:** tests لقواعد الظهور، screenshot.

## M8 — الإشعارات والتحليلات
- [ ] جدولة تنبيه قبل القسط بيوم (إعادة الجدولة بعد كل تغيير)
- [ ] PostHog wrapper + Sentry `beforeSend` + `scrub` tests
**تحقق:** tests.

## M9 — الجودة والمتجر
Skills: react-native-best-practices, mobile-ios-design, eas-app-stores
- [ ] بيانات أسوأ حالة (أسماء طويلة، مبالغ 7 أرقام، 0 عمليات)
- [ ] Accessibility labels، أحجام لمس ≥ 44، Dynamic Type
- [ ] مراجعة RTL
- [ ] `eas.json` (development/preview/production)، `PRIVACY.md`، `STORE.md`
**تحقق:** screenshots + checklist.
