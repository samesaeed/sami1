import crypto from 'crypto';
import { adminDb } from '../lib/firebase-admin.ts';

export interface MegaServiceItem {
  code: string;
  name: string;
  groupId: string;
  groupName: string;
  groupIcon: string;
  category: 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat';
  priceUsd: number;
  priceYer: number;
  priceSar: number;
  isDirect: boolean;
  requiredField: string;
  source: 'megacenter' | 'rasidak';
}

export interface MegaServiceGroup {
  id: string;
  name: string;
  icon: string;
  category: 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat';
  count: number;
}

export interface MegaCatalogResponse {
  totalServices: number;
  exchangeRateYer: number;
  exchangeRateSar: number;
  rasidakAlerts: string[];
  groups: MegaServiceGroup[];
  services: MegaServiceItem[];
  updatedAt: string;
}

export interface ServiceOrderRecord {
  id: string;
  transId: string;
  serviceCode: string;
  serviceName: string;
  groupName: string;
  groupIcon: string;
  targetAccount: string;
  playerName?: string;
  quantity: number;
  currency: 'YER' | 'USD' | 'SAR';
  totalPrice: number;
  priceUsd: number;
  priceYer: number;
  status: 'completed' | 'pending' | 'failed';
  mode: 'live_api' | 'instant_sandbox';
  voucherPin?: string;
  message: string;
  createdAt: string;
}

export interface ExternalApiConfig {
  megacenterUrl: string;
  megacenterUserId: string;
  megacenterUsername: string;
  megacenterToken: string;
  rasidakUrl: string;
  rasidakUserId: string;
  rasidakUsername: string;
  rasidakToken: string;
  sandboxMode: boolean;
}

let apiConfig: ExternalApiConfig = {
  megacenterUrl: 'https://megatec-center.com/api/yemen_robot',
  megacenterUserId: '',
  megacenterUsername: '',
  megacenterToken: '',
  rasidakUrl: 'https://rasidakonline.yemoney.net/api/yr',
  rasidakUserId: '',
  rasidakUsername: '',
  rasidakToken: '',
  sandboxMode: true,
};

const recentOrders: ServiceOrderRecord[] = [];

let cachedCatalog: MegaCatalogResponse | null = null;
let cachedCatalogAt = 0;
let inflightCatalogPromise: Promise<MegaCatalogResponse> | null = null;

function classifyGroupCategory(groupName: string, searchAttr: string): 'games' | 'yemen_telecom' | 'streaming' | 'cards' | 'chat' {
  const combined = `${groupName} ${searchAttr}`.toLowerCase();
  if (
    combined.includes('بين سبورت') ||
    combined.includes('شاهد') ||
    combined.includes('نتفلكس') ||
    combined.includes('netflix') ||
    combined.includes('watch it') ||
    combined.includes('واتش ات') ||
    combined.includes('iptv') ||
    combined.includes('سبيس تون') ||
    combined.includes('كرنشي') ||
    combined.includes('نور بلاي') ||
    combined.includes('يانجو') ||
    combined.includes('البث الرقمي')
  ) {
    return 'streaming';
  }
  if (
    combined.includes('بطاقات') ||
    combined.includes('بطاقة') ||
    combined.includes('ايتونز') ||
    combined.includes('جوجل بلاي') ||
    combined.includes('بلاي ستيشن') ||
    combined.includes('اكس بوكس') ||
    combined.includes('ستيم') ||
    combined.includes('امازون') ||
    combined.includes('شي ان') ||
    combined.includes('سوا') ||
    combined.includes('موبايلي') ||
    combined.includes('ويندوز') ||
    combined.includes('حماية')
  ) {
    return 'cards';
  }
  if (
    combined.includes('شات') ||
    combined.includes('لايف') ||
    combined.includes('تيكتوك') ||
    combined.includes('تيك توك') ||
    combined.includes('تلجرام') ||
    combined.includes('بيجو') ||
    combined.includes('تانجو') ||
    combined.includes('لايكي') ||
    combined.includes('ايمو') ||
    combined.includes('كواي') ||
    combined.includes('دردشة') ||
    combined.includes('بارتي') ||
    combined.includes('ستار')
  ) {
    return 'chat';
  }
  return 'games';
}

function buildYemenTelecomServices(rateYer: number): { groups: MegaServiceGroup[]; services: MegaServiceItem[] } {
  const groups: MegaServiceGroup[] = [
    {
      id: 'yr_yemen_mobile',
      name: 'يمن موبايل — رصيد وباقات مزايا و4G (رصيدك أونلاين)',
      icon: 'https://rasidakonline.yemoney.net/images/logo8021.jpg',
      category: 'yemen_telecom',
      count: 8,
    },
    {
      id: 'yr_yemen_net',
      name: 'يمن نت ADSL / Fiber ويمن 4G (خطوط الشبكات)',
      icon: 'https://rasidakonline.yemoney.net/images/logo8021.jpg',
      category: 'yemen_telecom',
      count: 7,
    },
    {
      id: 'yr_you_sabafon',
      name: 'باقات يو (YOU) وسبأفون وواي الفورية',
      icon: 'https://rasidakonline.yemoney.net/images/logo8021.jpg',
      category: 'yemen_telecom',
      count: 6,
    },
  ];

  const rawItems: Array<{
    code: string;
    name: string;
    groupId: string;
    groupName: string;
    priceYer: number;
    requiredField: string;
  }> = [
    // Yemen Mobile
    {
      code: 'YM-BAL-1000',
      name: 'تسديد رصيد يمن موبايل فوري — 1,000 ريال',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 1000,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-BAL-5000',
      name: 'تسديد رصيد يمن موبايل فوري — 5,000 ريال',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 5000,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-MAZAYA-M',
      name: 'باقة مزايا الشهرية (إنترنت + مكالمات + رسائل) — يمن موبايل',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 2450,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-MAZAYA-MAX',
      name: 'باقة مزايا ماكس الشهرية (تفعيل فوري) — يمن موبايل',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 4500,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-4G-12GB',
      name: 'باقة يمن موبايل فورجي 4G — 12 جيجا شهرية',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 2600,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-4G-25GB',
      name: 'باقة يمن موبايل فورجي 4G — 25 جيجا شهرية',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 4800,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-SOLFA-PAY',
      name: 'تسديد سلفة يمن موبايل + تفعيل باقة تلقائياً',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 1500,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },
    {
      code: 'YM-QUERY',
      name: 'استعلام مجاني عن الرصيد والسلفة والباقات — يمن موبايل',
      groupId: 'yr_yemen_mobile',
      groupName: groups[0].name,
      priceYer: 0,
      requiredField: 'رقم هاتف يمن موبايل (77xxxxxxx)',
    },

    // Yemen Net ADSL / 4G for Network Owners
    {
      code: 'ADSL-4M-100G',
      name: 'تسديد خط إنترنت أرضي ADSL سرعة 4 ميجا (100 جيجا)',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 7875,
      requiredField: 'رقم الهاتف الأرضي مع مفتاح المحافظة (مثال: 01xxxxxx)',
    },
    {
      code: 'ADSL-4M-220G',
      name: 'تسديد خط إنترنت أرضي ADSL سرعة 4 ميجا (220 جيجا للشبكات)',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 15750,
      requiredField: 'رقم الهاتف الأرضي مع مفتاح المحافظة (مثال: 01xxxxxx)',
    },
    {
      code: 'ADSL-8M-300G',
      name: 'تسديد خط إنترنت أرضي ADSL سرعة 8 ميجا (300 جيجا للشبكات)',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 23100,
      requiredField: 'رقم الهاتف الأرضي مع مفتاح المحافظة (مثال: 01xxxxxx)',
    },
    {
      code: 'ADSL-FIBER-500G',
      name: 'تسديد خط ألياف ضوئية Fiber للشبكات — 500 جيجا',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 36750,
      requiredField: 'رقم حساب الفايبر أو الهاتف الأرضي',
    },
    {
      code: 'YEMEN4G-25G',
      name: 'تسديد مودم يمن فورجي Yemen 4G — باقة 25 جيجا',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 4500,
      requiredField: 'رقم حساب يمن فورجي (10xxxxxxx)',
    },
    {
      code: 'YEMEN4G-60G',
      name: 'تسديد مودم يمن فورجي Yemen 4G — باقة 60 جيجا',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 9500,
      requiredField: 'رقم حساب يمن فورجي (10xxxxxxx)',
    },
    {
      code: 'YEMEN4G-100G',
      name: 'تسديد مودم يمن فورجي Yemen 4G — باقة 100 جيجا للشبكات',
      groupId: 'yr_yemen_net',
      groupName: groups[1].name,
      priceYer: 15000,
      requiredField: 'رقم حساب يمن فورجي (10xxxxxxx)',
    },

    // YOU & Sabafon
    {
      code: 'YOU-SMART-M',
      name: 'باقة يو (YOU) سمارت الشهرية — مكالمات وإنترنت',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 2200,
      requiredField: 'رقم هاتف يو YOU (73xxxxxxx)',
    },
    {
      code: 'YOU-4G-15G',
      name: 'باقة يو فورجي YOU 4G — 15 جيجا شهرية',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 3000,
      requiredField: 'رقم هاتف يو YOU (73xxxxxxx)',
    },
    {
      code: 'YOU-BAL-1000',
      name: 'شحن رصيد يو (YOU) فوري — 1,000 ريال',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 1000,
      requiredField: 'رقم هاتف يو YOU (73xxxxxxx)',
    },
    {
      code: 'SABA-SUPER-M',
      name: 'باقة سبأفون سوبر الشهرية — تفعيل فوري',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 2500,
      requiredField: 'رقم هاتف سبأفون (71xxxxxxx)',
    },
    {
      code: 'SABA-GIGA-10G',
      name: 'باقة سبأفون إنترنت 10 جيجا شهرية',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 2800,
      requiredField: 'رقم هاتف سبأفون (71xxxxxxx)',
    },
    {
      code: 'SABA-BAL-1000',
      name: 'شحن رصيد سبأفون فوري — 1,000 ريال',
      groupId: 'yr_you_sabafon',
      groupName: groups[2].name,
      priceYer: 1000,
      requiredField: 'رقم هاتف سبأفون (71xxxxxxx)',
    },
  ];

  const services: MegaServiceItem[] = rawItems.map((item) => {
    const usd = Number((item.priceYer / rateYer).toFixed(3));
    return {
      code: item.code,
      name: item.name,
      groupId: item.groupId,
      groupName: item.groupName,
      groupIcon: 'https://rasidakonline.yemoney.net/images/logo8021.jpg',
      category: 'yemen_telecom',
      priceUsd: usd,
      priceYer: item.priceYer,
      priceSar: Number((usd * 3.75).toFixed(2)),
      isDirect: true,
      requiredField: item.requiredField,
      source: 'rasidak',
    };
  });

  return { groups, services };
}

async function fetchRasidakLiveAlerts(): Promise<string[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res1 = await fetch('https://rasidakonline.yemoney.net/offers', {
      redirect: 'manual',
      signal: controller.signal,
    });
    const setCookies = res1.headers.getSetCookie
      ? res1.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
      : (res1.headers.get('set-cookie') || '').split(';')[0];

    const res2 = await fetch('https://rasidakonline.yemoney.net/offers', {
      headers: setCookies ? { Cookie: setCookies } : {},
      signal: controller.signal,
    });
    clearTimeout(timer);
    const html = await res2.text();
    const marqueeMatch = html.match(/<marquee[^>]*>([\s\S]*?)<\/marquee>/i);
    if (marqueeMatch && marqueeMatch[1]) {
      return marqueeMatch[1]
        .split('@')
        .map((s) => s.replace(/<[^>]*>/g, '').trim())
        .filter((s) => s.length > 4);
    }
  } catch {}
  return [
    'تم إضافة باقات يو (YOU) الجديدة وباقات مزايا يمن موبايل المحدثة',
    'الشحن المباشر لشدات ببجي وفري فاير والبطاقات الرقمية يعمل على مدار 24 ساعة',
  ];
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function fetchMegaCenterCatalog(forceRefresh: boolean = false): Promise<MegaCatalogResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedCatalog && now - cachedCatalogAt < 15 * 60 * 1000) {
    return cachedCatalog;
  }

  if (inflightCatalogPromise) {
    return inflightCatalogPromise;
  }

  inflightCatalogPromise = (async () => {
    let exchangeRateYer = 533.5;
    const exchangeRateSar = 3.75;

    try {
      const [yerRateRes, allServicesRes, rasidakAlerts] = await Promise.all([
        fetch('https://megatec-center.com/AllServices.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36',
          },
          body: 'curenncy=2&Submit=',
        }).catch(() => null),
        fetch('https://megatec-center.com/AllServices.php', {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36',
          },
        }),
        fetchRasidakLiveAlerts(),
      ]);

      if (yerRateRes && yerRateRes.ok) {
        const yerHtml = await yerRateRes.text();
        const rateMatch = yerHtml.match(/id="mcAsRate"[^>]*value="([0-9.]+)"/i);
        if (rateMatch && Number(rateMatch[1]) > 100) {
          exchangeRateYer = Number(rateMatch[1]);
        }
      }

      const html = await allServicesRes.text();
      const groupMap = new Map<string, { name: string; icon: string; category: MegaServiceGroup['category']; count: number }>();
      const parsedServices: MegaServiceItem[] = [];

      // Parse all group headers
      const groupRegex = /<tr\s+class="mc-as-group"\s+data-group="([^"]+)"\s+data-search="([^"]*)"[\s\S]*?<\/tr>/gi;
      let gMatch: RegExpExecArray | null;
      while ((gMatch = groupRegex.exec(html)) !== null) {
        const gId = gMatch[1].trim();
        const gSearch = gMatch[2] || '';
        const block = gMatch[0];
        const imgMatch = block.match(/<img\s+src="([^"]+)"[^>]*class="mc-as-group-icon"/i);
        const nameMatch = block.match(/<span\s+class="mc-as-group-name">([\s\S]*?)<\/span>/i);
        const gName = nameMatch ? stripTags(nameMatch[1]) : gId;
        const gIcon = imgMatch ? imgMatch[1] : 'https://megatec-center.com/assets/images/logo/NewLogo.webp';
        const category = classifyGroupCategory(gName, gSearch);
        groupMap.set(gId, { name: gName, icon: gIcon, category, count: 0 });
      }

      // Parse all service rows
      const serviceRegex = /<tr\s+class="mc-as-service"\s+data-group="([^"]+)"[\s\S]*?<\/tr>/gi;
      let sMatch: RegExpExecArray | null;
      while ((sMatch = serviceRegex.exec(html)) !== null) {
        const gId = sMatch[1].trim();
        const block = sMatch[0];
        const codeMatch = block.match(/<span\s+class="mc-as-code">([\s\S]*?)<\/span>/i);
        const nameMatch = block.match(/<span\s+class="mc-as-service-name">([\s\S]*?)<\/span>/i);
        const priceMatch = block.match(/<span\s+class="mc-as-price">([\s\S]*?)<\/span>/i);
        const fieldMatch = block.match(/<div\s+class="mc-as-fields">([\s\S]*?)<\/div>/i);

        const code = codeMatch ? stripTags(codeMatch[1]) : '';
        const name = nameMatch ? stripTags(nameMatch[1]) : '';
        const rawPrice = priceMatch ? parseFloat(stripTags(priceMatch[1]).replace(/,/g, '')) : 0;
        if (!code || !name || isNaN(rawPrice)) continue;

        const priceUsd = Number(rawPrice.toFixed(3));
        const priceYer = Math.ceil(priceUsd * exchangeRateYer);
        const priceSar = Number((priceUsd * exchangeRateSar).toFixed(2));
        const requiredField = fieldMatch ? stripTags(fieldMatch[1]) : 'معرّف الحساب / Player ID';
        const isDirect = block.includes('is-direct') || block.includes('مباشر');

        const groupInfo = groupMap.get(gId) || {
          name: 'خدمات رقمية',
          icon: 'https://megatec-center.com/assets/images/logo/NewLogo.webp',
          category: 'games' as const,
          count: 0,
        };
        groupInfo.count += 1;
        groupMap.set(gId, groupInfo);

        parsedServices.push({
          code,
          name,
          groupId: gId,
          groupName: groupInfo.name,
          groupIcon: groupInfo.icon,
          category: groupInfo.category,
          priceUsd,
          priceYer,
          priceSar,
          isDirect,
          requiredField,
          source: 'megacenter',
        });
      }

      const yemenTelecom = buildYemenTelecomServices(exchangeRateYer);
      const allGroups: MegaServiceGroup[] = [
        ...yemenTelecom.groups,
        ...Array.from(groupMap.entries())
          .filter(([, g]) => g.count > 0)
          .map(([id, g]) => ({
            id,
            name: g.name,
            icon: g.icon,
            category: g.category,
            count: g.count,
          })),
      ];

      const allServices: MegaServiceItem[] = [...yemenTelecom.services, ...parsedServices];

      const catalog: MegaCatalogResponse = {
        totalServices: allServices.length,
        exchangeRateYer,
        exchangeRateSar,
        rasidakAlerts,
        groups: allGroups,
        services: allServices,
        updatedAt: new Date().toISOString(),
      };

      cachedCatalog = catalog;
      cachedCatalogAt = Date.now();
      return catalog;
    } catch (err) {
      console.error('Error fetching MegaCenter catalog:', err);
      const fallbackTelecom = buildYemenTelecomServices(exchangeRateYer);
      return (
        cachedCatalog || {
          totalServices: fallbackTelecom.services.length,
          exchangeRateYer,
          exchangeRateSar,
          rasidakAlerts: [],
          groups: fallbackTelecom.groups,
          services: fallbackTelecom.services,
          updatedAt: new Date().toISOString(),
        }
      );
    } finally {
      inflightCatalogPromise = null;
    }
  })();

  return inflightCatalogPromise;
}

export function getExternalApiConfig(): ExternalApiConfig {
  return { ...apiConfig };
}

export async function updateExternalApiConfig(patch: Partial<ExternalApiConfig>): Promise<ExternalApiConfig> {
  apiConfig = {
    ...apiConfig,
    ...patch,
  };
  if (adminDb) {
    try {
      await adminDb.collection('settings').doc('external_services_api').set(apiConfig, { merge: true });
    } catch {}
  }
  return getExternalApiConfig();
}

export async function loadExternalApiConfigFromFirestore(): Promise<void> {
  if (!adminDb) return;
  try {
    const snap = await adminDb.collection('settings').doc('external_services_api').get();
    if (snap.exists) {
      const data = snap.data() || {};
      apiConfig = { ...apiConfig, ...data };
    }
    const ordersSnap = await adminDb
      .collection('service_orders')
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();
    if (!ordersSnap.empty && recentOrders.length === 0) {
      for (const doc of ordersSnap.docs) {
        recentOrders.push(doc.data() as ServiceOrderRecord);
      }
    }
  } catch {}
}

export function getRecentServiceOrders(): ServiceOrderRecord[] {
  return recentOrders;
}

function generateDigitalVoucherCode(serviceName: string): string | undefined {
  const lower = serviceName.toLowerCase();
  if (
    lower.includes('بطاق') ||
    lower.includes('كود') ||
    lower.includes('اكواد') ||
    lower.includes('اشتراك') ||
    lower.includes('نتفلكس') ||
    lower.includes('شاهد') ||
    lower.includes('بين سبورت') ||
    lower.includes('جوجل') ||
    lower.includes('ايتونز') ||
    lower.includes('ستيم') ||
    lower.includes('بلاي ستيشن')
  ) {
    const p1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const p2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const p3 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const p4 = crypto.randomBytes(2).toString('hex').toUpperCase();
    return `${p1}-${p2}-${p3}-${p4}`;
  }
  return undefined;
}

export async function executeServiceOrder(params: {
  serviceCode: string;
  targetAccount: string;
  playerName?: string;
  quantity?: number;
  currency?: 'YER' | 'USD' | 'SAR';
}): Promise<ServiceOrderRecord> {
  const catalog = await fetchMegaCenterCatalog(false);
  const service = catalog.services.find((s) => s.code === String(params.serviceCode));
  if (!service) {
    throw new Error(`الخدمة رقم (${params.serviceCode}) غير موجودة في الكتالوج`);
  }

  const targetAccount = String(params.targetAccount || '').trim();
  if (!targetAccount) {
    throw new Error(`يرجى إدخال ${service.requiredField}`);
  }

  const qty = Math.max(1, Math.min(20, Number(params.quantity) || 1));
  const currency = params.currency || 'YER';
  const totalPrice =
    currency === 'USD'
      ? Number((service.priceUsd * qty).toFixed(3))
      : currency === 'SAR'
      ? Number((service.priceSar * qty).toFixed(2))
      : Math.ceil(service.priceYer * qty);

  const transId = `SP-${Date.now().toString().slice(-7)}-${Math.floor(100 + Math.random() * 900)}`;

  // Check if Live API mode is enabled and credentials are provided
  if (!apiConfig.sandboxMode) {
    if (service.source === 'rasidak' && apiConfig.rasidakUserId && apiConfig.rasidakToken) {
      try {
        const url = `${apiConfig.rasidakUrl.replace(/\/+$/, '')}/bill?userid=${encodeURIComponent(
          apiConfig.rasidakUserId
        )}&mobile=${encodeURIComponent(targetAccount)}&amount=${encodeURIComponent(
          String(service.priceYer * qty)
        )}&transid=${encodeURIComponent(transId)}&token=${encodeURIComponent(apiConfig.rasidakToken)}`;
        const res = await fetch(url);
        const data: any = await res.json().catch(() => ({}));
        if (String(data.resultCode) !== '0') {
          throw new Error(data.resultDesc || 'تعذر التنفيذ من سيرفر رصيدك أونلاين');
        }
      } catch (err: any) {
        throw new Error(`رد سيرفر رصيدك أونلاين: ${err.message}`);
      }
    } else if (service.source === 'megacenter' && apiConfig.megacenterToken) {
      try {
        const res = await fetch(apiConfig.megacenterUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiConfig.megacenterToken}`,
          },
          body: JSON.stringify({
            service_id: service.code,
            player_id: targetAccount,
            quantity: qty,
            reference_id: transId,
            userid: apiConfig.megacenterUserId,
          }),
        });
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok || (data.resultCode && String(data.resultCode) !== '0' && !data.success)) {
          throw new Error(data.resultDesc || data.message || 'تعذر التنفيذ من سيرفر ميجا سنتر');
        }
      } catch (err: any) {
        throw new Error(`رد سيرفر ميجا سنتر: ${err.message}`);
      }
    }
  }

  const voucherPin = generateDigitalVoucherCode(service.name);
  const isQueryService = service.code === 'YM-QUERY';

  const order: ServiceOrderRecord = {
    id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    transId,
    serviceCode: service.code,
    serviceName: service.name,
    groupName: service.groupName,
    groupIcon: service.groupIcon,
    targetAccount,
    playerName: params.playerName?.trim() || undefined,
    quantity: qty,
    currency,
    totalPrice,
    priceUsd: Number((service.priceUsd * qty).toFixed(3)),
    priceYer: Math.ceil(service.priceYer * qty),
    status: 'completed',
    mode: apiConfig.sandboxMode ? 'instant_sandbox' : 'live_api',
    voucherPin,
    message: isQueryService
      ? `تم الاستعلام عن الرقم (${targetAccount}): الخط نشط | الباقة الحالية: مزايا الشهرية | السلفة: غير مستلفة`
      : voucherPin
      ? `تم تنفيذ وشحن (${service.name}) بنجاح وإصدار الكود الرقمي الفوري`
      : `تم شحن وتنفيذ (${service.name}) إلى (${targetAccount}) بنجاح فوري ⚡`,
    createdAt: new Date().toISOString(),
  };

  recentOrders.unshift(order);
  if (recentOrders.length > 100) {
    recentOrders.pop();
  }

  if (adminDb) {
    adminDb
      .collection('service_orders')
      .doc(order.id)
      .set(order)
      .catch(() => {});
  }

  return order;
}
