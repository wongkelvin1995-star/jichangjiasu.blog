// 资料库源文件（src/data/airports.source.txt）解析器。
// 纯函数、无框架依赖：既给 Astro 页面用，也能被 Node 直接运行做校验。
// 原则：只做「提取」，不做「补全」——源文件里没有的字段一律留空，不推断、不编造。

import { SLUGS } from '../data/slugs.ts';

/* ───────────────────────── 基础块结构 ───────────────────────── */

export interface ListItem {
  text: string;
  key?: string;
  value?: string;
  children: ListItem[];
  cont: string[];
}

export type Block =
  | { type: 'h'; tag: string; rest: string }
  | { type: 'label'; text: string }
  | { type: 'sub'; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: ListItem[] }
  | { type: 'ol'; items: ListItem[] }
  | { type: 'table'; head: string[]; rows: string[][] };

export interface Section {
  id: string;
  num: string;
  heading: string;
  lines: string[];
  blocks: Block[];
}

/** 取「键：值」。只认全角冒号，且冒号必须出现在括号之外、任何逗号/分隔符之前。 */
export function splitKey(text: string): { key: string; value: string } | null {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '（' || c === '(') depth++;
    else if (c === '）' || c === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if (c === '：') {
        const key = text.slice(0, i).trim();
        if (!key || key.length > 40) return null;
        return { key, value: text.slice(i + 1).trim() };
      }
      if (c === '｜' || c === '。' || c === '，' || c === '；') return null;
    }
  }
  return null;
}

function mkItem(text: string): ListItem {
  const t = text.trim();
  const kv = splitKey(t);
  return { text: t, key: kv?.key, value: kv?.value, children: [], cont: [] };
}

const isBullet = (l: string) => /^\s*- /.test(l);
const isOl = (l: string) => /^\d+\. /.test(l);
const isTable = (l: string) => /^\|/.test(l);
const isHeading = (l: string) => /^【.+?】/.test(l);

export function parseBlocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (isTable(line)) {
      const rows: string[][] = [];
      while (i < lines.length && isTable(lines[i])) {
        const cells = lines[i]
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      if (rows.length) out.push({ type: 'table', head: rows[0], rows: rows.slice(1) });
      continue;
    }
    if (isBullet(line)) {
      const items: ListItem[] = [];
      const stack: { indent: number; item: ListItem }[] = [];
      while (i < lines.length && isBullet(lines[i])) {
        const m = lines[i].match(/^(\s*)- (.*)$/)!;
        const indent = m[1].length;
        const item = mkItem(m[2]);
        while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
        if (stack.length) stack[stack.length - 1].item.children.push(item);
        else items.push(item);
        stack.push({ indent, item });
        i++;
      }
      out.push({ type: 'ul', items });
      continue;
    }
    if (isOl(line)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\d+)\. (.*)$/);
        if (!m) break;
        const item = mkItem(m[2]);
        i++;
        while (
          i < lines.length &&
          lines[i].trim() &&
          !isBullet(lines[i]) &&
          !isOl(lines[i]) &&
          !isTable(lines[i]) &&
          !isHeading(lines[i])
        ) {
          item.cont.push(lines[i].trim());
          i++;
        }
        items.push(item);
        let j = i;
        while (j < lines.length && !lines[j].trim()) j++;
        if (j < lines.length && lines[j].startsWith(`${Number(m[1]) + 1}. `)) {
          i = j;
          continue;
        }
        break;
      }
      out.push({ type: 'ol', items });
      continue;
    }
    const hm = line.match(/^【(.+?)】\s*(.*)$/);
    if (hm) {
      out.push({ type: 'h', tag: hm[1].trim(), rest: hm[2].trim() });
      i++;
      continue;
    }
    const t = line.trim();
    if (/^[①-⑳]/.test(t)) out.push({ type: 'sub', text: t });
    else if (/：$/.test(t) && t.length <= 40 && !t.includes('。')) out.push({ type: 'label', text: t.slice(0, -1) });
    else out.push({ type: 'p', text: t });
    i++;
  }
  return out;
}

/* ───────────────────────── 结构化字段 ───────────────────────── */

export const CYCLES = ['月付', '季付', '半年付', '年付', '两年付', '三年付'] as const;
export type Cycle = (typeof CYCLES)[number];

export interface Plan {
  name: string;
  /** 「：」之后的原文 */
  detail: string;
  trafficGB?: number;
  trafficText?: string;
  prices: Partial<Record<Cycle, number>>;
  note?: string;
  /** 限时 / 试用 / 体验类套餐，不计入「月付起价」 */
  promo: boolean;
}

export interface PlanGroup {
  title: string;
  kind: 'cycle' | 'long' | 'yearly' | 'unlimited' | 'custom' | 'other';
  plans: Plan[];
  /** 无法解析成「名称：内容」的条目，原样保留 */
  notes: string[];
}

export interface RegionLatency {
  region: string;
  nodes: number;
  responded: number;
  timeouts: number;
  avg: number | null;
  min: number | null;
  max: number | null;
}

export interface LatencyTest {
  heading: string;
  dateText: string;
  window: string;
  startHour: number;
  period: string;
  source: string;
  total: number;
  responded: number;
  timeouts: number;
  rate: number;
  avg: number;
  min: number;
  max: number;
  regions: RegionLatency[];
  conclusion: string;
}

export interface OwnerSpeedTest {
  heading: string;
  dateText: string;
  tool: string;
  node: string;
  down: number;
  up: number;
  latency: number;
  jitter: number;
}

export interface BrandSpeedTest {
  heading: string;
  dateText: string;
  tool: string;
  line: string;
  nodeTotal?: number;
  regions: { region: string; nodes: number; speedMBs: number; mbps: number; tlsMs: number }[];
  abnormal?: string;
}

export interface Airport {
  rank: number;
  slug: string;
  /** 总表里的名称，如「U1S1（有一说一）」 */
  listName: string;
  /** 基本信息里的中文名 */
  name: string;
  enName?: string;
  aliases?: string;
  title: string;
  /** 「资料核实」行之前的导语段落 */
  lead: string[];
  description: string;
  verifyNote: string;
  updated: string;
  verified: boolean;
  affUrl: string;
  /** 「资料核实」行之后、第一节之前的品牌介绍 */
  profile: Block[];
  sections: Section[];

  founded?: string;
  positioning?: string;
  advantage?: string;
  audience?: string;

  regionsText?: string;
  regions: string[];
  regionsOpen: boolean;
  nodeCount?: number;
  nodeCountText?: string;
  lineType?: string;
  hasIEPL: boolean;
  hasIPLC: boolean;
  protocols: string[];
  multiplier?: string;

  planGroups: PlanGroup[];
  entryPlan?: Plan;
  promoPlans: Plan[];
  maxTrafficGB?: number;
  yearlyMini?: Plan & { yearPrice?: number };
  hasUnlimitedPack: boolean;
  hasCustomLine: boolean;
  studentPlan?: Plan;
  maxCycle?: Cycle;

  devices?: string;
  unlimitedDevices: boolean;
  systems?: string;
  clash?: string;
  thirdParty?: string;
  subscription?: string;

  streaming?: string;
  aiTools?: string;

  coupon?: string;
  discount?: string;
  couponApplies?: string;
  couponExcludes?: string;
  couponLimit?: string;

  supportChannels?: string;
  supportHours?: string;
  refund?: string;
  trial?: string;
  payment?: string;

  latencyTests: LatencyTest[];
  ownerSpeedTests: OwnerSpeedTest[];
  brandSpeedTests: BrandSpeedTest[];
  hasAnyTest: boolean;
  testPending: boolean;
}

export interface SourceData {
  updated: string;
  airports: Airport[];
}

const SECTION_IDS = ['jiben', 'xianlu', 'taocan', 'liuliang', 'kehuduan', 'liumeiti', 'youhuima', 'kefu', 'goumai', 'cesu'];
const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function topItems(sec: Section | undefined): ListItem[] {
  if (!sec) return [];
  return sec.blocks.flatMap((b) => (b.type === 'ul' ? b.items : []));
}

function find(sec: Section | undefined, test: (key: string) => boolean): ListItem | undefined {
  return topItems(sec).find((it) => it.key !== undefined && test(it.key));
}

function val(sec: Section | undefined, key: string): string | undefined {
  const it = find(sec, (k) => k === key);
  if (!it) return undefined;
  if (it.value) return it.value;
  if (it.children.length) return it.children.map((c) => c.text).join('；');
  return undefined;
}

function toGB(num: string, unit: string): number {
  const n = parseFloat(num);
  return /TB/i.test(unit) ? Math.round(n * 1000) : n;
}

function parsePlan(item: ListItem): Plan | null {
  if (!item.key || !item.value) return null;
  const detail = item.value;
  const plan: Plan = { name: item.key, detail, prices: {}, promo: false };
  const tm = detail.match(/([\d.]+)\s*(GB|TB)(\/月)?/i);
  if (tm) {
    plan.trafficGB = toGB(tm[1], tm[2]);
    plan.trafficText = `${tm[1]} ${tm[2].toUpperCase()}${tm[3] ?? ''}`;
  }
  for (const m of detail.matchAll(/(月付|季付|半年付|两年付|三年付|年付)\s*¥\s*([\d.]+)/g)) {
    const c = m[1] as Cycle;
    if (plan.prices[c] === undefined) plan.prices[c] = parseFloat(m[2]);
  }
  if (plan.prices['月付'] === undefined) {
    const mm = detail.match(/¥\s*([\d.]+)\s*\/\s*月/);
    if (mm) plan.prices['月付'] = parseFloat(mm[1]);
  }
  if (plan.prices['年付'] === undefined) {
    const ym = detail.match(/¥\s*([\d.]+)\s*\/\s*年/);
    if (ym) plan.prices['年付'] = parseFloat(ym[1]);
  }
  const nm = detail.match(/（([^（）]*)）\s*$/);
  if (nm) plan.note = nm[1];
  plan.promo = /限时|试用|体验/.test(`${plan.name}${plan.note ?? ''}`);
  return plan;
}

function groupKind(title: string): PlanGroup['kind'] {
  if (title.startsWith('周期套餐')) return 'cycle';
  if (title.startsWith('长周期')) return 'long';
  if (title.startsWith('年付')) return 'yearly';
  if (title.startsWith('不限时流量包')) return 'unlimited';
  if (title.startsWith('独享')) return 'custom';
  return 'other';
}

function parsePlanGroups(sec: Section | undefined): PlanGroup[] {
  const groups: PlanGroup[] = [];
  for (const it of topItems(sec)) {
    if (!it.key) continue;
    const g: PlanGroup = { title: it.key, kind: groupKind(it.key), plans: [], notes: [] };
    for (const c of it.children) {
      const p = g.kind === 'long' ? null : parsePlan(c);
      if (p) g.plans.push(p);
      else g.notes.push(c.text);
    }
    if (it.value) g.notes.unshift(it.value);
    groups.push(g);
  }
  // 「长周期」里按套餐名给出的季付 / 半年付 / 年付价格，并入对应的周期套餐
  const cycle = groups.find((g) => g.kind === 'cycle');
  const long = groups.find((g) => g.kind === 'long');
  if (cycle && long) {
    for (const text of long.notes) {
      const kv = splitKey(text);
      const target = kv && cycle.plans.find((p) => p.name === kv.key);
      if (!kv || !target) continue;
      for (const m of kv.value.matchAll(/(季付|半年付|两年付|三年付|年付)\s*¥\s*([\d.]+)/g)) {
        const c = m[1] as Cycle;
        if (target.prices[c] === undefined) target.prices[c] = parseFloat(m[2]);
      }
    }
  }
  return groups;
}

const num = (s: string | undefined): number | null => {
  if (!s) return null;
  const m = s.match(/[\d.]+/);
  return m ? parseFloat(m[0]) : null;
};

function splitTests(sec: Section | undefined): { tag: string; rest: string; blocks: Block[] }[] {
  const out: { tag: string; rest: string; blocks: Block[] }[] = [];
  if (!sec) return out;
  for (const b of sec.blocks) {
    if (b.type === 'h') out.push({ tag: b.tag, rest: b.rest, blocks: [] });
    else if (out.length) out[out.length - 1].blocks.push(b);
  }
  return out;
}

function parseLatency(t: { tag: string; rest: string; blocks: Block[] }): LatencyTest | null {
  const table = t.blocks.find((b) => b.type === 'table' && b.head[0] === '地区');
  if (!table || table.type !== 'table') return null;
  const regions: RegionLatency[] = table.rows.map((r) => ({
    region: r[0],
    nodes: Number(r[1]),
    responded: Number(r[2]),
    timeouts: Number(r[3]),
    avg: num(r[4]),
    min: num(r[5]),
    max: num(r[6]),
  }));
  const items = t.blocks.flatMap((b) => (b.type === 'ul' ? b.items : []));
  const avgLine = items.find((it) => it.text.startsWith('平均延迟'));
  const wm = t.rest.match(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}:\d{2})/);
  const period = items.find((it) => it.key === '测试时段')?.value ?? '';
  const source = items.find((it) => it.key === '数据来源')?.value ?? '';
  const conclusion = t.blocks.flatMap((b) => (b.type === 'p' && b.text.startsWith('结论：') ? [b.text.slice(3)] : []))[0] ?? '';
  const total = regions.reduce((s, r) => s + r.nodes, 0);
  const responded = regions.reduce((s, r) => s + r.responded, 0);
  const timeouts = regions.reduce((s, r) => s + r.timeouts, 0);
  const mins = regions.map((r) => r.min).filter((v): v is number => v !== null);
  const maxs = regions.map((r) => r.max).filter((v): v is number => v !== null);
  const am = avgLine?.text.match(/平均延迟\s*([\d.]+)\s*ms/);
  if (!am || !wm) return null;
  return {
    heading: `${t.tag} · ${t.rest}`,
    dateText: t.rest.split('，北京时间')[0].trim(),
    window: `${wm[1].padStart(2, '0')}:${wm[2]}–${wm[3].padStart(5, '0')}`,
    startHour: Number(wm[1]),
    period: period.replace(/^.*?\d{2}:\d{2}\s*[–—-]\s*\d{2}:\d{2}[，,]?\s*/, ''),
    source,
    total,
    responded,
    timeouts,
    rate: total ? Math.round((responded / total) * 1000) / 10 : 0,
    avg: parseFloat(am[1]),
    min: Math.min(...mins),
    max: Math.max(...maxs),
    regions,
    conclusion,
  };
}

function parseOwnerSpeed(t: { tag: string; rest: string; blocks: Block[] }): OwnerSpeedTest | null {
  const items = t.blocks.flatMap((b) => (b.type === 'ul' ? b.items : []));
  const line = items.find((it) => /^下载\s*[\d.]+\s*Mbps｜上传/.test(it.text));
  if (!line) return null;
  const m = line.text.match(/下载\s*([\d.]+)\s*Mbps｜上传\s*([\d.]+)\s*Mbps｜延迟\s*([\d.]+)\s*ms｜抖动\s*([\d.]+)\s*ms/);
  if (!m) return null;
  return {
    heading: `${t.tag} · ${t.rest}`,
    dateText: t.rest,
    tool: items.find((it) => it.key === '测试工具')?.value ?? '',
    node: items.find((it) => it.key === '测试节点')?.value ?? '',
    down: parseFloat(m[1]),
    up: parseFloat(m[2]),
    latency: parseFloat(m[3]),
    jitter: parseFloat(m[4]),
  };
}

function parseBrandSpeed(t: { tag: string; rest: string; blocks: Block[] }): BrandSpeedTest | null {
  const items = t.blocks.flatMap((b) => (b.type === 'ul' ? b.items : []));
  const nodes = items.find((it) => it.key === '测试节点');
  if (!nodes) return null;
  const regions: BrandSpeedTest['regions'] = [];
  for (const c of nodes.children) {
    const m = c.text.match(
      /^(.+?)（(\d+)\s*个节点）：平均速度中位数\s*([\d.,]+)\s*MB\/s（约\s*([\d.,]+)\s*Mbps），TLS 延迟中位数\s*([\d.,]+)\s*ms/,
    );
    if (m) {
      regions.push({
        region: m[1],
        nodes: Number(m[2]),
        speedMBs: parseFloat(m[3].replace(/,/g, '')),
        mbps: parseFloat(m[4].replace(/,/g, '')),
        tlsMs: parseFloat(m[5].replace(/,/g, '')),
      });
    }
  }
  if (!regions.length) return null;
  return {
    heading: `${t.tag} · ${t.rest}`,
    dateText: t.rest,
    tool: items.find((it) => it.key === '测试工具')?.value ?? '',
    line: items.find((it) => it.key === '测试线路')?.value ?? '',
    nodeTotal: num(nodes.value) ?? undefined,
    regions,
    abnormal: items.find((it) => it.key === '异常节点')?.value,
  };
}

function firstSentences(text: string, max: number): string {
  if (text.length <= max) return text;
  const parts = text.split(/(?<=。)/);
  let out = '';
  for (const p of parts) {
    if ((out + p).length > max) break;
    out += p;
  }
  return out || `${text.slice(0, max - 1)}…`;
}

/* ───────────────────────── 主解析入口 ───────────────────────── */

export function parseSource(raw: string): SourceData {
  let lines = raw.replace(/^﻿/, '').replace(/\r\n/g, '\n').split('\n');

  // 文件末尾的「宽带节点实测图 · 全时段整理」是跨品牌附录，不属于最后一个品牌
  const appendix = lines.findIndex((l) => /^# /.test(l));
  if (appendix > 0) lines = lines.slice(0, appendix);

  const starts: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (/^={10,}$/.test(lines[i]) && i - 1 > 0) starts.push(i - 1);
  }
  if (!starts.length) throw new Error('资料库解析失败：没有找到任何品牌标题');

  const header = lines.slice(0, starts[0]);
  const updated = header.join('\n').match(/更新日期：(\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
  const index = header
    .filter((l) => /^\|\s*\d+\s*\|/.test(l))
    .map((l) => {
      const c = l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
      return { rank: Number(c[0]), listName: c[1], affUrl: c[2], verified: c[3] === '已核实' };
    });
  if (index.length !== starts.length) {
    throw new Error(`资料库解析失败：总表有 ${index.length} 家，正文有 ${starts.length} 家`);
  }

  const airports = starts.map((s, b): Airport => {
    const end = b + 1 < starts.length ? starts[b + 1] : lines.length;
    const chunk = lines.slice(s, end);
    const idx = index[b];
    const slug = SLUGS[idx.listName];
    if (!slug) throw new Error(`资料库解析失败：品牌「${idx.listName}」没有配置 slug（src/data/slugs.ts）`);

    const title = chunk[0].trim();
    const pre: string[] = [];
    const sections: Section[] = [];
    let cur: Section | null = null;
    for (let i = 2; i < chunk.length; i++) {
      if (i + 1 < chunk.length && /^-{10,}$/.test(chunk[i + 1])) {
        const m = chunk[i].match(/^([一二三四五六七八九十]+)、(.+)$/);
        if (!m) throw new Error(`资料库解析失败：${idx.listName} 的小节标题无法识别：${chunk[i]}`);
        const n = CN_NUM.indexOf(m[1]);
        cur = { id: SECTION_IDS[n] ?? `s${sections.length + 1}`, num: m[1], heading: m[2].trim(), lines: [], blocks: [] };
        sections.push(cur);
        i++;
        continue;
      }
      (cur ? cur.lines : pre).push(chunk[i]);
    }
    if (sections.length !== 10) throw new Error(`资料库解析失败：${idx.listName} 应有 10 个小节，实际 ${sections.length} 个`);
    for (const sec of sections) sec.blocks = parseBlocks(sec.lines);

    const vi = pre.findIndex((l) => l.startsWith('资料核实：'));
    const verifyLine = vi >= 0 ? pre[vi] : '';
    const lead = (vi >= 0 ? pre.slice(0, vi) : pre).map((l) => l.trim()).filter(Boolean);
    const profile = parseBlocks(vi >= 0 ? pre.slice(vi + 1) : []);
    const verifyNote = verifyLine.split('｜')[0].replace('资料核实：', '').trim();
    const brandUpdated = verifyLine.match(/更新日期：(\d{4}-\d{2}-\d{2})/)?.[1] ?? updated;

    const [s1, s2, s3, , s5, s6, s7, s8, , s10] = sections;

    const affUrl = val(s1, '推广链接') ?? '';
    if (affUrl !== idx.affUrl) {
      throw new Error(`资料库校验失败：${idx.listName} 的推广链接在总表与基本信息中不一致`);
    }

    const regionsText = val(s2, '节点地区');
    const regionPart = (regionsText ?? '').split(/，(?:共|另有)/)[0].replace(/等$/, '');
    const regions = regionPart ? regionPart.split('、').map((r) => r.trim()).filter(Boolean) : [];
    const nm = (regionsText ?? '').match(/(\d+)\s*(\+?)\s*个节点/);
    const lineItem = find(s2, (k) => k.includes('线路类型'));
    const lineType = lineItem ? lineItem.value || lineItem.children.map((c) => c.text).join('；') : undefined;
    const s2text = s2.lines.join('\n');
    const protocols = ['Shadowsocks', 'VLESS', 'VMess', 'Trojan', 'Hysteria2'].filter((p) => s2text.includes(p));

    const planGroups = parsePlanGroups(s3);
    const cyclePlans = planGroups.find((g) => g.kind === 'cycle')?.plans ?? [];
    const priced = cyclePlans.filter((p) => p.prices['月付'] !== undefined);
    const regular = priced.filter((p) => !p.promo);
    const entryPlan = [...regular].sort((a, b) => a.prices['月付']! - b.prices['月付']!)[0];
    const promoPlans = priced.filter((p) => p.promo);
    const traffics = cyclePlans.map((p) => p.trafficGB).filter((v): v is number => v !== undefined);
    const yearlyGroup = planGroups.find((g) => g.kind === 'yearly');
    const yearlyFirst = yearlyGroup?.plans[0];
    const allPlans = planGroups.flatMap((g) => g.plans);
    const studentPlan = allPlans.find((p) => p.name.includes('学生'));
    let maxCycle: Cycle | undefined;
    for (const c of CYCLES) if (cyclePlans.some((p) => p.prices[c] !== undefined)) maxCycle = c;

    const tests = splitTests(s10);
    const latencyTests = tests.filter((t) => t.tag === '宽带节点实测图').map(parseLatency).filter((t): t is LatencyTest => !!t);
    const ownerSpeedTests = tests.filter((t) => t.tag === '站长实测').map(parseOwnerSpeed).filter((t): t is OwnerSpeedTest => !!t);
    const brandSpeedTests = tests.filter((t) => t.tag === '品牌方提供测速').map(parseBrandSpeed).filter((t): t is BrandSpeedTest => !!t);
    const testPending = s10.lines.join('').trim() === '待观察实测中';

    const devices = val(s5, '设备数');
    const advItem = find(s1, (k) => k === '最大优势');

    return {
      rank: idx.rank,
      slug,
      listName: idx.listName,
      name: val(s1, '中文名') ?? idx.listName,
      enName: val(s1, '英文名') ?? val(s1, '英文品牌'),
      aliases: val(s1, '别名'),
      title,
      lead,
      description: firstSentences(lead[0] ?? title, 150),
      verifyNote,
      updated: brandUpdated,
      verified: idx.verified,
      affUrl,
      profile,
      sections,

      founded: val(s1, '成立时间'),
      positioning: val(s1, '品牌定位'),
      advantage: advItem?.value || undefined,
      audience: val(s1, '适合人群'),

      regionsText,
      regions,
      regionsOpen: /等，|另有/.test(regionsText ?? ''),
      nodeCount: nm ? Number(nm[1]) : undefined,
      nodeCountText: nm ? `${nm[1]}${nm[2]}` : undefined,
      lineType,
      hasIEPL: /IEPL/.test(lineType ?? ''),
      hasIPLC: /IPLC/.test(lineType ?? ''),
      protocols,
      multiplier: val(s2, '倍率'),

      planGroups,
      entryPlan,
      promoPlans,
      maxTrafficGB: traffics.length ? Math.max(...traffics) : undefined,
      yearlyMini: yearlyFirst ? { ...yearlyFirst, yearPrice: yearlyFirst.prices['年付'] } : undefined,
      hasUnlimitedPack: planGroups.some((g) => g.kind === 'unlimited'),
      hasCustomLine: planGroups.some((g) => g.kind === 'custom'),
      studentPlan,
      maxCycle,

      devices,
      unlimitedDevices: /不限/.test(devices ?? '') && !/按套餐限制/.test(devices ?? ''),
      systems: val(s5, '支持系统'),
      clash: val(s5, '可导入 Clash'),
      thirdParty: val(s5, '第三方客户端'),
      subscription: val(s5, '订阅链接获取'),

      streaming: val(s6, '流媒体'),
      aiTools: val(s6, 'AI 工具'),

      coupon: val(s7, '优惠码'),
      discount: val(s7, '折扣'),
      couponApplies: val(s7, '适用套餐'),
      couponExcludes: val(s7, '不适用'),
      couponLimit: val(s7, '使用限制'),

      supportChannels: val(s8, '客服渠道'),
      supportHours: val(s8, '客服时间'),
      refund: val(s8, '退款'),
      trial: val(s8, '试用'),
      payment: val(s8, '付款方式'),

      latencyTests,
      ownerSpeedTests,
      brandSpeedTests,
      hasAnyTest: tests.length > 0,
      testPending,
    };
  });

  const seen = new Set<string>();
  for (const a of airports) {
    if (seen.has(a.slug)) throw new Error(`资料库解析失败：slug 重复 ${a.slug}`);
    seen.add(a.slug);
  }

  return { updated, airports };
}
