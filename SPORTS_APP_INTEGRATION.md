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

### هـ) التحقق برمز واتساب (OTP) عبر البوابة المستقلة
- **إرسال رمز التحقق:** `POST /api/app/whatsapp/send-otp` ← الجسم `{ "phone": "770000000" }` (يرجع `{ result: 0, phone, expiresInSeconds: 300 }`).
- **التحقق من الرمز:** `POST /api/app/whatsapp/verify-otp` ← الجسم `{ "phone": "770000000", "code": "123456" }` (يرجع `{ result: 0, verified: true, phone }`).

---

## 3. نظام المباريات والتشكيلات والبث (نفس نظام الاستراحة تماماً — بدون قنوات عشوائية)

> جميع المسارات التالية تقبل `Authorization: Bearer <token>` (للمستخدم المسجل) **أو** `X-Subscription-Code: <CODE>` (لأصحاب الشبكات).

### أ) باقة الشاشة الرئيسية الموحدة (`GET /api/app/home`)
- **ترجع في طلب واحد:**
  - `brandName`, `announcement`, `whatsappNumber`, `serverTime`
  - `matches`: **جدول مباريات اليوم** مدموجاً مع النتائج المباشرة وشعارات الأندية والبطولات وحقول التشكيلة والإحصائيات (`hasLineups365`, `hasStats365`) **والقنوات الناقلة الخاصة بكل مباراة** (`channels[]`, `channelId`, `channelName`, `commentator`).
  - `matchChannels`: قائمة القنوات الناقلة **المستخرجة حصرياً من مباريات الجدول فقط** (لا توجد قنوات عشوائية).
  - `highlights`: أحدث ملخصات وأهداف المباريات.

### ب) جدول المباريات التفصيلي والتقويم (`GET /api/app/matches?date=YYYY-MM-DD`)
- يدعم جلب مباريات **اليوم، الأيام السابقة، والأيام القادمة** عبر معامل `?date=YYYY-MM-DD` (بدون `?date` يجلب مباريات اليوم تلقائياً مدموجة من المصدر الأساسي و 365Scores).
- **كل مباراة** في `/api/app/home` و `/api/app/matches` تحتوي على `id` و `gameId` (رقم 365Scores) و `game365Id` و `channels[]` كاملة (حتى مباريات الأيام الأخرى ومباريات 365Scores يتم ربطها تلقائياً بقنواتها المناسبة):
  ```json
  {
    "id": "match_123",
    "gameId": 4123456,
    "game365Id": 4123456,
    "title": "ريال مدريد × برشلونة",
    "tournament": "الدوري الإسباني",
    "competitionId": 11,
    "competitionLogo": "https://...",
    "time": "10:00 م",
    "startTimeIso": "2026-11-26T20:00:00.000Z",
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
  - `GET /api/app/match-center?gameId=<gameId>`
  - أو `GET /api/app/match-center?matchId=<match.id>`
  - أو `GET /api/app/match-center?team1=ريال مدريد&team2=برشلونة`
- **الاستجابة تحتوي على:**
  - `data`: التشكيلة الرسمية (`homeTeam.lineup`, `awayTeam.lineup`)، الإحصائيات (`stats`)، الخط الزمني للأحداث (`events`)، توقعات الجماهير (`predictions`)، ونجوم المباراة والملعب والحكم (`topPerformers`, `venue`, `referee`).
  - `watchInfo`: بيانات القناة الناقلة للمباراة (`matchId`, `gameId`, `channelId`, `channelName`, `commentator`, `channels[]`) مضمونة دائماً حتى للمباريات القادمة من 365Scores فقط.

### د) قنوات المباريات فقط وملخصات المباريات
- **قنوات الجدول فقط (بدون قنوات عشوائية):** `GET /api/app/channels`
- **الملخصات:** `GET /api/app/highlights?league=all`
- **الريلز/المقاطع القصيرة:** `GET /api/sport-shorts?category=all`

---

## 4. فتح بث المباراة مباشرة عند الضغط عليها (`POST /api/app/resolve-channel`)

يدعم السيرفر الآن **الربط الذكي التلقائي (Smart Auto-Resolution)** لأي مباراة — سواء من سيرفرك أو من 365Scores فقط أو في أيام أخرى:
- **Endpoint:** `POST /api/app/resolve-channel`
- **Body (JSON):**
```json
{
  "matchId": "match.id",
  "gameId": 4123456,
  "channelId": "match.channelId",
  "channelName": "beIN SPORTS 1 HD",
  "team1": "ريال مدريد",
  "team2": "برشلونة",
  "tournament": "الدوري الإسباني",
  "url": "match.url",
  "optionIndex": 0,
  "autoProbe": true
}
```
*(يكفي إرسال `matchId` أو `gameId` أو `channelName` + `team1`/`team2` وسيتكفل السيرفر بالبحث الذكي في DramaLive و MASSTV وإرجاع البث تلقائياً).*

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
2. التوكن (`appToken`) مضاف تلقائياً داخل رابط `streamUrl` وداخل ملفات `.m3u8` والقطع `.ts`.
3. لتبديل الجودة أو السيرفر: اعرض قائمة `sources` للمستخدم، وعند اختيار مصدر آخر أرسل `optionIndex` الجديد إلى `/api/app/resolve-channel`.
4. إذا رجع `streamUrl: null` وكان `iframeUrl` غير فارغ، افتح `iframeUrl` في `WebView` أو `<iframe>`.

---

## 5. المسارات المكملة عبر السيرفر (الترتيب، الأخبار، الأندية، اللاعبين، التوقعات، التنبيهات)

> تمرير بيانات 365Scores عبر سيرفرك يحمي التطبيق من الحظر ويضمن سرعة الاستجابة عبر الكاش.

### أ) جدول الترتيب والبطولات (`GET /api/app/standings` و `GET /api/app/competitions`)
- `GET /api/app/competitions` ← قائمة الدوريات والبطولات الرئيسية مع شعاراتها وأرقامها.
- `GET /api/app/standings?competitionId=11` (أو `?tournament=الدوري الإسباني`).
- يرجع `competitions`, `competitionName`, `competitionLogo`, `rows[]` (الترتيب، الفريق، الشعار، لعب، فاز، تعادل، خسر، الأهداف، النقاط، الفورمة، منطقة التأهل/الهبوط) و `groups[]`.

### ب) الهدافين وصناع الأهداف وإحصائيات الدوري (`GET /api/app/top-scorers` و `GET /api/app/stats`)
- `GET /api/app/top-scorers?competitionId=7` (أو `?tournament=الدوري الإنجليزي`).
- يرجع مباشرة:
  - `topScorers[]`: ترتيب الهدافين، اسم اللاعب، صورته، ناديه وشعاره، جنسيته، مركزه، وعدد الأهداف (`value`) وركلات الجزاء (`secondaryStat`).
  - `topAssists[]`: ترتيب صانعي الأهداف.
  - `topRated[]`: الأعلى تقييماً.
  - `athleteTables[]`: جميع جداول إحصائيات اللاعبين (بطاقات، شباك نظيفة، تصديات، أهداف+صناعة...).
  - `teamTables[]`: إحصائيات الأندية (أقوى هجوم، أقوى دفاع، استحواذ، ركنيات...).

### ج) سوق الانتقالات والشائعات (`GET /api/app/transfers`)
- `GET /api/app/transfers?competitionId=7&status=all&limit=40`
- المعاملات الاختيارية:
  - `competitionId` (تصفية حسب الدوري) أو `teamId` / `competitorId` (انتقالات نادٍ معين)
  - `status`: `all` (الكل) أو `confirmed` (انتقالات تمت رسمياً) أو `rumors` (شائعات وتقارير)
- يرجع كل صفقة متضمنة: بيانات اللاعب (`athlete`)، النادي السابق (`fromTeam`)، النادي الجديد (`toTeam`)، القيمة/النوع (`price`)، الحالة (`statusName`, `isOfficial`)، وتاريخ العقد.

### د) البحث الشامل عن الأندية واللاعبين والبطولات (`GET /api/app/search`)
- `GET /api/app/search?q=الهلال` ← يرجع `{ clubs[], players[], competitions[] }` مع الشعارات والصور وأرقام المعرفات الجاهزة لفتح ملف النادي أو اللاعب.

### هـ) الأخبار الرياضية (`GET /api/app/news`)
- `GET /api/app/news?limit=25` (يدعم فلترة اختيارية `?competitors=...` أو `?competitions=...`).

### و) ملف النادي وملف اللاعب والمواجهات المباشرة
- **ملف النادي الكامل:** `GET /api/app/team/:teamId` (أو `?teamId=...`) ← يرجع معلومات النادي وألوانه وملعبه، وترتيبه الحالي في الدوري (`standing`)، وتشكيلة اللاعبين كاملة (`squad`)، وأحدث انتقالات النادي (`transfers`)، والمباريات السابقة والقادمة (`recentMatches`, `upcomingMatches`).
- **ملف اللاعب:** `GET /api/app/player/:athleteId` (أو `?athleteId=...`) ← الاسم، الصورة، المركز، النادي، الجنسية، العمر، الطول، وإحصائيات الموسم.
- **سجل المواجهات المباشرة (H2H):** `GET /api/app/h2h?gameId=...` (أو `?team1=...&team2=...`) ← إحصائيات الفوز والتعادل والمواجهات السابقة.

### د) مسابقة التوقعات ولوحة المتصدرين (محفوظة في قاعدة بيانات السيرفر)
- **إرسال أو تعديل توقع (`POST /api/app/predictions` — يتطلب تسجيل دخول المستخدم):**
  ```json
  {
    "gameId": 4123456,
    "matchId": "match_123",
    "homeTeam": "ريال مدريد",
    "awayTeam": "برشلونة",
    "homeLogo": "https://...",
    "awayLogo": "https://...",
    "tournament": "الدوري الإسباني",
    "matchStartTime": "2026-11-26T20:00:00.000Z",
    "predictedHomeScore": 2,
    "predictedAwayScore": 1
  }
  ```
  - السيرفر يغلق تعديل التوقع تلقائياً بعد بداية المباراة ويحسب النقاط تلقائياً عند نهايتها (`+10` نقاط للنتيجة المطابقة، `+3` نقاط لتوقع الفائز/التعادل الصحيح).
- **توقعات المستخدم ونقاطه (`GET /api/app/predictions` — يتطلب تسجيل دخول المستخدم):** يرجع `{ points, rank, totalPredictions, correctPredictions, exactPredictions, predictions[] }`.
- **لوحة المتصدرين (`GET /api/app/leaderboard?limit=30`):** يرجع `{ leaderboard[], myRank }`.

### هـ) التنبيهات اللحظية للأهداف والمباريات + ربط إشعارات الدفع (Push)
- **جلب آخر التنبيهات (`GET /api/app/notifications?since=<ISO_TIMESTAMP>`):** يرجع تنبيهات الأهداف (`goal`)، انطلاق المباراة (`kickoff`)، البطاقات الحمراء (`red_card`)، نهاية المباراة (`fulltime`)، وإعلانات الإدارة (`announcement`).
- **البث الفوري للتنبيهات عبر SSE (`GET /api/app/notifications/stream`):** قناة Server-Sent Events ترسل `event: alert` فور تسجيل هدف أو حدوث تغيير مباشر.
- **حفظ رمز الإشعارات (`POST /api/app/push-token` — يتطلب تسجيل دخول المستخدم):** `{ "token": "FCM_OR_DEVICE_TOKEN", "platform": "android" }`.

---

## 6. كود ربط جاهز للاستخدام في تطبيقك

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

export const sendWhatsAppOtp = (phone: string) =>
  apiRequest<{ result: number; phone: string; expiresInSeconds: number }>('/api/app/whatsapp/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });

export const verifyWhatsAppOtp = (phone: string, code: string) =>
  apiRequest<{ result: number; verified: boolean; phone: string }>('/api/app/whatsapp/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, code }),
  });

// 2) جلب جدول المباريات لأي تاريخ (YYYY-MM-DD) مع نتائج 365Scores وقنوات البث
export const fetchMatchesSchedule = (date?: string) =>
  apiRequest<any>(date ? `/api/app/matches?date=${encodeURIComponent(date)}` : '/api/app/matches');

// 3) جلب التشكيلة والإحصائيات والأحداث لمباراة
export const fetchMatchCenter = (match: { id: string; gameId?: number | null; game365Id?: number | null; firstTeam?: string; secondTeam?: string }) => {
  const params = new URLSearchParams();
  const gid = match.gameId || match.game365Id;
  if (gid) params.set('gameId', String(gid));
  if (match.id) params.set('matchId', match.id);
  if (match.firstTeam) params.set('team1', match.firstTeam);
  if (match.secondTeam) params.set('team2', match.secondTeam);
  return apiRequest<any>(`/api/app/match-center?${params.toString()}`);
};

// 4) فتح بث أي مباراة مباشرة (يدعم أيضاً مباريات 365Scores وأيام أخرى تلقائياً)
export const watchMatch = (
  match: { id: string; gameId?: number | null; game365Id?: number | null; firstTeam?: string; secondTeam?: string; tournament?: string; channelId?: string; channelName?: string; url?: string },
  selectedChannel?: { channelId: string; channelName: string; url?: string },
  optionIndex = 0
) =>
  apiRequest<any>('/api/app/resolve-channel', {
    method: 'POST',
    body: JSON.stringify({
      matchId: match.id,
      gameId: match.gameId || match.game365Id || undefined,
      team1: match.firstTeam,
      team2: match.secondTeam,
      tournament: match.tournament,
      channelId: selectedChannel?.channelId || match.channelId || '',
      channelName: selectedChannel?.channelName || match.channelName || '',
      url: selectedChannel?.url || match.url || '',
      optionIndex,
      autoProbe: true,
    }),
  });

// 5) الترتيب، الأخبار، النادي، اللاعب، التوقعات، والتنبيهات
export const fetchStandings = (competitionId: number) =>
  apiRequest<any>(`/api/app/standings?competitionId=${competitionId}`);

export const fetchNews = (limit = 25) => apiRequest<any>(`/api/app/news?limit=${limit}`);
export const fetchTeamProfile = (teamId: number) => apiRequest<any>(`/api/app/team/${teamId}`);
export const fetchPlayerProfile = (athleteId: number) => apiRequest<any>(`/api/app/player/${athleteId}`);
export const fetchH2H = (gameId: number) => apiRequest<any>(`/api/app/h2h?gameId=${gameId}`);
export const submitPrediction = (payload: {
  gameId: number;
  matchId?: string;
  homeTeam: string;
  awayTeam: string;
  predictedHomeScore: number;
  predictedAwayScore: number;
  matchStartTime?: string;
}) => apiRequest<any>('/api/app/predictions', { method: 'POST', body: JSON.stringify(payload) });
export const fetchMyPredictions = () => apiRequest<any>('/api/app/predictions');
export const fetchLeaderboard = () => apiRequest<any>('/api/app/leaderboard');
export const fetchNotifications = (since?: string) =>
  apiRequest<any>(since ? `/api/app/notifications?since=${encodeURIComponent(since)}` : '/api/app/notifications');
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

  Future<Map<String, dynamic>> sendWhatsAppOtp(String phone) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/whatsapp/send-otp'),
      headers: _headers,
      body: jsonEncode({'phone': phone}),
    );
    final data = jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception(data['error'] ?? 'فشل إرسال رمز التحقق');
    return data;
  }

  Future<Map<String, dynamic>> verifyWhatsAppOtp(String phone, String code) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/whatsapp/verify-otp'),
      headers: _headers,
      body: jsonEncode({'phone': phone, 'code': code}),
    );
    final data = jsonDecode(res.body);
    if (res.statusCode >= 400) throw Exception(data['error'] ?? 'رمز التحقق غير صحيح');
    return data;
  }

  Future<Map<String, dynamic>> getMatchesSchedule({String? date}) async {
    final uri = Uri.parse('$baseUrl/api/app/matches').replace(
      queryParameters: date != null && date.isNotEmpty ? {'date': date} : null,
    );
    final res = await http.get(uri, headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> getMatchCenter({
    required String matchId,
    int? gameId,
    String team1 = '',
    String team2 = '',
  }) async {
    final uri = Uri.parse('$baseUrl/api/app/match-center').replace(queryParameters: {
      'matchId': matchId,
      if (gameId != null) 'gameId': gameId.toString(),
      if (team1.isNotEmpty) 'team1': team1,
      if (team2.isNotEmpty) 'team2': team2,
    });
    final res = await http.get(uri, headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> watchMatch({
    required String matchId,
    int? gameId,
    String team1 = '',
    String team2 = '',
    String tournament = '',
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
        if (gameId != null) 'gameId': gameId,
        if (team1.isNotEmpty) 'team1': team1,
        if (team2.isNotEmpty) 'team2': team2,
        if (tournament.isNotEmpty) 'tournament': tournament,
        'channelId': channelId,
        'channelName': channelName,
        'url': url,
        'optionIndex': optionIndex,
        'autoProbe': true,
      }),
    );
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> getStandings(int competitionId) async {
    final res = await http.get(
      Uri.parse('$baseUrl/api/app/standings?competitionId=$competitionId'),
      headers: _headers,
    );
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> getNews({int limit = 25}) async {
    final res = await http.get(Uri.parse('$baseUrl/api/app/news?limit=$limit'), headers: _headers);
    return jsonDecode(res.body);
  }

  Future<Map<String, dynamic>> submitPrediction({
    required int gameId,
    String matchId = '',
    required String homeTeam,
    required String awayTeam,
    required int predictedHomeScore,
    required int predictedAwayScore,
    String matchStartTime = '',
  }) async {
    final res = await http.post(
      Uri.parse('$baseUrl/api/app/predictions'),
      headers: _headers,
      body: jsonEncode({
        'gameId': gameId,
        'matchId': matchId,
        'homeTeam': homeTeam,
        'awayTeam': awayTeam,
        'predictedHomeScore': predictedHomeScore,
        'predictedAwayScore': predictedAwayScore,
        'matchStartTime': matchStartTime,
      }),
    );
    return jsonDecode(res.body);
  }
}
```


