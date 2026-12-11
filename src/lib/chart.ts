// 各地区平均延迟条形图（内联 SVG）。
// 形式：单一度量（平均延迟）按地区比较 → 水平条形图，单色、无图例。
// 规格：条宽 ≤ 24px，数据端 4px 圆角、基线端直角；网格为 1px 实线浅灰；文字只用文字色。
import type { RegionLatency } from './parse.ts';

const INK = '#191919';
const INK2 = '#666666';
const GRID = '#e7e7e7';
const AXIS = '#c2c2c2';
const BAR = '#257de0';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function niceMax(v: number): number {
  for (const step of [60, 80, 100, 120, 160, 200, 240, 320, 400]) if (v <= step) return step;
  return Math.ceil(v / 100) * 100;
}

export interface ChartOptions {
  /** 图表可访问名称：写「这张图画的是什么」 */
  label: string;
  /** 多张小图共用同一横轴上限时传入 */
  maxMs?: number;
  compact?: boolean;
}

export function latencyChart(regions: RegionLatency[], opts: ChartOptions): string {
  const W = opts.compact ? 360 : 640;
  const labelW = 58;
  const valueW = 74;
  const rowH = opts.compact ? 30 : 36;
  const barH = opts.compact ? 14 : 18;
  const top = 8;
  const axisH = 26;
  const plotX = labelW;
  const plotW = W - labelW - valueW;
  const H = top + regions.length * rowH + axisH;
  const dataMax = Math.max(...regions.map((r) => r.avg ?? 0));
  const max = opts.maxMs ?? niceMax(dataMax);
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max].filter((t) => Number.isInteger(t));
  const x = (v: number) => plotX + (v / max) * plotW;
  const r = 4;

  const grid = ticks
    .map(
      (t) =>
        `<line x1="${x(t).toFixed(1)}" y1="${top}" x2="${x(t).toFixed(1)}" y2="${top + regions.length * rowH}" stroke="${t === 0 ? AXIS : GRID}" stroke-width="1"/>` +
        `<text x="${x(t).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="${INK2}">${t}</text>`,
    )
    .join('');

  const rows = regions
    .map((reg, i) => {
      const cy = top + i * rowH + rowH / 2;
      const y0 = cy - barH / 2;
      const tip =
        reg.avg === null
          ? `${reg.region}：${reg.nodes} 个节点，${reg.responded} 个响应，没有延迟读数`
          : `${reg.region}：平均 ${reg.avg} ms（最低 ${reg.min} ms，最高 ${reg.max} ms）；${reg.nodes} 个节点，${reg.responded} 个响应${reg.timeouts ? `，${reg.timeouts} 个超时` : ''}`;
      let mark = '';
      let value = '';
      if (reg.avg !== null) {
        const w = Math.max(r, (reg.avg / max) * plotW);
        const x0 = plotX;
        mark = `<path d="M${x0},${y0}h${(w - r).toFixed(1)}a${r},${r} 0 0 1 ${r},${r}v${barH - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${(w - r).toFixed(1)}z" fill="${BAR}"/>`;
        value = `<text x="${(x0 + w + 8).toFixed(1)}" y="${cy + 4}" font-size="13" fill="${INK}">${reg.avg} ms</text>`;
      } else {
        value = `<text x="${plotX + 8}" y="${cy + 4}" font-size="13" fill="${INK2}">无延迟读数</text>`;
      }
      return (
        `<g class="chart-row" tabindex="0" data-tip="${esc(tip)}">` +
        `<title>${esc(tip)}</title>` +
        `<rect x="0" y="${cy - rowH / 2}" width="${W}" height="${rowH}" fill="transparent"/>` +
        `<text x="${labelW - 10}" y="${cy + 4}" text-anchor="end" font-size="13" fill="${INK}">${esc(reg.region)}</text>` +
        mark +
        value +
        `</g>`
      );
    })
    .join('');

  return (
    `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(opts.label)}" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,-apple-system,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif">` +
    grid +
    rows +
    `<text x="${W - 4}" y="${H - 8}" text-anchor="end" font-size="12" fill="${INK2}">ms</text>` +
    `</svg>`
  );
}
