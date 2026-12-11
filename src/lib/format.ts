// 品牌资料的格式化函数。全部是纯函数，不读取资料库文件，
// 所以网站页面和 scripts/ 下的 Node 脚本（README 生成、审计）可以共用同一套写法。
import type { Airport, Plan } from './parse.ts';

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

export interface Faq {
  q: string;
  a: string;
}
