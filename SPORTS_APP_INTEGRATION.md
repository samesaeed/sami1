# دليل الربط الشامل لتطبيق الرياضة مع السيرفر (بدون Firebase أو Supabase)

هذا الملف يحتوي على كل ما يحتاجه تطبيقك الرياضي (سواء Flutter / Android / React Native / Web) للربط الكامل مع هذا السيرفر:
- **تسجيل الدخول وإنشاء الحسابات يدوياً** (الاسم + الإيميل أو الهاتف + كلمة المرور) وحفظ المستخدمين في قاعدة بيانات السيرفر مباشرة.
- **تسجيل الدخول عبر Google** بدون Firebase (السيرفر يتحقق من التوكن مع Google مباشرة ويحفظ المستخدم في قاعدة بيانات السيرفر).
- **جلب المباريات الحية، نتائج 365Scores، التشكيلات والإحصائيات، الملخصات، القنوات الرياضية، وتشغيل البث المباشر**.

---

## 1. رابط السيرفر الأساسي (Base URL) و الترويسات (Headers)

- **رابط السيرفر المشترك (Shared / Production URL):**
  `https://ais-pre-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app`
- *(أثناء التجربة في التطوير فقط: `https://ais-dev-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app`)*

### الترويسات المطلوبة في كل طلب بعد تسجيل الدخول:
```http
Content-Type: application/json
Authorization: Bearer <TOKEN_FROM_LOGIN_OR_REGISTER>
User-Agent: SamiPlusSportsApp/1.0
```
*(ملاحظة مهمة: في تطبيقات الجوال لا ترسل User-Agent فارغاً أو يحتوي على `java/`؛ استخدم اسماً واضحاً لتطبيقك مثل `SamiPlusSportsApp/1.0`).*

*(ملاحظة لتطبيقات الويب المستضافة على دومين خاص: أضف دومين تطبيق الويب في متغير البيئة `ALLOWED_APP_ORIGINS` داخل إعدادات السيرفر).*

---

## 2. نظام الحسابات والتسجيل (بدون Firebase / Supabase)

### أ) إنشاء حساب يدوي جديد
- **Endpoint:** `POST /api/app/register`
- **Body (JSON):**
```json
{
  "name": "أحمد محمد",
  "email": "ahmed@example.com",
  "phone": "770000000",
  "password": "StrongPassword123",
  "deviceId": "android-device-unique-id"
}
```
*(يكفي إرسال `email` أو `phone` أو كليهما مع `name` و `password`).*

- **الاستجابة (`201 Created`):**
```json
{
  "result": 0,
  "token": "spapp_...",
  "user": {
    "id": "usr_...",
    "name": "أحمد محمد",
    "email": "ahmed@example.com",
    "phone": "770000000",
    "provider": "manual",
    "status": "active",
    "planName": "الباقة المجانية",
    "favorites": []
  }
}
```

### ب) تسجيل الدخول اليدوي
- **Endpoint:** `POST /api/app/login`
- **Body (JSON):**
```json
{
  "identifier": "ahmed@example.com",
  "password": "StrongPassword123",
  "deviceId": "android-device-unique-id"
}
```
*(الحقل `identifier` يقبل البريد الإلكتروني أو رقم الهاتف).*

### ج) تسجيل الدخول عبر Google (بدون Firebase)
1. في تطبيقك (Flutter `google_sign_in` أو Android Credential Manager أو Web Google Identity Services)، يحصل التطبيق على `idToken` (أو `accessToken`) بعد موافقة المستخدم على حسابه في Google.
2. يرسل التطبيق هذا التوكن مباشرة إلى سيرفرك:
- **Endpoint:** `POST /api/app/auth/google`
- **Body (JSON):**
```json
{
  "idToken": "GOOGLE_ID_TOKEN_HERE",
  "deviceId": "android-device-unique-id"
}
```
*(أو أرسل `"accessToken": "..."` بدلاً من `idToken`).*
3. السيرفر يتحقق من التوكن مع خوادم Google الرسمية، ينشئ أو يحدث حساب المستخدم في قاعدة بيانات السيرفر (`app-users.json`)، ويعيد نفس شكل الاستجابة (`{ result: 0, token: "spapp_...", isNewUser, user }`).
*(اختياري للأمان الإضافي: أضف `GOOGLE_CLIENT_ID` في Secrets بالسيرفر ليطابق السيرفر حقل `aud` مع تطبيقك).*

### د) جلب بيانات الحساب الحالي / حفظ المفضلة / تسجيل الخروج
- `GET /api/app/me` ← يرجع `{ result: 0, user }` (يتطلب `Authorization: Bearer <token>`).
- `POST /api/app/favorites` ← الجسم `{ "favorites": ["channel_id_1", "channel_id_2"] }`.
- `POST /api/app/logout` ← يلغي التوكن الحالي.

---

## 3. بيانات الرياضة والمباريات والقنوات

> جميع المسارات التالية تقبل `Authorization: Bearer <token>` (للمستخدم المسجل) **أو** `X-Subscription-Code: <CODE>` (لأصحاب الشبكات).

### أ) باقة الشاشة الرئيسية الموحدة (طلب واحد شامل وسريع)
- **Endpoint:** `GET /api/app/home`
- **يرجع:**
  - `brandName`, `announcement`, `whatsappNumber`, `serverTime`
  - `matches`: مباريات اليوم مدموجة مع النتائج المباشرة وشعارات الأندية والبطولات من 365Scores
  - `highlights`: أحدث ملخصات وأهداف المباريات
  - `sportsChannels`: القنوات الرياضية الرئيسية جاهزة للعرض

### ب) جدول المباريات المباشرة
- **Endpoint:** `GET /api/app/matches`
- كل مباراة تحتوي على: `id`, `title`, `tournament`, `time`, `channelId`, `url`, `firstTeam`, `firstTeamImage`, `firstTeamScore`, `secondTeam`, `secondTeamImage`, `secondTeamScore`, `game365Id`, `status365Text`, `gameTimeDisplay365`, `isLive365`.

### ج) مركز المباراة (365Scores — التشكيلات والإحصائيات والأحداث)
- **Endpoint:** `GET /api/app/match-center?gameId=<game365Id>`
- أو بالبحث بأسماء الفريقين: `GET /api/app/match-center?team1=ريال مدريد&team2=برشلونة`

### د) ملخصات المباريات والمقاطع القصيرة
- **الملخصات:** `GET /api/app/highlights?league=all`
- **الريلز/المقاطع القصيرة:** `GET /api/sport-shorts?category=all`

### هـ) الباقات والقنوات والبحث
- **القنوات الرياضية (MASSTV + القنوات الخاصة):** `GET /api/app/channels?categoryId=442`
- **كل الباقات:** `GET /api/topics?type=tv`
- **قنوات باقة معينة:** `GET /api/channels?topicId=<TOPIC_ID>`
- **البحث السريع الشامل:** `GET /api/quick-search?q=bein`

---

## 4. تشغيل البث المباشر وتبديل السيرفرات والجودات

عندما يضغط المستخدم على مباراة أو قناة لمشاهدتها:
- **Endpoint:** `POST /api/app/resolve-channel`
- **Body (JSON):**
```json
{
  "channelId": "معرف_القناة_من_المباراة_أو_القائمة",
  "channelName": "beIN Sports 1",
  "url": "حقل_url_إن_وجد",
  "optionIndex": 0,
  "autoProbe": true
}
```
- **الاستجابة:**
```json
{
  "result": 0,
  "activeOptionIndex": 0,
  "selectedServerLabel": "beIN Sports 1 FHD",
  "streamUrl": "https://.../api/stream-proxy?s=...&appToken=spapp_...",
  "mediaType": "hls",
  "iframeUrl": null,
  "options": [
    { "index": 0, "label": "FHD 1080p", "quality": "FHD", "healthy": true, "latencyMs": 14 }
  ],
  "sources": [
    { "index": 0, "label": "FHD 1080p", "quality": "FHD", "url": "https://.../api/stream-proxy?...", "mediaType": "hls" }
  ]
}
```

### طريقة التشغيل في المشغل:
1. مرر `streamUrl` مباشرة إلى **ExoPlayer / Media3** (Android / Flutter `media_kit` / `video_player`) أو **AVPlayer** (iOS) أو **Hls.js** (Web).
2. التوكن (`appToken`) مضاف تلقائياً داخل رابط `streamUrl` وداخل ملفات `.m3u8` والقطع `.ts`، لذا سيعمل البث مباشرة دون تعقيد.
3. لتبديل الجودة أو السيرفر: اعرض قائمة `sources` للمستخدم، وعند اختيار مصدر آخر أرسل `optionIndex` الجديد إلى `/api/app/resolve-channel` أو شغّل `sources[i].url` مباشرة إذا كان متوفراً.
4. إذا رجع `streamUrl: null` وكان `iframeUrl` غير فارغ، افتح `iframeUrl` في `WebView` أو `<iframe>`.

---

## 5. كود ربط جاهز للاستخدام في تطبيقك

### مثال TypeScript / JavaScript (React / React Native / Web)
```ts
const BASE_URL = 'https://ais-pre-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app';
let authToken = '';

export function setAppToken(token: string) {
  authToken = token;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// 1) تسجيل يدوي
export async function registerUser(name: string, emailOrPhone: string, password: string) {
  const isEmail = emailOrPhone.includes('@');
  const data = await apiRequest<{ token: string; user: any }>('/api/app/register', {
    method: 'POST',
    body: JSON.stringify({
      name,
      email: isEmail ? emailOrPhone : '',
      phone: isEmail ? '' : emailOrPhone,
      password,
    }),
  });
  authToken = data.token;
  return data;
}

// 2) دخول يدوي
export async function loginUser(identifier: string, password: string) {
  const data = await apiRequest<{ token: string; user: any }>('/api/app/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  authToken = data.token;
  return data;
}

// 3) دخول Google (بدون Firebase)
export async function loginWithGoogleToken(idToken: string) {
  const data = await apiRequest<{ token: string; user: any }>('/api/app/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  authToken = data.token;
  return data;
}

// 4) جلب الرئيسية (مباريات + ملخصات + قنوات)
export const fetchHomeData = () => apiRequest<any>('/api/app/home');

// 5) تشغيل قناة أو مباراة
export const resolveStream = (channelId: string, channelName: string, url = '', optionIndex = 0) =>
  apiRequest<any>('/api/app/resolve-channel', {
    method: 'POST',
    body: JSON.stringify({ channelId, channelName, url, optionIndex, autoProbe: true }),
  });
```

### مثال Flutter (Dart)
```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

class SportsServerApi {
  static const String baseUrl =
      'https://ais-pre-jlyk2c66f3e3cv4tc5vka2-140697795144.europe-west2.run.app';
  String? token;

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        'User-Agent': 'SamiPlusSportsApp/1.0 (Flutter)',
        if (token != null && token!.isNotEmpty) 'Authorization': 'Bearer $token',
      };

  Future<Map<String, dynamic>> register({
    required String name,
    String email = '',
    String phone = '',
    required String password,
    String deviceId = '',
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/register'),
      headers: _headers,
      body: jsonEncode({
        'name': name,
        'email': email,
        'phone': phone,
        'password': password,
        'deviceId': deviceId,
      }),
    );
    final data = jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception(data['error'] ?? 'فشل التسجيل');
    token = data['token'];
    return data;
  }

  Future<Map<String, dynamic>> login({
    required String identifier,
    required String password,
    String deviceId = '',
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/login'),
      headers: _headers,
      body: jsonEncode({
        'identifier': identifier,
        'password': password,
        'deviceId': deviceId,
      }),
    );
    final data = jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception(data['error'] ?? 'فشل الدخول');
    token = data['token'];
    return data;
  }

  Future<Map<String, dynamic>> loginWithGoogle(String idToken, {String deviceId = ''}) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/auth/google'),
      headers: _headers,
      body: jsonEncode({'idToken': idToken, 'deviceId': deviceId}),
    );
    final data = jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception(data['error'] ?? 'فشل الدخول بجوجل');
    token = data['token'];
    return data;
  }

  Future<Map<String, dynamic>> getHome() async {
    final res = await http.get(Uri.parse('$baseUrl/api/app/home'), headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> resolveChannel({
    required String channelId,
    required String channelName,
    String url = '',
    int optionIndex = 0,
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/resolve-channel'),
      headers: _headers,
      body: jsonEncode({
        'channelId': channelId,
        'channelName': channelName,
        'url': url,
        'optionIndex': optionIndex,
        'autoProbe': true,
      }),
    );
    return jsonDecode(res.body);
  }
}
```
