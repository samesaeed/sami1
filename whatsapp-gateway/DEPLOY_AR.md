# دليل تشغيل بوابة الواتساب 24 ساعة مجاناً (بدون بطاقة بنكية وبدون فقدان QR)

تم تصميم هذا المجلد ليعمل بشكل مستقل عن سيرفر البث المباشر حتى **لا يستهلك أي رام أو سرعة من البث**، ويحفظ جلسة الواتساب داخل **Neon PostgreSQL** حتى لو أعاد **Render** تشغيل الحاوية مئات المرات.

---

## الخطوة 1: إنشاء قاعدة البيانات الدائمة (Neon.tech — مجاني بدون بطاقة)
1. افتح [neon.tech](https://neon.tech) وسجّل الدخول بـ GitHub أو Google.
2. أنشئ مشروعاً جديداً (مثلاً `whatsapp-db`).
3. من لوحة المشروع اضغط **Connect** وانسخ رابط الاتصال (**Connection String** — فعّل خيار **Connection pooling**).

---

## الخطوة 2: رفع المجلد على Render.com (مجاني 750 ساعة/شهر بدون بطاقة)
1. ارفع هذا المشروع إلى مستودع GitHub (أو ارفع مجلد `whatsapp-gateway` في مستودع مستقل).
2. افتح [render.com](https://render.com) وسجّل الدخول بـ GitHub ← اضغط **New +** ← **Web Service**.
3. اختر المستودع واضبط الإعدادات كالتالي:
   - **Root Directory:** `whatsapp-gateway` (إذا كان داخل نفس المستودع)
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free`
4. في قسم **Environment Variables** أضف:
   - `DATABASE_URL` = رابط **Neon** الذي نسخته في الخطوة 1.
   - `WA_API_KEY` = أي كلمة سر طويلة من عندك (16 حرفاً مثلاً — لا تشاركها مع أحد).
   - `DEFAULT_COUNTRY_CODE` = `967` (أو رمز دولتك).
5. اضغط **Create Web Service** وانتظر دقيقة حتى يظهر **Live** وتحصل على رابط مثل:
   `https://samipulse-whatsapp-gateway.onrender.com`

---

## الخطوة 3: ضمان عدم النوم 24 ساعة (`cron-job.org` — مجاني بدون بطاقة)
1. افتح [cron-job.org](https://cron-job.org) وأنشئ حساباً مجانياً.
2. اضغط **Create Cronjob**:
   - **URL:** `https://samipulse-whatsapp-gateway.onrender.com/health` *(ضع رابط خدمتك الفعلي متبوعاً بـ `/health`)*.
   - **Execution schedule:** كل **10 دقائق** (`Every 10 minutes`).
3. احفظ المهمة؛ وبذلك لن ينام Render أبداً وسيرسل الطلب للقاعدة في Neon فتبقى صاحية 24 ساعة طوال الشهر (744 ساعة < 750 ساعة المجانية).

---

## الخطوة 4: ربط رقم الواتساب (QR Code أو كود 8 أرقام)
1. افتح في المتصفح:
   `https://samipulse-whatsapp-gateway.onrender.com/qr?key=YOUR_WA_API_KEY`
2. امسح الـ QR Code من واتساب (**الأجهزة المرتبطة**)، أو اكتب رقمك في نفس الصفحة واضغط **توليد كود الربط** لتربطه بكود من 8 أرقام بدون كاميرا.
3. بمجرد ظهور **متصل بالواتساب**، ستبقى الجلسة محفوظة في Neon للأبد حتى لو أُعيد تشغيل Render.

---

## الخطوة 5: الربط مع سيرفر البث الرئيسي
أضف هذين المتغيرين في إعدادات **Secrets / Environment** في سيرفر البث الرئيسي (أو عبر لوحة الإدارة `/api/admin/whatsapp/config`):
- `WA_GATEWAY_URL="https://samipulse-whatsapp-gateway.onrender.com"`
- `WA_GATEWAY_API_KEY="YOUR_WA_API_KEY"`
