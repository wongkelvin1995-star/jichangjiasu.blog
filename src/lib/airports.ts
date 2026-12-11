// 品牌资料库的唯一入口。页面只从这里取数据，不直接碰源文件。
import raw from '../data/airports.source.txt?raw';
import { entryPrice, sp, yuan, type Faq } from './format.ts';
import { parseSource, type Airport, type Plan } from './parse.ts';

const data = parseSource(raw);

export const airports: Airport[] = data.airports;
export const DATA_UPDATED: string = data.updated;
export const AIRPORT_COUNT = airports.length;

const bySlug = new Map(airports.map((a) => [a.slug, a]));
export const getAirport = (slug: string) => bySlug.get(slug);

// 格式化函数放在 format.ts（纯函数，脚本也能直接引用），这里原样转出，页面仍然只从本文件取用
export * from './format.ts';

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
