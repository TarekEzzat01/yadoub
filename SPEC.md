# يادوب — SPEC (MVP)

> مرجع الستاك النهائي: صفحة "ستاك يادوب". الموك أب: 5 شاشات (الإعداد، الرئيسية، قسط تابي، الديون، التصنيفات).
> كل المبالغ في الكود **بالهللة (integer)**. مفيش float في الفلوس.

## 1. النطاق

### جوه الـ MVP
- تسجيل أوتوماتيك: iOS (Shortcuts → App Intent → App Group queue)، Android (NotificationListener من allowlist).
- محلّل قواعد TS لـ 8 بنوك: الراجحي، الأهلي (SNB)، الرياض، stc bank، الإنماء، البلاد، العربي (ANB)، ساب (SAB) + تابي وتمارا (إشعارات Android).
- غامض → تنضيف على الموبايل → Edge Function → Claude Haiku 5.5 → JSON.
- تصنيف: قاموس تجار سعوديين + قواعد المستخدم (بيفتكر) + "البنك مش تاجر".
- منطق تابي/تمارا كامل (القسم 5).
- لوحة ديون موحدة (Pro)، تقويم مدفوعات، اشتراكات متكررة.
- "باقي لك كام لحد الراتب" و"تقدر تصرف كام النهارده"، بداية الشهر = يوم الراتب.
- التحويل لمصر (ر.س + ج.م)، تصنيف الإقامة والتأشيرة.
- هجري/ميلادي، عربي RTL أساسي + إنجليزي.
- RevenueCat (`pro`، شهري 29.99 / سنوي 199، تجربة 7 أيام)، Paywall بعد قيمة حقيقية.
- نسخة احتياطية مشفرة على الموبايل (AES-GCM، مفتاح في SecureStore) → Supabase Storage.
- إشعارات محلية قبل القسط بيوم. PostHog (events بس). Sentry مع `beforeSend` منضف.
- حذف الحساب والبيانات، سياسة خصوصية.

### برة الـ MVP (بعدين)
- الإحالة، الأسرة/الشريك، المساعد الذكي (شات/روست)، Wrapped، الجمعية، Widgets، الصوت، تصدير CSV، أهداف الادخار، مزامنة لحظية بين أجهزة.

## 2. الشاشات (Expo Router)

| Route | الشاشة | Pro؟ |
|---|---|---|
| `(onboarding)/welcome` | الوعد | |
| `(onboarding)/privacy` | "رسايلك ما بتطلعش من موبايلك" | |
| `(onboarding)/banks` | اختيار البنوك + رصيد افتتاحي اختياري لكل كارت | |
| `(onboarding)/capture` | iOS: خطوات الشورت كات + Back Tap / Android: صلاحية الإشعارات (شاشة إفصاح قبلها) + زرار **جرّب** | |
| `(onboarding)/salary` | يوم الراتب والمبلغ (اختياري) | |
| `(tabs)/index` | الرئيسية | |
| `(tabs)/transactions` | العمليات: بحث + فلاتر | |
| `transaction/[id]` | التفاصيل: تصنيف (يفتكر)، ملاحظة، تقسيم | |
| `bnpl-question` (formSheet) | سؤال قسط تابي/تمارا | |
| `(tabs)/debts` | ديوني | ✓ |
| `(tabs)/insights` | التصنيفات والتحليل (المقارنة بالشهر اللي فات Pro) | جزئي |
| `upcoming` | تقويم المدفوعات + فلاتر | |
| `subscriptions` | الاشتراكات المتكررة | |
| `paywall` (modal) | صفحة الدفع | |
| `settings/*` | اللغة، يوم الراتب، التقويم، العملات وسعر الصرف، البنوك، إعادة إعداد الشورت كات، النسخة الاحتياطية، حذف الحساب، الخصوصية | |

## 3. نموذج البيانات (SQLite)

```
accounts(id, bank_code, kind[debit|credit|wallet|bnpl], network[mada|visa|mastercard], last4, nickname,
         opening_balance_h, opening_balance_at, last_balance_h, last_balance_at,
         credit_limit_h, statement_day, due_day, min_due_h, archived, created_at)
categories(id, key UNIQUE, name_ar, name_en, icon, color_token, kind[spend|income|transfer|debt], sort)
merchants(canonical_id PK, name_ar, name_en, category, source[seed|learned], created_at)
                                                   -- ID ثابت لكل تاجر؛ الـ seed = قاموس التجار السعوديين
merchant_aliases(alias PK, canonical_id→merchants)  -- كل طريقة كتابة (normalized) → نفس التاجر
category_rules(merchant_key PK, category_key, source[user|system], updated_at)  -- "يفتكر"
transactions(id, account_id→accounts, amount_h, currency, amount_sar_h, direction[out|in],
         kind[purchase|transfer_out|transfer_in|refund|fee|atm|salary|remittance|bnpl|card_payment],
         merchant_key(=canonical_id), merchant_raw, merchant_branch(فرع/مدينة، اختياري),
         category_key, occurred_at, note,
         source[sms|notification|manual|llm], raw_message_id→raw_messages,
         installment_id→installments, balance_after_h, split_parent_id→transactions,
         needs_review, created_at)
bnpl_plans(id, provider[tabby|tamara], plan_type[installments|pay_later|pay_in_full],
         merchant_name, category_key, total_h, count, installment_h, first_due,
         interval_days, status[open|closed|refunded], closed_reason, created_at)
installments(id, plan_id→bnpl_plans, seq, due_date, amount_h,
         status[scheduled|paid|paid_elsewhere|waived], paid_at, transaction_id→transactions)
subscriptions(id, merchant_key, amount_h, cadence[monthly|yearly], next_date, status[suggested|tracked|dismissed])
review_cards(id, type, ref_id, payload_json, status[open|answered|dismissed], created_at)
raw_messages(id, source[ios_shortcut|android_notification|manual_test], sender, package,
         body, body_hash UNIQUE, received_at, status[pending|parsed|ambiguous|ignored|failed],
         parser, error)                              -- body ما بيطلعش من الموبايل
remittances(transaction_id PK, egp_h, rate)
settings(key PK, value)   -- فيها consent_privacy وconsent_offers: {granted, version, at}
```
**تجهيز للعروض (D-023), من غير ما نبني الميزة:** `account_id` في العملية هو الـ card_id (البنك + النوع + الشبكة + آخر 4). آخر 4 أرقام على الموبايل بس. موافقة "عروض على أماكن بتصرف فيها" منفصلة في الإعدادات، مقفولة افتراضيًا، ومابتفتحش ولا بتقفل أي ميزة تانية. مفيش أي حاجة من دي بتروح السيرفر في الـ MVP.
القواعد: الرصيد = آخر `balance_after` من رسالة البنك لو موجود، وإلا `opening_balance + Σ الحركات بعده`. مفيش رصيد سالب لحساب debit إلا لو الرسالة نفسها قالت كده. لو الحساب الجديد مالوش رصيد افتتاحي ولا رصيد من رسالة → كارت "محتاج رد" يسأل عن الرصيد مرة واحدة.

## 4. قراءة الرسايل

Pipeline: `raw_messages(pending)` → `parseMessage(body, sender)` → واحد من:
1. **واضح**: `{kind, amount_h, currency, merchantRaw?, last4?, balanceAfter_h?, occurredAt?}` بثقة ≥ 0.8 → transaction + تصنيف + مطابقة أقساط.
2. **غامض** (فيه مبلغ بس النوع/التاجر مش واضح): `sanitizeForLLM(body)` → Edge Function → JSON → نتيجة بثقة < 0.6 تعمل كارت "محتاج رد".
3. **مش مالي** (OTP، إعلان): `ignored`.

قواعد عامة:
- المبلغ: أرقام إنجليزي أو هندي (٠-٩)، فواصل آلاف، `SAR|ر.س|ريال|SR`. عملات تانية (`USD|EGP|AED`...) تتسجل بعملتها + المبلغ بالريال لو موجود في الرسالة.
- الحساب: آخر 4 أرقام (`*1234`، `**1234`، `بطاقة 1234`، `من 1234`) + البنك من الـ sender.
- **البنك مش تاجر**: لو التاجر المستخرج = اسم بنك/محفظة → التاجر يتساب فاضي والنوع تحويل.
- TABBY/TAMARA في التاجر → يروح لمنطق الأقساط.
- إشعارات Android من تابي/تمارا فيها اسم المحل → تتسجل كـ "hint" تتطابق مع رسالة البنك خلال 10 دقايق بنفس المبلغ (مفيش عملية مكررة).
- dedupe: `body_hash` + (نفس المبلغ والحساب خلال 2 دقيقة من مصدرين).

**معايير قبول:**
- [ ] ≥ 40 رسالة وهمية (عربي وإنجليزي، 8 بنوك) تتحلل صح (النوع، المبلغ، last4، الرصيد، التاجر).
- [ ] رسايل OTP/إعلانات = `ignored`.
- [ ] `sanitizeForLLM` يشيل: أرقام الكروت (حتى 4 أرقام)، الرصيد، IBAN، الأسماء، الموبايل — tests.
- [ ] البنك عمره ما يتسجل كتاجر — test.

## 5. التصنيف
ترتيب: `category_rules(user)` → القاموس (`merchant_aliases`) → كلمات مفتاحية → LLM category (لو جت من الغامض) → `other`.
- تصحيح المستخدم → upsert في `category_rules` + إعادة تصنيف كل العمليات القديمة لنفس التاجر (اختياري بسؤال).
- **معيار:** على الداتا التجريبية "تاني" < 15% من الصرف. فيه دالة `otherShare()` ليها test.
- تصنيفات جاهزة: بقالة، مطاعم وقهوة، توصيل، مواصلات، وقود، تسوق، إلكترونيات، صحة وصيدلية، فواتير واتصالات، اشتراكات، سكن، **إقامة وتأشيرة**، **تحويل لمصر**، أقساط، تعليم، ترفيه، سفر، رسوم بنكية، دخل، تحويل بين حساباتي، تاني.

## 6. منطق تابي وتمارا
- إنشاء خطة: من الـ Bottom Sheet (شراء جديد: تاجر/تصنيف/عدد 3|4|6، افتراضي 4). القسط الأول = العملية الحالية (paid). الباقي كل 30 يوم (تمارا/تابي شهري). الإجمالي = القسط × العدد، وآخر قسط ياخد فرق الهللات.
- مطابقة: رسالة فيها TABBY/TAMARA → خطط مفتوحة بنفس المزوّد، فيها قسط `scheduled` مبلغه ±100 هللة، وميعاده في نافذة [−10، +20] يوم → يختار **الأقرب ميعادًا** (ولو تعادل: الأقدم إنشاءً).
- سداد مبكر: المبلغ = Σ الباقي (±1 ر.س) → كل الباقي `paid` والخطة `closed(early)`.
- Refund (رسالة استرداد من TABBY/TAMARA): لو = الإجمالي أو الباقي → `refunded`/مقفولة؛ لو أقل → نقسمه على الأقساط الباقية (تصغير).
- غرامة: مبلغ مش مطابق + فيه خطة متأخرة لنفس المزوّد → كارت "محتاج رد" (غرامة؟/شراء جديد؟).
- متأخر بدون رسالة: قسط عدّى ميعاده بـ 3 أيام ومفيش مطابقة → كارت "دفعته من حتة تانية؟" (نعم → `paid_elsewhere`).
- تمارا "ادفع بعد 30 يوم" / "ادفع كامل": `plan_type=pay_later|pay_in_full`، قسط واحد.
- مش لاقي خطة → الـ Bottom Sheet.
- **قاعدة ذهبية:** حالة "متأخر" = `status = scheduled AND due_date < today`. أي قسط `paid|paid_elsewhere|waived` عمره ما يكون متأخر — tests على كل المسارات.
- إجمالي الديون = Σ أقساط الخطط المفتوحة الـ scheduled + أرصدة البطاقات الائتمانية. مفيش عدّ مكرر.

## 7. "باقي لك كام"
- الدورة: من آخر يوم راتب (`salary_day`، لو الشهر أقصر = آخر يوم) لحد اللي بعده.
- `remaining = income_cycle − spend_cycle − upcoming_committed` حيث:
  - `income_cycle` = مبلغ الراتب من الإعدادات (أو Σ عمليات salary في الدورة لو أكبر).
  - `spend_cycle` = Σ out (purchase, fee, atm, bnpl, remittance) — **مش** شامل تحويل بين حساباتي ولا سداد بطاقة.
  - `upcoming_committed` = أقساط scheduled واشتراكات tracked ميعادها قبل نهاية الدورة.
- `today_allowance = max(0, floor(remaining / days_left_including_today))`.
- **معيار:** tests لحدود الشهر (راتب يوم 27، 31، فبراير)، ومن غير راتب.

## 8. الـ Paywall
- مايظهرش أول ما التطبيق يفتح ولا في الـ onboarding.
- يظهر: (أ) بعد أول **3 عمليات اتسجلت لوحدها** (مرة واحدة، يتقفل بسهولة)، (ب) لما يضغط على ميزة Pro، (ج) لما يوصل حد المجاني (`FREE_AUTO_CAPTURE_PER_MONTH = 40` في `src/config.ts`).
- السعر الحقيقي من RevenueCat (`priceString`)، والسنوي يتقال "يعني X في الشهر"، والتجربة "7 أيام ببلاش وبعدها …". زرار قفل واضح، Restore، روابط الشروط والخصوصية.
- لما الحد يخلص: العمليات **ماتضيعش** — تتحفظ في الطابور وتتسجل لما يشترك أو الشهر الجديد يبدأ.

## 9. الخصوصية
- `raw_messages.body` محلي بس. اللي بيطلع: نص منضف للـ LLM، ملف نسخة احتياطية مشفر.
- PostHog/Sentry: أسماء events وعدادات بس. tests على `scrubEvent`.
