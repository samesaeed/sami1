---
title: WhatsApp Gateway 24/7
emoji: 💬
colorFrom: green
colorTo: emerald
sdk: docker
app_port: 8080
pinned: false
---

# بوابة الواتساب الدائمة 24/7 (مجانية وبدون بطاقة بنكية)

بوابة خفيفة ومستقلة عن سيرفر البث المباشر مبنية بـ `@whiskeysockets/baileys` و**Neon PostgreSQL** لحفظ جلسة الواتساب بشكل دائم.

## الإعداد السريع على Hugging Face Spaces (بدون بطاقة)
1. أنشئ **New Space** واختر **Docker** ← **Blank**، واجعله **Public**.
2. ارفع ملفات هذا المجلد داخل الـ Space.
3. من **Settings → Variables and secrets** أضف:
   - **Secret:** `DATABASE_URL` = رابط قاعدة Neon
   - **Secret:** `WA_API_KEY` = كلمة سر قوية من اختيارك (12+ حرف)
   - **Variable:** `DEFAULT_COUNTRY_CODE` = `967`
4. لمنع السكون، أضف رابط `https://USERNAME-SPACENAME.hf.space/health` في **cron-job.org** كل **10 دقائق**.
5. افتح `https://USERNAME-SPACENAME.hf.space/qr?key=YOUR_WA_API_KEY` لمسح الـ QR أو الربط بكود 8 أرقام.
