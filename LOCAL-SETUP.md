# مهمة الجلسة المحلية (على الماك)

> الملف ده كاتباه جلسة البناء اللي على الكلاود. الجلسة المحلية بتنفّذه خطوة خطوة، ومش بتعدّي من خطوة للتانية غير لما اللي قبلها تخلص. اقرا REPORT.md وPLAN.md وDECISIONS.md الأول.

## القواعد (من البريف الأصلي)
- **المفاتيح:** مايتكتبش أي مفتاح أو token في الشات، ولا في الكود، ولا في git. المفتاح بيتحط في `.env` على الماك (الملف ده مش متضاف لـ git)، أو في Supabase Secrets، أو في EAS Environment Variables. وطارق هو اللي بيلصقه بنفسه.
- **بوابات إيقاف، مافيش حاجة منها تتعمل من غير موافقة صريحة من طارق في الشات:**
  - أي `eas build` أو `eas submit` أو `eas update`.
  - أي دفع، أو فتح حساب جديد باسمه، أو قبول اتفاقية.
- **كلمات السر والـ MFA:** طارق بيكتبهم بنفسه في كروم، والجلسة ماتكتبهمش.

## الخطوة ١: التطبيق على Expo Go (من غير أي حساب)
```
cd <فولدر الريبو>
git pull
npm install
EXPO_PUBLIC_DEMO=1 npx expo start --go
```
- الموبايل واللابتوب لازم يبقوا على نفس الواي فاي.
  - **آيفون:** الكاميرا تصوّر الـ QR.
  - **أندرويد:** Expo Go ← Scan.
- لو الموبايل مش شايف اللابتوب: `npx expo start --go --tunnel`. ده محتاج تسجيل دخول إكسبو، وده الخطوة ٢.
- **مهم:** لازم `--go`. المشروع فيه expo-dev-client، فمن غير `--go` الأمر هيستنى dev build مش Expo Go.
- عايز تجرّب كمستخدم جديد؟ شيل `EXPO_PUBLIC_DEMO=1`. الشراء هيبقى تجريبي (mock) في وضع التطوير.
- **المتوقع:** كل الشاشات والإعداد والاشتراك التجريبي شغالين. القراءة التلقائية من رسايل البنك الحقيقية مش هتشتغل في Expo Go (محتاجة dev build).
- **لو فيه خطأ:** صلّحه، وشغّل `npm test` و`npx tsc --noEmit`، وارفع على `main` برسالة commit واضحة.

## الخطوة ٢: حساب إكسبو وEAS (بكروم)
1. **expo.dev:** طارق يسجّل دخول أو يعمل حساب مجاني.
2. على الماك:
   ```
   npx --yes eas-cli@latest login --browser
   npx --yes eas-cli@latest init
   npx --yes eas-cli@latest update:configure
   ```
   الأمرين دول هيضيفوا `extra.eas.projectId` و`updates.url` في `app.json`. راجع الفرق وارفعه.
3. **EAS Environment Variables** (expo.dev ← المشروع ← Environment variables). طارق يحط القيم بنفسه لـ development وpreview وproduction:
   - `EXPO_PUBLIC_SUPABASE_URL` = `https://aqotbzazitzygmrjrujt.supabase.co`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`: الـ publishable key من Supabase ← Settings ← API Keys.
   - الباقي (RevenueCat وPostHog وSentry) لما الحسابات دي تتعمل.
4. **ماتعملش build.** اسأل طارق الأول. أول build المقترح: `eas build --profile development -p android` لو موبايله أندرويد (ده مش محتاج حساب جوجل بلاي)، أو `-p ios` بعد ما يبقى عنده Apple Developer.

## الخطوة ٣: Supabase (بكروم)
مشروع `yadoub` (id `aqotbzazitzygmrjrujt`، لندن):
1. Authentication ← Sign In / Providers ← فعّل **Allow anonymous sign-ins**. يفضّل كمان تفعّل CAPTCHA للدخول المجهول.
2. Edge Functions ← Secrets: طارق يضيف `ANTHROPIC_API_KEY`، والمفتاح بيتعمل من console.anthropic.com.
3. **اتأكد من غير مفاتيح:** الدوال الـ 3 (`classify` و`revenuecat-webhook` و`delete-account`) ظاهرة ACTIVE.

## الخطوة ٤ (بعدين، قبل المتجر)
- **RevenueCat:** entitlement `pro`، وoffering فيه `yadoub_pro_monthly` و`yadoub_pro_yearly`، وwebhook. التفاصيل في REPORT.md قسم 3.
- **Apple Developer وGoogle Play:** المنتجين، وعرض التجربة 7 أيام، والـ App Group `group.app.yadoub`.
- **PostHog (EU) وSentry:** مفاتيحهم بتتحط في EAS env.

## لما تخلص
حدّث PLAN.md باللي اتعمل، وارفع على `main`، واكتب لطارق ملخص قصير بالعربي: اتعمل إيه، وإيه اللي مستنيه.
