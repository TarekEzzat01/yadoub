# يادوب — DECISIONS

صيغة كل قرار: **القرار** · السبب · البدايل اللي اتسابت.

## D-001 · Expo SDK 58.1.3 (مش 59)
- السبب: 58 هو `latest` على npm يوم 2026-12-14. 59 لسه `next` (beta). الصفحة بتقول 58+.
- البدايل: 59 next (مخاطرة breaking changes قبل الإطلاق).

## D-002 · فولدر الشغل في الكلاود
- `/home/user/yadoub`. الماك (Tareks-MacBook-Air) متصل بس مفيش فولدر معروض للكلاود، فمش ممكن `~/Downloads/yadoub`. zip في آخر كل مرحلة.

## D-003 · التسجيل على iOS: Expo Module بتاعنا بـ Swift، مش `expo-app-intents`
- السبب: `expo-app-intents` لسه 0.x (0.5.22 و0.6.1 نزلوا في نفس الأسبوع = API بيتغير). طابوره بيشيل آخر 100 استدعاء بس، وإحنا محتاجين App Group queue في كل الأحوال. الـ Module بتاعنا ~120 سطر Swift (AppIntent + كتابة JSONL في App Group) وبيشيل الاعتماد على alpha.
- البدايل: `expo-app-intents` + كتابة إضافية في App Group (نفس الشغل تقريبًا + اعتماد على alpha). نرجعله لما يوصل 1.0.

## D-004 · Android: NotificationListener بتاعنا (Kotlin)، مش `expo-android-notification-listener-service`
- السبب: كود بيلمس بيانات مالية، فلازم allowlist صريحة وتحكم كامل. ~150 سطر.

## D-005 · ORM: Drizzle فوق expo-sqlite
- السبب: typed queries، migrations متولدة، خفيف (مفيش runtime تقيل)، بيدعم expo-sqlite رسميًا، وبيدعم better-sqlite3 فنقدر نختبر نفس الـ schema في Jest على Node.
- البدايل: SQL مباشر (مفيش types، أخطاء في الأعمدة)، WatermelonDB (تقيل ومحتاج native)، Prisma (مش للموبايل).

## D-006 · الفلوس بالهللة (INTEGER)
- السبب: مفيش أخطاء float في ±1 ريال والأقساط المقسومة (100.25 × 4).

## D-007 · الباك إند: Supabase بس في الـ MVP، ورا interfaces
- `BackendClient` (auth, backup, classify, deleteAccount) و`LLMProvider` (classify). الـ implementation الحالي Supabase/Anthropic. لو قررنا NestJS + Prisma على Railway: implementation جديد لنفس الـ interfaces، والتطبيق مايتغيرش.
- البدايل: Nest من دلوقتي (سيرفر نشغّله ونأمّنه إحنا، تكلفة أكبر من غير فايدة في الـ MVP).

## D-008 · التشفير على الموبايل: SQLCipher مؤجل، والنسخة الاحتياطية AES-256-GCM
- الصفحة بتذكر SQLCipher. expo-sqlite بيدعمه بـ config plugin (`useSQLCipher`). هفعّله في M9 بعد ما أتأكد إنه مايكسرش الويب (الويب بيستخدم wasm من غيره). النسخة الاحتياطية بتتشفر بمفتاح 256-bit في SecureStore قبل الرفع.

## D-009 · i18n: ملفات JSON + دالة `t()` صغيرة، مش i18next
- السبب: لغتين بس، مفيش plurals معقدة غير الأرقام. أقل dependencies.

## D-010 · الـ Paywall: حد المجاني 40 عملية أوتوماتيك في الشهر
- في `src/config.ts`. الـ Paywall أول مرة بعد 3 عمليات أوتوماتيك.

## D-011 · السعر السنوي على أبل
- البرومبت 199، والصفحة بتقول أبل ممكن تفرض price point (غالبًا 199.99). الكود بيعرض `priceString` من المتجر، فمفيش رقم hardcoded. **تعارض بسيط: محتاج قرارك وقت إعداد App Store Connect.**

## D-012 · LLM للغامض بس + الـ Pro بس
- المجاني: الغامض بيبقى كارت "محتاج رد" من غير LLM (توفير + أقل بيانات بتطلع). الـ Pro: LLM. (الصفحة: "الاشتراك بيفتح ... والـ LLM").

## D-013 · رسالة من غير رقم كارت تتربط بحساب البنك الموجود
- السبب: رسايل الراتب والتحويل ساعات بتذكر رقم الحساب مش رقم الكارت، أو مابتذكرش رقم خالص. لو عملنا حساب جديد لكل واحدة، الأرصدة هتتلخبط. لو فيه رقم مختلف بيتعمل حساب جديد، والمستخدم يقدر يدمجهم بعدين (M4، الإعدادات ← البنوك).

## D-014 · البطاقة الائتمانية: "الرصيد" = الحد المتاح من الرسالة
- المديونية = الحد الائتماني − المتاح. عشان كده بنسأل عن الحد الائتماني مرة واحدة لكل بطاقة.

## D-015 · نسخة الويب للـ screenshots من `expo export` + سيرفر صغير
- `expo start --web` مابيبعتش COOP/COEP مع صفحة الـ HTML، وexpo-sqlite على الويب محتاجهم. `scripts/serve-web.mjs` بيقدّم `dist/` بالـ headers دي.

## D-016 · ملف الـ App Intents جوه الـ app target، والطابور جوه الـ module
- السبب: Xcode بيكتشف الـ App Intents من ملفات الـ app target. الـ intents اللي جوه pod (static framework) مش مضمونة تظهر في Shortcuts. الـ config plugin بينسخ `YadoubIntents.swift` للـ target وبيضيفه للـ Xcode project، والـ intent بيستخدم `CaptureQueue` من الـ module، فكود الطابور مكتوب مرة واحدة.
- البدايل: `AppIntentsPackage` (iOS 17+ بس)، أو `expo-app-intents` (alpha، D-003).

## D-017 · iOS 16.4 حد أدنى
- السبب: App Intents مع Shortcuts automations. `OpenURLIntent` محتاج iOS 18، فالـ intent بتاع "ضيف عملية" بيسيب علامة في الـ App Group، والتطبيق بيقراها أول ما يفتح.

## D-018 · Android: قايمة مسموحة مزدوجة
- الـ config plugin بيحط القايمة الكاملة في الـ manifest كقيمة افتراضية، فالـ listener يشتغل حتى قبل ما التطبيق يتفتح بعد restart. بعدها الـ JS بيضيّقها على البنوك اللي المستخدم اختارها. فيه test بيتأكد إن القايمة في `app.json` = `ANDROID_ALLOWLIST` في الكود.

## D-019 · الألوان: أبيض أساسي، برتقالي ثانوي (قرار المستخدم 2026-12-14)
- الاتجاه الكريمي من شات الـ UI & UX اتلغى. التنفيذ عن طريق الـ tokens لما `DESIGN.md` يوصل.

## D-020 · مفتاح النسخة الاحتياطية جاي من كود استرجاع
- السبب: المفتاح اللي في Keychain/Keystore (expo-secure-store) مش بيتنقل لموبايل جديد، فالنسخة كانت هتبقى مقفولة للأبد. الحل: كود استرجاع (20 حرف، حوالي 99 bit) بيظهر مرة واحدة، والمفتاح بيتولد منه بـ scrypt (N=2^15). المفتاح المتولد بيتحفظ في الـ Keychain عشان النسخ اليومية. التشفير AES-256-GCM (@noble/ciphers). السيرفر بيشوف ملف مشفر بس.
- `raw_messages` مش بتدخل في النسخة، حتى وهي مشفرة، عشان نص رسالة البنك الخام مايطلعش من الموبايل أبدًا.
- البدايل: iCloud Keychain sync (مش متاح في expo-secure-store، ومفيش حاجة زيه على Android)، أو مفتاح على السيرفر (ده بيكسر شرط إن السيرفر مايقدرش يقرا).

## D-021 · الـ LLM: Haiku 5.5 بـ structured outputs، والسيرفر بيتأكد تاني
- `messages.parse` + zod schema، و`effort: low`، و`max_tokens: 1024`. لو الموديل رفض (`refusal`) بيرجع null، والتطبيق بيسأل المستخدم (Haiku 5.5 مالوش fallback على السيرفر).
- الـ Edge Function بترفض أي نص لسه فيه حاجة شخصية (`looksSensitive`) حتى لو التطبيق نضّفه، ومش بتسجل النص في الـ logs. وفيها: التحقق من الـ Pro، وحد يومي (50 بشكل افتراضي) بعدّاد atomic في Postgres.
- `LlmProvider` interface على السيرفر و`BackendClient` على الموبايل، عشان نقدر نغيّر المزوّد أو ننقل لـ NestJS (D-007).

## D-022 — منطقة Supabase: لندن (eu-west-2)
- **القرار:** مشروع `yadoub` اتعمل في eu-west-2 (لندن) مش فرانكفورت زي صفحة الستاك. هنكمّل عليه.
- **ليه:** السيرفر مابيخزنش بيانات مالية مقروءة (نسخة مشفرة + entitlements + عدّاد استخدام)، فالفرق قانونيًا صغير؛ المملكة المتحدة عندها قرار كفاية من الاتحاد الأوروبي، وPDPL بيسمح بالنقل بضمانات. نص الخصوصية اتعدّل. لو عايز فرانكفورت لازم مشروع جديد (المنطقة مابتتغيرش).
- **اتنشر:** migration `init`، والدوال classify وrevenuecat-webhook وdelete-account (ACTIVE). Security advisors: صفر ملاحظات.
