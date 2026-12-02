# دليل ربط التطبيق الجاهز بالسيرفر وبوابة الواتساب (WhatsApp OTP + الإضافات الجديدة)

> **تعليمات للمطوّر أو أداة بناء التطبيق:**  
> التطبيق الرياضي مبني وجاهز مسبقاً؛ **لا تقم بإعادة بناء التطبيق أو تغيير تصميمه الأساسي**. فقط نفّذ الربط البرمجي الموضح في هذا الملف على الشاشات الموجودة أو أضف المسارات الناقصة مباشرة.

---

## 1. إعدادات الاتصال الأساسية (Base URL & Headers)

- **رابط السيرفر الأساسي (`BASE_URL`):**  
  `https://ais-pre-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app`  
  *(عند نشر السيرفر الرئيسي على رابط Production / Cloud Run خاص بك، استبدل الرابط برابط السيرفر العام).*
- **الترويسات المطلوبة في كل طلب:**
```http
Content-Type: application/json
User-Agent: SamiPlusSportsApp/1.0
Authorization: Bearer <TOKEN_IF_LOGGED_IN>
```
> **ملاحظة أمنية مهمة:** التطبيق يتصل بـ **السيرفر الرئيسي فقط** ولا يتصل أبداً ببوابة الواتساب الخارجية مباشرة ولا يحتاج أي `WA_API_KEY`.

---

## 2. ربط التحقق عبر الواتساب (WhatsApp OTP)

### أ) إرسال رمز التحقق إلى واتساب المستخدم
- **Endpoint:** `POST /api/app/whatsapp/send-otp`
- **Request Body:**
```json
{
  "phone": "770000000",
  "type": "signup"
}
```
*(المعامل `type` اختياري: `"signup"` لتفعيل الحساب الجديد وهو الافتراضي، أو `"reset_password"` لاستعادة كلمة المرور — يختار السيرفر القالب المناسب تلقائياً. يقبل الرقم بالصيغة المحلية أو الدولية).*

- **Success Response (`200 OK`):**
```json
{
  "result": 0,
  "phone": "967770000000",
  "type": "signup",
  "expiresInSeconds": 300,
  "message": "تم إرسال رمز التحقق عبر واتساب بنجاح"
}
```
- **Error Responses:**
  - `400`: رقم الهاتف غير صالح.
  - `429`: تم إرسال أكثر من 3 رموز خلال 10 دقائق (أظهر رسالة للمستخدم بالانتظار).
  - `503`: البوابة غير متصلة حالياً.

### ب) التحقق من الرمز الذي أدخله المستخدم
- **Endpoint:** `POST /api/app/whatsapp/verify-otp`
- **Request Body:**
```json
{
  "phone": "770000000",
  "code": "123456"
}
```
- **Success Response (`200 OK`):**
```json
{
  "result": 0,
  "verified": true,
  "phone": "967770000000",
  "type": "signup",
  "resetToken": "wrst_...",
  "message": "تم التحقق من رقم الواتساب بنجاح"
}
```
- **Error Responses:**
  - `400`: رمز التحقق غير صحيح أو منتهي الصلاحية (الصلاحية 5 دقائق).
  - `429`: تم تجاوز عدد المحاولات الخاطئة (5 محاولات).

### ج) استعادة كلمة المرور عبر الواتساب
- **الخطوة 1:** استدعِ `POST /api/app/whatsapp/send-otp` مع `{ "phone": "...", "type": "reset_password" }`.
- **الخطوة 2:** إما إرسال `{ phone, code, newPassword }` مباشرة إلى `POST /api/app/whatsapp/reset-password`، أو التحقق أولاً عبر `verify-otp` ثم إرسال `{ phone, resetToken, newPassword }`.
- **Endpoint:** `POST /api/app/whatsapp/reset-password`
- **Success Response (`200 OK`):** يرجع `{ "result": 0, "message": "تم تغيير كلمة المرور بنجاح" }` ويرسل السيرفر رسالة تأكيد الأمان (`password_changed`) تلقائياً.

### د) تذكير المباراة وتنبيهات السيرفر التلقائية
- **تذكير مباراة (للمستخدم المسجل):** `POST /api/app/whatsapp/match-reminder` (يتطلب `Authorization: Bearer <token>`) ويرسل `{ "homeTeam": "...", "awayTeam": "...", "league": "..." }`.
- **تلقائياً من السيرفر:** يرسل السيرفر رسالة الترحيب (`welcome`) عند التسجيل برقم هاتف، وتنبيه الأمان (`new_login`) عند الدخول من `deviceId` جديد، ورسالة `vip_activated` عند ترقية الباقة من لوحة التحكم.

### هـ) آلية الربط المطلوبة في شاشة التسجيل / تأكيد الرقم:
1. عندما يُدخل المستخدم رقم الجوال ويضغط **"إرسال رمز عبر واتساب"**: استدعِ `POST /api/app/whatsapp/send-otp` مع `type: "signup"` (أو `"reset_password"` في شاشة نسيت كلمة المرور).
2. عند نجاح الطلب (`result === 0`)، أظهر حقل إدخال من **6 أرقام** + عداد تنازلي (`expiresInSeconds = 300` ثانية) وزر **"إعادة الإرسال"** (يتفعل بعد 60 ثانية).
3. عند ضغط **"تحقق"**: استدعِ `POST /api/app/whatsapp/verify-otp`.
4. عند عودة `verified: true`، أكمل تسجيل المستخدم عبر `POST /api/app/register` (بإرسال `phone` الموثق العائد من السيرفر).

---

## 3. دوال جاهزة للنسخ والربط المباشر

### أولاً: إذا كان التطبيق مبنياً بـ React / React Native / TypeScript:
```ts
const BASE_URL = 'https://ais-pre-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app';

async function postAppApi<T>(path: string, body: Record<string, any>, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'SamiPlusSportsApp/1.0',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok || data.result !== 0) {
    throw new Error(data.error || 'تعذر تنفيذ الطلب');
  }
  return data;
}

export const sendWhatsAppOtp = (phone: string, type: 'signup' | 'reset_password' = 'signup') =>
  postAppApi<{ result: number; phone: string; type: string; expiresInSeconds: number; message: string }>(
    '/api/app/whatsapp/send-otp',
    { phone, type }
  );

export const verifyWhatsAppOtp = (phone: string, code: string) =>
  postAppApi<{ result: number; verified: boolean; phone: string; resetToken: string; message: string }>(
    '/api/app/whatsapp/verify-otp',
    { phone, code }
  );

export const resetPasswordWithWhatsApp = (phone: string, newPassword: string, proof: { code?: string; resetToken?: string }) =>
  postAppApi<{ result: number; message: string }>(
    '/api/app/whatsapp/reset-password',
    { phone, newPassword, ...proof }
  );

export const sendMatchReminderWhatsApp = (
  token: string,
  match: { homeTeam: string; awayTeam: string; league: string }
) =>
  postAppApi<{ result: number; message: string }>(
    '/api/app/whatsapp/match-reminder',
    match,
    token
  );
```

### ثانياً: إذا كان التطبيق مبنياً بـ Flutter (Dart):
```dart
Future<Map<String, dynamic>> sendWhatsAppOtp(String phone) async {
  final res = await http.post(
    Uri.parse('$baseUrl/api/app/whatsapp/send-otp'),
    headers: _headers,
    body: jsonEncode({'phone': phone}),
  );
  final data = jsonDecode(res.body);
  if (res.statusCode >= 400 || data['result'] != 0) {
    throw Exception(data['error'] ?? 'فشل إرسال رمز التحقق');
  }
  return data;
}

Future<Map<String, dynamic>> verifyWhatsAppOtp(String phone, String code) async {
  final res = await http.post(
    Uri.parse('$baseUrl/api/app/whatsapp/verify-otp'),
    headers: _headers,
    body: jsonEncode({'phone': phone, 'code': code}),
  );
  final data = jsonDecode(res.body);
  if (res.statusCode >= 400 || data['result'] != 0) {
    throw Exception(data['error'] ?? 'رمز التحقق غير صحيح');
  }
  return data;
}
```

---

## 4. التحقق من ربط بقية الميزات الرياضية الجديدة في السيرفر

إذا لم تكن هذه المسارات مربوطة بعد في التطبيق الجاهز، أضفها فقط في شاشاتها المخصصة:
- **البطولات الشائعة:** `GET /api/app/competitions`
- **الهدافين وصناع الأهداف وإحصائيات الدوري:** `GET /api/app/top-scorers?competitionId=7` و `GET /api/app/stats?competitionId=7`
- **سوق الانتقالات:** `GET /api/app/transfers?competitionId=7&status=all&limit=40` (`status` = `all` | `confirmed` | `rumors`)
- **البحث الشامل (أندية، لاعبين، بطولات):** `GET /api/app/search?q=الهلال`
- **ملف النادي المحدّث:** `GET /api/app/team/:teamId` *(يرجع `standing` الترتيب الحالي و`transfers` الانتقالات و`squad` التشكيلة)*
- **دليل المسارات الحي من السيرفر:** `GET /api/app/guide`
