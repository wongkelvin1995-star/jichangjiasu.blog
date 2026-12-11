// 一次性生成站点图片资源：favicon.ico、apple-touch-icon.png、logo.png、og-default.png。
// 用法：node scripts/make-assets.mjs
// 生成结果已提交在 public/ 下；只有改了站名、标语或配色时才需要重新运行。
// OG 图里的中文依赖本机字体（微软雅黑 / 苹方 / Noto Sans CJK），请在装有中文字体的机器上运行。
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const pub = path.join(process.cwd(), 'public');
const mark = fs.readFileSync(path.join(pub, 'favicon.svg'));
const FONT = `'Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Noto Sans SC',sans-serif`;

const png = (size) => sharp(mark, { density: 72 * (size / 40) * 2 }).resize(size, size).png().toBuffer();

// favicon.ico：ICO 容器里直接放一张 32×32 的 PNG
const p32 = await png(32);
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
const entry = Buffer.alloc(16);
entry.writeUInt8(32, 0);
entry.writeUInt8(32, 1);
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(p32.length, 8);
entry.writeUInt32LE(22, 12);
fs.writeFileSync(path.join(pub, 'favicon.ico'), Buffer.concat([header, entry, p32]));

fs.writeFileSync(path.join(pub, 'apple-touch-icon.png'), await png(180));
fs.writeFileSync(path.join(pub, 'logo.png'), await png(512));

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0a2547"/>
      <stop offset="1" stop-color="#14427f"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <rect x="0" y="606" width="1200" height="24" fill="#071a33"/>
  <g transform="translate(90,96) scale(2.6)">
    <rect width="40" height="40" rx="8" fill="#ffffff"/>
    <path d="M9 26.5 20 9l11 17.5-11-5.2z" fill="#0e3263"/>
    <path d="M12.5 31.5h15" stroke="#1f6fd0" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <text x="222" y="170" font-family="${FONT}" font-size="64" font-weight="700" fill="#ffffff">机场加速</text>
  <text x="90" y="330" font-family="${FONT}" font-size="76" font-weight="700" fill="#ffffff">VPN 网络知识</text>
  <text x="90" y="430" font-family="${FONT}" font-size="76" font-weight="700" fill="#ffffff">机场 VPN 资料库</text>
  <text x="90" y="520" font-family="${FONT}" font-size="34" fill="#c5d5ec">真实品牌资料 · 标明来源的测速数据 · 不评分不排名</text>
  <text x="1110" y="170" text-anchor="end" font-family="${FONT}" font-size="34" fill="#9fc3f5">jichangjiasu.blog</text>
</svg>`;
fs.writeFileSync(path.join(pub, 'og-default.png'), await sharp(Buffer.from(og)).png().toBuffer());

console.log('已生成：favicon.ico、apple-touch-icon.png、logo.png、og-default.png');
