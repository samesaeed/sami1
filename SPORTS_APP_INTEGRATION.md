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

## 3. نظام المباريات والتشكيلات والبث (نفس نظام الاستراحة تماماً — بدون قنوات عشوائية)

> جميع المسارات التالية تقبل `Authorization: Bearer <token>` (للمستخدم المسجل) **أو** `X-Subscription-Code: <CODE>` (لأصحاب الشبكات).

### أ) باقة الشاشة الرئيسية الموحدة (`GET /api/app/home`)
- **ترجع في طلب واحد:**
  - `brandName`, `announcement`, `whatsappNumber`, `serverTime`
  - `matches`: **جدول مباريات اليوم** مدموجاً مع النتائج المباشرة وشعارات الأندية والبطولات وحقول التشكيلة والإحصائيات (`hasLineups365`, `hasStats365`) **والقنوات الناقلة الخاصة بكل مباراة** (`channels[]`, `channelId`, `channelName`, `commentator`).
  - `matchChannels`: قائمة القنوات الناقلة **المستخرجة حصرياً من مباريات الجدول فقط** (لا توجد قنوات عشوائية).
  - `highlights`: أحدث ملخصات وأهداف المباريات.

### ب) جدول المباريات التفصيلي (`GET /api/app/matches`)
- كل مباراة في `matches` تحتوي على نفس بيانات الاستراحة بالضبط:
  ```json
  {
    "id": "match_123",
    "game365Id": 4123456,
    "title": "ريال مدريد × برشلونة",
    "tournament": "الدوري الإسباني",
    "competitionLogo": "https://...",
    "time": "10:00 م",
    "status365Text": "مباشر",
    "gameTimeDisplay365": "65'",
    "isLive365": true,
    "isFinished365": false,
    "hasLineups365": true,
    "hasStats365": true,
    "firstTeam": "ريال مدريد",
    "firstTeamImage": "https://...",
    "firstTeamScore": "2",
    "secondTeam": "برشلونة",
    "secondTeamImage": "https://...",
    "secondTeamScore": "1",
    "channelId": "live_tv_beinsport1",
    "channelName": "beIN SPORTS 1 HD",
    "commentator": "عصام الشوالي",
    "channels": [
      {
        "channelId": "live_tv_beinsport1",
        "channelName": "beIN SPORTS 1 HD",
        "commentator": "عصام الشوالي",
        "url": ""
      }
    ]
  }
  ```

### ج) مركز المباراة — التشكيلة والملعب والإحصائيات والأحداث (`GET /api/app/match-center`)
- يمكنك الطلب بأي طريقة من التالية:
  - `GET /api/app/match-center?gameId=<game365Id>`
  - أو `GET /api/app/match-center?matchId=<match.id>`
  - أو `GET /api/app/match-center?team1=ريال مدريد&team2=برشلونة`
- **الاستجابة تحتوي على:**
  - `data`:
    - `homeTeam.lineup` و `awayTeam.lineup`: التشكيلة الرسمية (`formation` مثل `4-3-3`)، قائمة الأساسيين (`starters` مع إحداثيات الملعب `yardFormation.fieldLine` و `fieldSide`، ورقم القميص، والتقييم، والصورة، والجنسية، والعمر، والطول)، الاحتياط (`substitutes`)، الغائبين (`missing`)، والمدرب (`coach`).
    - `stats`: جميع إحصائيات المباراة (`homeValue`, `awayValue`, `homePct`, `awayPct`, `isPrimary`).
    - `events`: الخط الزمني للأحداث (أهداف، بطاقات، تبديلات، VAR).
    - `predictions`: تصويت الجماهير وتوقعات الفوز (`homePct`, `drawPct`, `awayPct`).
    - `topPerformers`: نجوم المباراة، الملعب (`venue`)، والحكم (`referee`).
  - `watchInfo`: بيانات القناة الناقلة للمباراة (`matchId`, `channelId`, `channelName`, `commentator`, `channels[]`) ليتمكن المستخدم من الضغط على زر **"مشاهدة البث المباشر"** مباشرة من داخل شاشة التشكيلة مثل الاستراحة تماماً.

### د) قنوات المباريات فقط وملخصات المباريات
- **قنوات الجدول فقط (بدون قنوات عشوائية):** `GET /api/app/channels`
- **الملخصات:** `GET /api/app/highlights?league=all`
- **الريلز/المقاطع القصيرة:** `GET /api/sport-shorts?category=all`

---

## 4. فتح بث المباراة مباشرة عند الضغط عليها (`POST /api/app/resolve-channel`)

عندما يضغط المستخدم على أي مباراة في الجدول (أو على زر قناة داخل البطاقة أو داخل شاشة التشكيلة):
- **Endpoint:** `POST /api/app/resolve-channel`
- **Body (JSON) — الطريقة الأسهل (بمعرف المباراة مباشرة):**
```json
{
  "matchId": "match.id",
  "optionIndex": 0,
  "autoProbe": true
}
```
- **أو بتمرير القناة المحددة من `match.channels` (عند وجود أكثر من قناة/معلق للمباراة):**
```json
{
  "matchId": "match.id",
  "channelId": "live_tv_beinsport1",
  "channelName": "beIN SPORTS 1 HD",
  "url": "match.url",
  "optionIndex": 0,
  "autoProbe": true
}
```
- **الاستجابة:**
```json
{
  "result": 0,
  "activeOptionIndex": 0,
  "selectedServerLabel": "FHD 1080p",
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

// 1) تسجيل يدوي / دخول / Google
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

export async function loginUser(identifier: string, password: string) {
  const data = await apiRequest<{ token: string; user: any }>('/api/app/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  authToken = data.token;
  return data;
}

export async function loginWithGoogleToken(idToken: string) {
  const data = await apiRequest<{ token: string; user: any }>('/api/app/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  authToken = data.token;
  return data;
}

// 2) جلب جدول المباريات مع نتائج 365Scores وقنوات البث الخاصة بها
export const fetchMatchesSchedule = () => apiRequest<any>('/api/app/matches');

// 3) جلب التشكيلة والإحصائيات والأحداث لمباراة
export const fetchMatchCenter = (match: { id: string; game365Id?: number | null; firstTeam?: string; secondTeam?: string }) => {
  const params = new URLSearchParams();
  if (match.game365Id) params.set('gameId', String(match.game365Id));
  if (match.id) params.set('matchId', match.id);
  if (match.firstTeam) params.set('team1', match.firstTeam);
  if (match.secondTeam) params.set('team2', match.secondTeam);
  return apiRequest<any>(`/api/app/match-center?${params.toString()}`);
};

// 4) فتح بث المباراة مباشرة عند الضغط عليها (أو اختيار قناة معينة منها)
export const watchMatch = (
  match: { id: string; channelId: string; channelName: string; url?: string },
  selectedChannel?: { channelId: string; channelName: string; url?: string },
  optionIndex = 0
) =>
  apiRequest<any>('/api/app/resolve-channel', {
    method: 'POST',
    body: JSON.stringify({
      matchId: match.id,
      channelId: selectedChannel?.channelId || match.channelId,
      channelName: selectedChannel?.channelName || match.channelName,
      url: selectedChannel?.url || match.url || '',
      optionIndex,
      autoProbe: true,
    }),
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

  Future<Map<String, dynamic>> getMatchesSchedule() async {
    final res = await http.get(Uri.parse('$baseUrl/api/app/matches'), headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> getMatchCenter({
    required String matchId,
    int? game365Id,
    String team1 = '',
    String team2 = '',
  }) async {
    final uri = Uri.parse('$baseUrl/api/app/match-center').replace(queryParameters: {
      'matchId': matchId,
      if (game365Id != null) 'gameId': game365Id.toString(),
      if (team1.isNotEmpty) 'team1': team1,
      if (team2.isNotEmpty) 'team2': team2,
    });
    final res = await http.get(uri, headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> watchMatch({
    required String matchId,
    String channelId = '',
    String channelName = '',
    String url = '',
    int optionIndex = 0,
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/resolve-channel'),
      headers: _headers,
      body: jsonEncode({
        'matchId': matchId,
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

