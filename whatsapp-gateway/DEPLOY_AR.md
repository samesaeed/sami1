# دليل تشغيل بوابة الواتساب 24 ساعة مجاناً (بدون بطاقة بنكية نهائياً)

تم تصميم هذا المجلد ليعمل بشكل مستقل عن سيرفر البث المباشر حتى **لا يستهلك أي رام أو سرعة من البث**، ويحفظ جلسة الواتساب داخل **Neon PostgreSQL** حتى لو أُعيد تشغيل الحاوية مئات المرات.

---

## الخطوة 1: قاعدة البيانات الدائمة (Neon.tech — مجاني بدون بطاقة)
1. افتح [neon.tech](https://neon.tech) وسجّل الدخول بـ GitHub ← أنشئ مشروعاً (مثلاً `whatsapp-db`).
2. انسخ رابط الاتصال (**Connection String**).

---

## الخطوة 2: الاستضافة المجانية بدون بطاقة (Hugging Face Spaces — 16GB RAM مجاناً)
1. افتح [huggingface.co](https://huggingface.co) وأنشئ حساباً مجانياً (لا يطلب بطاقة بنكية نهائياً).
2. اضغط على صورتك أعلى اليمين ← **+ New Space**:
   - **Space name:** اكتب مثلاً `whatsapp-gateway`
   - **License:** اختر `mit`
   - **Select the Space SDK:** اختر **Docker** ثم **Blank**
   - **Space hardware:** `CPU basic • 2 vCPU • 16 GB • FREE`
   - **Visibility:** اختر **Public** *(الأسرار ستكون مشفرة ومحمية في Settings)*
   - اضغط **Create Space**.
3. ارفع جميع ملفات مجلد `whatsapp-gateway` (بما فيها `Dockerfile` و`README.md` و`package.json` و`server.mjs` و`authStore.mjs`) إلى تبويب **Files → Contribute → Upload files** ثم اضغط **Commit**.
4. ادخل إلى تبويب **Settings** داخل الـ Space ← قسم **Variables and secrets**:
   - اضغط **New secret** وأضف:
     - Name: `DATABASE_URL` | Value: رابط **Neon**
   - اضغط **New secret** مرة أخرى وأضف:
     - Name: `WA_API_KEY` | Value: كلمة سر قوية من عندك (12 حرفاً أو أكثر)
   - اضغط **New variable** وأضف:
     - Name: `DEFAULT_COUNTRY_CODE` | Value: `967`
5. انتظر دقيقة حتى يتحول المؤشر في الأعلى إلى **Running** الأخضر.
6. رابط بوابتك المباشر سيكون دائماً بهذا الشكل:
   `https://اسم_مستخدمك-whatsapp-gateway.hf.space`

---

## الخطوة 3: ضمان عدم النوم 24 ساعة (`cron-job.org` — مجاني بدون بطاقة)
1. افتح [cron-job.org](https://cron-job.org) وأنشئ حساباً مجانياً.
2. اضغط **Create Cronjob**:
   - **URL:** `https://اسم_مستخدمك-whatsapp-gateway.hf.space/health`
   - **Execution schedule:** كل **10 دقائق** (`Every 10 minutes`).
3. احفظ المهمة؛ وبذلك تبقى البوابة صاحية 24 ساعة بدون أي توقف.

---

## الخطوة 4: ربط رقم الواتساب (QR Code أو كود 8 أرقام)
1. افتح في المتصفح:
   `https://اسم_مستخدمك-whatsapp-gateway.hf.space/qr?key=YOUR_WA_API_KEY`
2. امسح الـ QR Code من واتساب (**الأجهزة المرتبطة**)، أو اكتب رقمك في نفس الصفحة واضغط **توليد كود الربط**.

---

## الخطوة 5: الربط مع سيرفر البث الرئيسي
أضف هذين المتغيرين في إعدادات **Secrets / Environment** في سيرفر البث الرئيسي (أو عبر لوحة الإدارة `/api/admin/whatsapp/config`):
- `WA_GATEWAY_URL="https://اسم_مستخدمك-whatsapp-gateway.hf.space"`
- `WA_GATEWAY_API_KEY="YOUR_WA_API_KEY"`
