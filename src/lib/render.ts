// 把解析出的块结构渲染成语义化 HTML 字符串（配合 set:html 使用）。
// 所有文本先转义再加标签；源文件里的网址自动变成带 rel 的外链。
import { AFF_REL, EXT_REL } from '../consts.ts';
import { CYCLES, splitKey, type Airport, type Block, type Cycle, type ListItem, type Plan, type PlanGroup, type Section } from './parse.ts';

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Ctx {
  affUrl?: string;
  brand?: string;
  idPrefix: string;
  /** 小节标题所在层级：品牌页小节是 h2，内部块从 h3 起 */
  base?: number;
}

function link(url: string, ctx: Ctx): string {
  const raw = url.replace(/&amp;/g, '&');
  const isAff = ctx.affUrl !== undefined && raw === ctx.affUrl;
  const rel = isAff ? AFF_REL : EXT_REL;
  const cls = isAff ? ' class="aff-link"' : '';
  const label = isAff && ctx.brand ? ` aria-label="${esc(ctx.brand)}官网（推广链接）"` : '';
  return `<a href="${url}" rel="${rel}" target="_blank"${cls}${label}>${url}</a>`;
}

export function inline(text: string, ctx: Ctx): string {
  let s = esc(text);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/https?:\/\/[^\s<>"（）()，。；、]+/g, (u) => link(u, ctx));
  return s;
}

function keyed(item: ListItem, ctx: Ctx): string {
  if (item.key !== undefined) {
    return `<strong>${inline(item.key, ctx)}：</strong>${inline(item.value ?? '', ctx)}`;
  }
  if (item.text.includes('｜')) {
    return `<span class="stats">${item.text
      .split('｜')
      .map((p) => `<span>${inline(p.trim(), ctx)}</span>`)
      .join('')}</span>`;
  }
  return inline(item.text, ctx);
}

function ul(items: ListItem[], ctx: Ctx): string {
  return `<ul>${items
    .map((it) => `<li>${keyed(it, ctx)}${it.children.length ? ul(it.children, ctx) : ''}</li>`)
    .join('')}</ul>`;
}

function dl(items: ListItem[], ctx: Ctx): string {
  return `<dl class="kv">${items
    .map((it) => {
      const value = it.value
        ? it.value.includes('｜')
          ? `<span class="stats">${it.value
              .split('｜')
              .map((p) => `<span>${inline(p.trim(), ctx)}</span>`)
              .join('')}</span>`
          : inline(it.value, ctx)
        : '';
      return `<div class="kv-row"><dt>${inline(it.key ?? '', ctx)}</dt><dd>${value}${it.children.length ? ul(it.children, ctx) : ''}</dd></div>`;
    })
    .join('')}</dl>`;
}

const isNumCell = (c: string) => /^[\d.,]+(\s*(ms|%|Mbps|GB|个))?$|^[—–-]$/.test(c);

export function table(head: string[], rows: string[][], ctx: Ctx, caption?: string): string {
  return `<div class="table-wrap"><table>${caption ? `<caption>${esc(caption)}</caption>` : ''}<thead><tr>${head
    .map((h) => `<th scope="col">${inline(h, ctx)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map(
      (r) =>
        `<tr>${r
          .map((c, i) =>
            i === 0 ? `<th scope="row">${inline(c, ctx)}</th>` : `<td${isNumCell(c) ? ' class="num"' : ''}>${inline(c, ctx)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`;
}

export function renderBlocks(blocks: Block[], ctx: Ctx): string {
  const base = ctx.base ?? 3;
  let underH = false;
  let hn = 0;
  const out: string[] = [];
  for (const b of blocks) {
    switch (b.type) {
      case 'h': {
        hn++;
        underH = true;
        out.push(
          `<h${base} id="${ctx.idPrefix}-${hn}">${esc(b.tag)}${b.rest ? `<span class="h-meta">${esc(b.rest)}</span>` : ''}</h${base}>`,
        );
        break;
      }
      case 'label': {
        const lv = underH ? base + 1 : base;
        out.push(`<h${lv}>${inline(b.text, ctx)}</h${lv}>`);
        break;
      }
      case 'sub': {
        const lv = Math.min(base + 1, 6);
        out.push(`<h${lv} class="sub">${inline(b.text, ctx)}</h${lv}>`);
        break;
      }
      case 'p': {
        if (!underH && b.text.length <= 30 && /？$/.test(b.text)) {
          out.push(`<h${base}>${inline(b.text, ctx)}</h${base}>`);
          break;
        }
        const kv = splitKey(b.text);
        if (kv && kv.key.length <= 12 && kv.value) {
          out.push(`<p><strong>${inline(kv.key, ctx)}：</strong>${inline(kv.value, ctx)}</p>`);
        } else {
          out.push(`<p>${inline(b.text, ctx)}</p>`);
        }
        break;
      }
      case 'ul': {
        const allKeyed = b.items.length >= 2 && b.items.every((it) => it.key !== undefined);
        out.push(allKeyed ? dl(b.items, ctx) : ul(b.items, ctx));
        break;
      }
      case 'ol': {
        out.push(
          `<ol>${b.items
            .map((it) =>
              it.cont.length
                ? `<li><strong>${inline(it.text, ctx)}</strong>${it.cont.map((c) => `<p>${inline(c, ctx)}</p>`).join('')}</li>`
                : `<li>${keyed(it, ctx)}</li>`,
            )
            .join('')}</ol>`,
        );
        break;
      }
      case 'table': {
        out.push(table(b.head, b.rows, ctx));
        break;
      }
    }
  }
  return out.join('\n');
}

/* ───────────── 套餐与价格：按结构渲染成价格表 ───────────── */

/** 按顶层全角逗号切分（括号内的逗号不切） */
function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of text) {
    if (c === '（' || c === '(') depth++;
    else if (c === '）' || c === ')') depth = Math.max(0, depth - 1);
    if (c === '，' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function simplePlanRow(p: Plan): string[] {
  const segs = splitTop(p.detail);
  const pi = segs.findIndex((s) => s.includes('¥'));
  let traffic = '—';
  let price = '—';
  const notes: string[] = [];
  segs.forEach((s, i) => {
    if (pi === -1) notes.push(s);
    else if (i < pi) traffic = traffic === '—' ? s : `${traffic}，${s}`;
    else if (i === pi) {
      const m = s.match(/^(.*?)（(.*)）$/);
      if (m) {
        price = m[1].trim();
        notes.push(m[2]);
      } else price = s;
    } else notes.push(s);
  });
  return [p.name, traffic, price, notes.join('；') || '—'];
}

function planGroupHtml(g: PlanGroup, ctx: Ctx, brand: string): string {
  const out: string[] = [`<h3>${inline(g.title, ctx)}</h3>`];
  if (g.kind === 'cycle' && g.plans.length && g.plans.every((p) => p.trafficText)) {
    const cycles = CYCLES.filter((c: Cycle) => g.plans.some((p) => p.prices[c] !== undefined));
    const head = ['套餐', '每月流量', ...cycles];
    const body = g.plans
      .map(
        (p) =>
          `<tr><th scope="row">${inline(p.name, ctx)}${p.note ? `<small>${inline(p.note, ctx)}</small>` : ''}</th><td>${esc(
            (p.trafficText ?? '').replace('/月', ''),
          )}</td>${cycles
            .map((c: Cycle) => `<td class="num">${p.prices[c] !== undefined ? `¥${p.prices[c]}` : '—'}</td>`)
            .join('')}</tr>`,
      )
      .join('');
    out.push(
      `<div class="table-wrap"><table class="price-table"><caption>${esc(brand)}周期套餐价格表（人民币）</caption><thead><tr>${head
        .map((h) => `<th scope="col">${h}</th>`)
        .join('')}</tr></thead><tbody>${body}</tbody></table></div>`,
    );
  } else if (g.plans.length) {
    out.push(table(['套餐', '流量', '价格', '备注'], g.plans.map(simplePlanRow), ctx));
  }
  if (g.notes.length) out.push(`<ul>${g.notes.map((n) => `<li>${inline(n, ctx)}</li>`).join('')}</ul>`);
  return out.join('\n');
}

export function renderSection(sec: Section, a: Airport): string {
  const ctx: Ctx = { affUrl: a.affUrl, brand: a.name, idPrefix: sec.id };
  if (sec.id === 'taocan' && a.planGroups.length) {
    return a.planGroups.map((g) => planGroupHtml(g, ctx, a.name)).join('\n');
  }
  if (sec.id === 'cesu' && a.testPending) {
    return `<p class="notice">资料库标注：<strong>待观察实测中</strong>。本站目前没有${esc(
      a.name,
    )}的节点延迟或测速记录，取得数据并核对后会在这里补充；在此之前，本页不对它的速度和稳定性做任何判断。</p>`;
  }
  return renderBlocks(sec.blocks, ctx);
}

export function renderProfile(a: Airport): string {
  return renderBlocks(a.profile, { affUrl: a.affUrl, brand: a.name, idPrefix: 'jianjie' });
}
