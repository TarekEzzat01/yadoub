# سياسة الخصوصية — يادوب (مسودة)

> **مسودة للمراجعة القانونية قبل النشر.** مكتوبة على أساس نظام حماية البيانات الشخصية السعودي (PDPL) ولوائحه (الصادرة عن سدايا). البيانات اللي بين `[ ]` لازم تتكمّل. آخر تحديث: 15 ديسمبر 2026.

## بالعربي

### مين إحنا
يادوب تطبيق لتتبع المصاريف. الجهة المسؤولة عن البيانات: `[اسم الشركة / المؤسسة]`، `[العنوان]`. للتواصل في أي حاجة تخص الخصوصية: `[privacy@…]`.

### الفكرة الأساسية
بياناتك المالية **بتتحفظ على موبايلك**. رسايل البنك بتتقري على الموبايل نفسه، و**نص الرسالة الخام عمره ما بيطلع من موبايلك**.

### بنعالج إيه وفين

| البيانات | فين | ليه | بتطلع من الموبايل؟ |
|---|---|---|---|
| نص رسايل البنك وإشعارات البنوك وتابي وتمارا | على الموبايل بس | نطلّع منها العملية | **لأ، أبدًا** |
| العمليات (المبلغ، التاجر، التصنيف، التاريخ، آخر 4 أرقام من الكارت)، والأقساط، والراتب، والقواعد | على الموبايل بس (SQLite) | تشغيل التطبيق | لأ |
| نص رسالة **متنقّي** لما الرسالة تبقى مش واضحة، **بس لو وافقت** (مقفول افتراضيًا) | بيروح لسيرفرنا، وبعدين لمزوّد الذكاء الاصطناعي، ومابيتحفظش | نفهم الرسالة | أيوه، متنقّي ومابيتحفظش، وبموافقتك بس |
| رقم تعريفي مجهول | سيرفرنا (Supabase، لندن) | نربط الاشتراك ونحدد عدد الطلبات في اليوم | أيوه |
| حالة الاشتراك (شغال، وتاريخ الانتهاء، والمنتج) | سيرفرنا وRevenueCat | نتأكد من الاشتراك | أيوه |
| عدّاد استخدام يومي | سيرفرنا | نمنع الاستخدام الزايد | أيوه |
| أحداث استخدام (زي "خلّص الإعداد" أو "ظهرت صفحة الاشتراك") | PostHog (الاتحاد الأوروبي) | نحسّن التطبيق | أيوه، **من غير مبالغ ولا تجار ولا نص** |
| تقارير الأعطال | Sentry | نصلّح الأعطال | أيوه، **بعد ما نشيل منها الأرقام والنصوص والأسامي** |

**تنقية النص قبل الذكاء الاصطناعي:** قبل ما أي نص يطلع من الموبايل بنشيل منه أرقام الكروت (حتى آخر 4 أرقام)، والرصيد، والـ IBAN، والأسامي، وأرقام الموبايل، والإيميلات، وأكواد التحقق. السيرفر بيتأكد تاني ويرفض أي نص شكله لسه فيه بيانات شخصية. لا السيرفر ولا مزوّد الذكاء الاصطناعي بيحفظوا النص ولا النتيجة.

**مابنجمعش:** الاسم، والإيميل، ورقم الموبايل، ومكانك، وجهات الاتصال، والصور. ومابنطلبش صلاحية الـ SMS.

**القفل بالبصمة أو Face ID:** بيتعمل على موبايلك عن طريق النظام، وإحنا مابنشوفش البصمة ولا الوش.

### الأساس النظامي
- **تنفيذ الخدمة اللي طلبتها:** تسجيل المصاريف والاشتراك.
- **موافقتك:** على قراءة إشعارات البنوك (أندرويد)، والشورت كات (آيفون)، والتحليلات. وتقدر تسحب الموافقة في أي وقت.
- **العروض المبنية على مصاريفك:** خانة منفصلة ومقفولة افتراضيًا، ومابتتفعّلش غير بموافقتك الصريحة. بنحفظ نسخة الموافقة وتاريخها. **مابنبيعش بياناتك، ومابنبعتهاش لأي محل.**

### الجهات اللي بتعالج بيانات لحسابنا
- Supabase: السيرفر وقاعدة البيانات، في لندن بالمملكة المتحدة.
- Anthropic: الذكاء الاصطناعي، بيعالج نص متنقّي من غير ما يحفظه.
- RevenueCat وApple وGoogle: الاشتراكات والدفع. إحنا مابنشوفش بيانات الدفع.
- PostHog: التحليلات، في الاتحاد الأوروبي.
- Sentry: الأعطال.

**النقل برا المملكة:** بيتم بالضمانات اللي بيطلبها نظام حماية البيانات الشخصية ولائحة نقل البيانات برا المملكة، زي البنود التعاقدية المعتمدة، وفي حدود اللي لازم لتشغيل الخدمة. `[تأكيد قانوني]`

### المدة
- **بيانات الموبايل:** بتفضل لحد ما تمسحها.
- **بيانات السيرفر:** بتتمسح لما تمسح بياناتك من التطبيق.
- **نص الذكاء الاصطناعي:** مابيتحفظش.
- **التحليلات والأعطال:** `[90]` يوم بالكتير.

### حقوقك
من حقك تعرف بياناتك وتوصلها، وتاخد نسخة منها، وتصححها، وتمسحها، وتسحب موافقتك. **المسح من جوه التطبيق:** الإعدادات ← الخصوصية ← "امسح حسابي وبياناتي". المسح ده بيمسح الموبايل والسيرفر. لو مفيش نت، الموبايل بيتمسح على طول والسيرفر بيتمسح أول ما النت يرجع. الاشتراك نفسه بيتلغي من المتجر. ولو عندك شكوى، تقدر تقدمها لسدايا.

### الأمان
- الاتصال مشفّر (TLS).
- السيرفر محمي بـ Row Level Security.
- مفيش أي مفتاح API جوه التطبيق.

### السن
التطبيق موجّه للبالغين (18 سنة وفوق).

### التغييرات
لو غيّرنا السياسة دي هنعرّفك جوه التطبيق قبل ما التغيير يبدأ.

---

## English

### Who we are
Yadoub is a spending tracker. Controller: `[legal entity]`, `[address]`. Privacy contact: `[privacy@…]`.

### The core idea
Your financial data **stays on your phone**. Bank messages are read on the device, and **raw message text never leaves your phone**.

### What we process and where

| Data | Where | Why | Leaves the phone? |
|---|---|---|---|
| Bank SMS text, bank / Tabby / Tamara notifications | Phone only | Extract the transaction | **Never** |
| Transactions (amount, merchant, category, date, card last 4), installments, salary, rules | Phone only (SQLite) | App functionality | No |
| **Sanitized** text of an unclear message, **only if you opt in** (off by default) | Our server, then the AI provider; not stored | Understand the message | Yes, sanitized, not stored, opt-in only |
| Anonymous ID | Our server (Supabase, London) | Link the subscription; daily rate limit | Yes |
| Subscription status (active, expiry, product) | Our server and RevenueCat | Check access | Yes |
| Daily usage counter | Our server | Prevent abuse | Yes |
| Usage events (e.g. "finished setup", "subscription page shown") | PostHog (EU) | Improve the app | Yes, **with no amounts, merchants or text** |
| Crash reports | Sentry | Fix crashes | Yes, **after numbers, text and names are removed** |

**Sanitizing before the AI:** before any text leaves the phone we remove card numbers (even the last 4), balances, IBANs, names, phone numbers, emails and verification codes. The server checks again and rejects anything that still looks personal. Neither our server nor the AI provider stores the text or the result.

**We don't collect:** your name, email, phone number, location, contacts or photos. We never ask for SMS permission.

### Legal bases
- **Performing the service you asked for:** spend logging and the subscription.
- **Your consent:** to read bank notifications (Android), to the Shortcut (iPhone), and to analytics. You can withdraw it at any time.
- **Offers based on your spending:** a separate setting, **off by default**, that turns on only with your explicit consent. We store the consent version and date. **We never sell your data or send it to any store.**

### Processors
- Supabase: server and database, London, UK.
- Anthropic: AI; processes sanitized text without storing it.
- RevenueCat, Apple and Google: subscriptions and payments. We never see your payment details.
- PostHog: analytics, EU.
- Sentry: crash reports.

**Transfers outside the Kingdom:** made with the safeguards the PDPL and its Regulation on Personal Data Transfer require (e.g. approved contractual clauses), limited to what running the service needs. `[legal confirmation]`

### Retention
- **On the phone:** until you delete it.
- **On the server:** deleted when you delete your data in the app.
- **AI text:** not stored.
- **Analytics and crash reports:** `[90]` days at most.

### Your rights
You can know about and access your data, get a copy, correct it, delete it and withdraw consent. **In-app deletion:** Settings → Privacy → "Delete my account & data". This deletes both the phone and the server copies. Offline, the phone copy goes immediately and the server copy as soon as you're back online. The subscription itself is cancelled in the store. You can complain to SDAIA.

### Security
- Encrypted connections (TLS).
- Row Level Security on the server.
- No API keys inside the app.

### Age
The app is for adults (18+).

### Changes
We'll tell you in the app before any change takes effect.

---

## App Store — App Privacy (إجابات مقترحة)

| النوع (Apple) | بيتجمع؟ | مربوط بهويتك؟ | تتبّع؟ | الغرض |
|---|---|---|---|---|
| Identifiers → User ID (الرقم المجهول) | أيوه | أيوه | لأ | App Functionality |
| Purchases → Purchase History | أيوه (عن طريق RevenueCat) | أيوه | لأ | App Functionality |
| Financial Info → Other Financial Info (النص المتنقّي، مابيتحفظش) | أيوه، بشكل متحفّظ\* | لأ | لأ | App Functionality |
| Usage Data → Product Interaction | أيوه | لأ | لأ | Analytics |
| Diagnostics → Crash Data | أيوه | لأ | لأ | App Functionality |
| Contacts, Location, Contact Info, Health, Browsing, Search, Messages | لأ | — | — | — |

\* Apple مابتعتبرش البيانات "متجمعة" لو اتعالجت لحظيًا ومااتحفظتش. بس عشان النص بيوصل لطرف تالت، الإجابة الأسلم إننا نعلن عنه.

**Tracking:** لأ، فمش محتاجين ATT.

## Google Play — Data safety (إجابات مقترحة)

- **Data collected:**
  - Financial info → Other financial info: مؤقت (ephemeral)، والغرض App functionality.
  - App activity → App interactions: الغرض Analytics.
  - App info and performance → Crash logs: الغرض App functionality.
  - Device or other IDs: الرقم المجهول، والغرض App functionality.
  - Purchase history: الغرض App functionality.
- **Data shared** مع أطراف تالتة لأغراضهم: لأ. الجهات اللي فوق بتعالج البيانات لحسابنا.
- **التشفير أثناء النقل:** أيوه.
- **المستخدم يقدر يطلب المسح:** أيوه، من جوه التطبيق.
- **صلاحية قراءة الإشعارات (NotificationListenerService):** محتاجة إفصاح واضح في التطبيق قبل الطلب (موجود في شاشة الإعداد)، وتبرير في Play Console. والتطبيق بيقرا التطبيقات المسموحة بس (البنوك وتابي وتمارا).
- **SMS / Call Log:** مش مستخدمين.
