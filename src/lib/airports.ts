// 品牌资料库的唯一入口。页面只从这里取数据，不直接碰源文件。
import raw from '../data/airports.source.txt?raw';
import { parseSource, type Airport, type Plan } from './parse.ts';

const data = parseSource(raw);

export const airports: Airport[] = data.airports;
export const DATA_UPDATED: string = data.updated;
export const AIRPORT_COUNT = airports.length;

const bySlug = new Map(airports.map((a) => [a.slug, a]));
export const getAirport = (slug: string) => bySlug.get(slug);

export const airportUrl = (a: Airport) => `/jichang/${a.slug}/`;

/** ¥20 / ¥19.99：不补零、不四舍五入，保持与资料库一致 */
export const yuan = (n: number | undefined) => (n === undefined ? '—' : `¥${n}`);

/** 中英文混排时，品牌名以字母数字结尾则补一个空格 */
export const sp = (name: string) => (/[A-Za-z0-9]$/.test(name) ? `${name} ` : name);

/** 统一用 GB 显示，和资料库价格表保持一致（资料库里个别写作 1.8 TB 的档位显示为 1800 GB） */
export const gb = (n: number | undefined) => (n === undefined ? '—' : `${n} GB`);

export const entryPrice = (a: Airport) => a.entryPlan?.prices['月付'];

export function entryText(a: Airport): string {
  const e = a.entryPlan;
  if (!e) return '—';
  return `${yuan(e.prices['月付'])}/月${e.trafficText ? ` · ${e.trafficText.replace('/月', '')}` : ''}`;
}

export function lineLabel(a: Airport): string {
  if (a.hasIEPL && a.hasIPLC) return 'IEPL / IPLC';
  if (a.hasIEPL) return 'IEPL';
  if (a.hasIPLC) return 'IPLC';
  return '其他';
}

/**
 * 卡片与对照表里用的线路简述。只截取资料库原文，不改写含义：
 * 原文较短时原样返回；按档位 / 地区分列时如实说明；否则取第一个分句。
 */
export function lineShort(a: Airport): string {
  const t = a.lineType;
  if (!t) return '—';
  if (t.length <= 26) return t;
  if (/^[^；]+：[^；]+；/.test(t)) return `因套餐档位或地区而异（含 ${lineLabel(a)} 专线）`;
  return t.split(/[，；]/)[0];
}

/** 周期套餐里每月流量最高的一档（与 maxTrafficGB 对应） */
export function topPlan(a: Airport): Plan | undefined {
  return a.planGroups
    .find((g) => g.kind === 'cycle')
    ?.plans.filter((p) => p.trafficGB !== undefined)
    .sort((x, y) => y.trafficGB! - x.trafficGB!)[0];
}

/** 卡片里用的节点地区简述：地区不多时全部列出，否则列前五个并给出总数。只用资料库里的地区名。 */
export function regionShort(a: Airport): string {
  const n = a.regions.length;
  if (!n) return '—';
  if (n <= 7 && !a.regionsOpen) return a.regions.join('、');
  return `${a.regions.slice(0, 5).join('、')} 等 ${n}${a.regionsOpen ? '+' : ''} 个地区`;
}

export function planPriceText(p: Plan): string {
  if (p.prices['年付'] !== undefined && p.prices['月付'] === undefined) return `${yuan(p.prices['年付'])}/年`;
  if (p.prices['月付'] !== undefined) return `${yuan(p.prices['月付'])}/月`;
  return p.detail;
}

/** 相近品牌：同线路类别优先，再按月付起价接近程度排序。只用资料库字段，不涉及任何评分。 */
export function relatedAirports(a: Airport, n = 4): Airport[] {
  const base = entryPrice(a) ?? 0;
  return airports
    .filter((b) => b.slug !== a.slug)
    .map((b) => {
      const sameLine = (a.hasIEPL && b.hasIEPL ? 1 : 0) + (a.hasIPLC && b.hasIPLC ? 1 : 0);
      const diff = Math.abs((entryPrice(b) ?? 0) - base);
      return { b, score: sameLine * 100 - diff };
    })
    .sort((x, y) => y.score - x.score || x.b.rank - y.b.rank)
    .slice(0, n)
    .map((x) => x.b);
}

export interface Faq {
  q: string;
  a: string;
}

/** 品牌页常见问题：每个答案都只是把资料库里的字段换成一句完整的话。 */
export function faqFor(a: Airport): Faq[] {
  const n = sp(a.name);
  const out: Faq[] = [];
  const e = a.entryPlan;
  if (e) {
    let ans = `按资料库 ${a.updated} 核对的数据，${n}的周期套餐月付 ${yuan(e.prices['月付'])} 起（${e.name}${e.trafficText ? `，${e.trafficText}` : ''}）。`;
    if (a.promoPlans.length) {
      ans += `另有${a.promoPlans.map((p) => `「${p.name}」${yuan(p.prices['月付'])}/月`).join('、')}。`;
    }
    if (a.yearlyMini?.yearPrice !== undefined) {
      ans += `年付小包「${a.yearlyMini.name}」为 ${yuan(a.yearlyMini.yearPrice)}/年${a.yearlyMini.trafficText ? `（${a.yearlyMini.trafficText}）` : ''}。`;
    }
    ans += '实际价格以官网结算页为准。';
    out.push({ q: `${n}月付多少钱？`, a: ans });
  }
  if (a.coupon) {
    let ans = `资料库记录的${n}优惠码是 ${a.coupon}${a.discount ? `，折扣为 ${a.discount}` : ''}。`;
    if (a.couponApplies) ans += `适用套餐：${a.couponApplies}。`;
    if (a.couponExcludes) ans += `不适用：${a.couponExcludes}。`;
    if (a.couponLimit) ans += `使用限制：${a.couponLimit}。`;
    ans += '在结算页优惠码栏填写，实付金额以结算页显示为准。';
    out.push({ q: `${n}优惠码是多少？`, a: ans });
  }
  if (a.regionsText) {
    let ans = `${n}的节点地区：${a.regionsText}。`;
    if (a.lineType) ans += `线路类型：${a.lineType}。`;
    if (a.protocols.length) ans += `协议：${a.protocols.join('、')}。`;
    out.push({ q: `${n}有哪些节点和线路？`, a: ans });
  }
  if (a.clash) {
    let ans = `可导入 Clash：${a.clash}。`;
    if (a.thirdParty) ans += `第三方客户端：${a.thirdParty}。`;
    if (a.subscription) ans += `订阅链接获取方式：${a.subscription}。`;
    out.push({ q: `${n}支持 Clash 和小火箭吗？`, a: ans });
  }
  if (a.devices) {
    let ans = `设备数：${a.devices}。`;
    if (a.systems) ans += `支持系统：${a.systems}。`;
    out.push({ q: `${n}可以同时用几台设备？`, a: ans });
  }
  if (a.trial || a.refund) {
    const parts: string[] = [];
    if (a.trial) parts.push(`试用：${a.trial}`);
    if (a.refund) parts.push(`退款：${a.refund}`);
    if (a.payment) parts.push(`付款方式：${a.payment}`);
    out.push({ q: `${n}有免费试用吗？可以退款吗？`, a: `${parts.join('；')}。购买前建议先向官方客服确认。` });
  }
  return out;
}

export type { Airport, Plan };
