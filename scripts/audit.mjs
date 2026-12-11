// 全站自动化审计：对 dist/ 里的构建产物逐页检查。
// 用法：npm run build && npm run audit      （或一步到位：npm run verify）
// 覆盖：技术 SEO、移动端、内容原创性、关键词匹配与分工、品牌资料真实性、Bing 抓取可访问性、仓库首页 README。
// 有 FAIL 时退出码为 1，可直接接入 CI。
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://jichangjiasu.blog';
const CORE_KEYWORDS = ['VPN', '机场 VPN', 'VPN 推荐', '机场加速', 'VPN 机场推荐', 'VPN 加速器'];
const NOINDEX_OK = new Set(['/search/', '/404.html']);

if (!fs.existsSync(DIST)) {
  console.error('没有找到 dist/，请先运行 npm run build');
  process.exit(1);
}

const { parseSource } = await import(pathToFileURL(path.join(ROOT, 'src/lib/parse.ts')).href);
const source = parseSource(fs.readFileSync(path.join(ROOT, 'src/data/airports.source.txt'), 'utf8'));
const affUrls = new Set(source.airports.map((a) => a.affUrl));

/* ───────── 收集页面 ───────── */

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const files = walk(DIST);
const toUrl = (file) => {
  const rel = `/${path.relative(DIST, file).split(path.sep).join('/')}`;
  return rel.endsWith('/index.html') ? rel.slice(0, -'index.html'.length) : rel;
};
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
const strip = (html) => decode(html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

const pages = files
  .filter((f) => f.endsWith('.html'))
  .map((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const url = toUrl(file);
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
    return {
      url,
      html,
      main,
      size: Buffer.byteLength(html),
      title: decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? ''),
      description: decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''),
      canonical: html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '',
      robots: html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? '',
      headings: [...html.matchAll(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => ({ level: Number(m[1]), text: strip(m[2]) })),
      ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]))),
      links: [...html.matchAll(/<a\s[^>]*>/g)].map((m) => ({ tag: m[0], href: decode(attr(m[0], 'href') ?? ''), rel: attr(m[0], 'rel') ?? '', target: attr(m[0], 'target') ?? '' })),
      images: [...html.matchAll(/<img\s[^>]*>/g)].map((m) => m[0]),
      jsonld: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]),
      text: strip(main),
    };
  });
const byUrl = new Map(pages.map((p) => [p.url, p]));
const indexable = pages.filter((p) => !/noindex/.test(p.robots));
const fileUrls = new Set(files.map(toUrl));

/* ───────── 记录器 ───────── */

const groups = [];
let current;
const group = (name) => {
  current = { name, fail: [], warn: [], pass: 0 };
  groups.push(current);
};
const check = (ok, msg, level = 'fail') => {
  if (ok) current.pass++;
  else current[level].push(msg);
};

/* ───────── 1. 技术 SEO ───────── */

group('技术 SEO（Title / Description / Canonical / 标题层级 / 结构化数据）');
const seenTitle = new Map();
const seenDesc = new Map();
for (const p of pages) {
  check(/<html lang="zh-CN"/.test(p.html), `${p.url} 缺少 <html lang="zh-CN">`);
  check(p.title.length > 0, `${p.url} 缺少 <title>`);
  check(p.description.length > 0, `${p.url} 缺少 description`);
  if (!/noindex/.test(p.robots)) check(p.description.length >= 50 && p.description.length <= 170, `${p.url} description 长度 ${p.description.length}（应为 50–170）`);
  check(p.canonical === SITE + (p.url === '/404.html' ? '/404/' : p.url) || p.url === '/404.html', `${p.url} canonical 不是自身：${p.canonical}`);
  const h1 = p.headings.filter((h) => h.level === 1);
  check(h1.length === 1, `${p.url} 有 ${h1.length} 个 H1（应为 1 个）`);
  let prev = 0;
  for (const h of p.headings) {
    if (prev && h.level > prev + 1) {
      check(false, `${p.url} 标题层级跳级：h${prev} → h${h.level}「${h.text.slice(0, 20)}」`);
      break;
    }
    prev = h.level;
  }
  check(p.headings.every((h) => h.text.length > 0), `${p.url} 存在空标题`);
  for (const raw of p.jsonld) {
    try {
      const data = JSON.parse(raw);
      check(data['@context'] === 'https://schema.org' && !!data['@type'], `${p.url} JSON-LD 缺少 @context 或 @type`);
      check(!/"(aggregateRating|review|ratingValue)"/.test(raw), `${p.url} JSON-LD 含评分类标记（本站不做评分）`);
    } catch {
      check(false, `${p.url} JSON-LD 无法解析`);
    }
  }
  check(!/http-equiv="refresh"/i.test(p.html), `${p.url} 使用了 meta refresh`);
}
for (const p of indexable) {
  check(p.title.length <= 60, `${p.url} title 偏长（${p.title.length} 字）：${p.title}`, 'warn');
  check(!seenTitle.has(p.title), `title 重复：${p.url} 与 ${seenTitle.get(p.title)}`);
  seenTitle.set(p.title, p.url);
  check(!seenDesc.has(p.description), `description 重复：${p.url} 与 ${seenDesc.get(p.description)}`);
  seenDesc.set(p.description, p.url);
  check(p.jsonld.length > 0, `${p.url} 没有结构化数据`);
  check(p.url === '/' || /BreadcrumbList/.test(p.jsonld.join('')), `${p.url} 缺少面包屑结构化数据`);
  check(p.headings.some((h) => h.level === 2), `${p.url} 没有 H2`);
  check(/property="og:title"/.test(p.html) && /property="og:image"/.test(p.html), `${p.url} 缺少 Open Graph 标签`);
}

/* ───────── 2. 链接与图片 ───────── */

group('内部链接、外链属性与图片');
for (const p of pages) {
  for (const l of p.links) {
    const href = l.href;
    if (!href) {
      check(false, `${p.url} 存在没有 href 的链接`);
      continue;
    }
    if (href.startsWith('#')) {
      check(p.ids.has(href.slice(1)), `${p.url} 页内锚点不存在：${href}`);
    } else if (href.startsWith('/')) {
      const [pathname, hash] = href.split('#');
      const clean = pathname.split('?')[0];
      check(fileUrls.has(clean), `${p.url} 内部链接失效：${href}`);
      check(clean === '/' || clean.endsWith('/') || /\.[a-z0-9]+$/i.test(clean), `${p.url} 内部链接缺少结尾斜杠：${href}`);
      if (hash && byUrl.has(clean)) check(byUrl.get(clean).ids.has(decodeURIComponent(hash)), `${p.url} 跨页锚点不存在：${href}`);
    } else if (/^https?:\/\//.test(href)) {
      const rel = l.rel.split(/\s+/);
      check(rel.includes('noopener'), `${p.url} 外链缺少 rel=noopener：${href}`);
      check(rel.includes('nofollow'), `${p.url} 外链缺少 rel=nofollow：${href}`);
      if (affUrls.has(href)) check(rel.includes('sponsored'), `${p.url} 推广链接缺少 rel=sponsored：${href}`);
      else check(!href.includes('?code='), `${p.url} 出现资料库之外的推广链接：${href}`);
    } else if (!href.startsWith('mailto:')) {
      check(false, `${p.url} 存在相对链接：${href}`, 'warn');
    }
  }
  for (const img of p.images) {
    check(!!attr(img, 'alt'), `${p.url} 图片缺少 alt：${img.slice(0, 80)}`);
    check(!!attr(img, 'width') && !!attr(img, 'height'), `${p.url} 图片缺少 width/height：${img.slice(0, 80)}`, 'warn');
  }
  for (const svg of p.html.match(/<svg class="chart"[^>]*>/g) ?? []) {
    check(/role="img"/.test(svg) && /aria-label="[^"]+"/.test(svg), `${p.url} 图表缺少可访问名称`);
  }
}
const inbound = new Map(indexable.map((p) => [p.url, 0]));
for (const p of pages) for (const l of p.links) {
  const target = l.href.split('#')[0].split('?')[0];
  if (inbound.has(target) && target !== p.url) inbound.set(target, inbound.get(target) + 1);
}
for (const [url, n] of inbound) check(n >= 2 || url === '/', `${url} 的站内入链只有 ${n} 条`, n === 0 ? 'fail' : 'warn');

/* ───────── 3. 移动端 ───────── */

group('移动端（viewport / 表格可滚动 / 不依赖横向布局）');
const cssFiles = files.filter((f) => f.endsWith('.css'));
const css = cssFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n') + pages.map((p) => (p.html.match(/<style[\s\S]*?<\/style>/g) ?? []).join('\n')).join('\n');
// 压缩器可能把 (min-width:600px) 改写成 (width>=600px)，两种写法都算
const hasBreakpoint = (px) => new RegExp(`@media[^{]*(min-width:\\s*${px}px|width\\s*>=\\s*${px}px)`).test(css);
check(hasBreakpoint(600) && hasBreakpoint(960), '样式表里没有找到移动端优先的断点（600px / 960px）');
check(!/@media[^{]*max-width/.test(css), '样式表使用了 max-width 断点，不符合移动端优先', 'warn');
check(/img,svg\{[^}]*max-width:100%/.test(css.replace(/\s+/g, '')), '样式表缺少 img/svg 的 max-width:100%');
for (const p of pages) {
  check(/<meta name="viewport" content="width=device-width, ?initial-scale=1"/.test(p.html), `${p.url} 缺少 viewport`);
  const tables = (p.html.match(/<table/g) ?? []).length;
  const wrapped = (p.html.match(/<div class="table-wrap">\s*<table/g) ?? []).length;
  check(tables === wrapped, `${p.url} 有 ${tables - wrapped} 个表格没有包在可滚动容器里`);
  check(!/style="[^"]*width:\s*\d{3,}px/.test(p.html), `${p.url} 存在写死的像素宽度`);
  check(p.size < 400 * 1024, `${p.url} HTML 体积 ${(p.size / 1024).toFixed(0)} KB，偏大`, 'warn');
}

/* ───────── 4. 内容原创性与厚度 ───────── */

group('内容原创性（文章段落去重 / 正文厚度）');
const articlePages = indexable.filter((p) => /^\/(vpn-zhishi|kehuduan|xuangou)\/[^/]+\/$/.test(p.url));
const paraOwner = new Map();
for (const p of articlePages) {
  const prose = p.main.match(/<div class="prose">([\s\S]*?)<\/div>\s*<p class="disclosure"/)?.[1] ?? p.main;
  const paras = [...prose.matchAll(/<(p|li)>([\s\S]*?)<\/\1>/g)].map((m) => strip(m[2])).filter((t) => t.length >= 40);
  check(strip(prose).length >= 900, `${p.url} 正文只有 ${strip(prose).length} 字，偏薄`);
  for (const t of new Set(paras)) {
    if (paraOwner.has(t)) check(false, `段落在两篇文章中重复：${paraOwner.get(t)} 与 ${p.url}「${t.slice(0, 30)}…」`);
    else {
      paraOwner.set(t, p.url);
      current.pass++;
    }
  }
}
check(articlePages.length >= 15, `原创文章只有 ${articlePages.length} 篇`);
for (const p of indexable.filter((x) => x.url.startsWith('/jichang/') && x.url !== '/jichang/')) {
  check(p.text.length >= 1500, `${p.url} 品牌页正文只有 ${p.text.length} 字`);
}
for (const p of indexable.filter((x) => x.url.startsWith('/zhuanti/') && x.url !== '/zhuanti/')) {
  check(p.text.length >= 800, `${p.url} 专题页正文只有 ${p.text.length} 字`);
}
// 不得出现评分 / 排名类措辞的断言（「不排名」「不代表排名」等否定用法除外）
for (const p of indexable) {
  const hit = p.text.match(/(综合评分|推荐指数|[\d.]+\s*分（满分|★|⭐|排名第[一二三\d]|第一名的)/);
  check(!hit, `${p.url} 出现评分 / 排名类措辞：${hit?.[0]}`);
}

/* ───────── 5. 关键词匹配 ───────── */

group('关键词匹配（核心关键词覆盖）');
const home = byUrl.get('/');
for (const kw of CORE_KEYWORDS) {
  check(home.text.includes(kw) || home.title.includes(kw), `首页正文没有出现核心关键词「${kw}」`);
  const inTitle = indexable.filter((p) => p.title.includes(kw) || p.headings.some((h) => h.level === 1 && h.text.includes(kw)));
  check(inTitle.length >= 1 || kw === 'VPN 机场推荐', `没有任何页面的 Title / H1 覆盖「${kw}」`);
}
const tuijian = byUrl.get('/vpn-tuijian/');
check(!!tuijian && tuijian.title.includes('VPN 推荐') && tuijian.title.includes('机场 VPN'), '/vpn-tuijian/ 的 title 应同时包含「VPN 推荐」「机场 VPN」');
check(!!tuijian && ['机场 VPN 推荐', 'VPN 机场推荐'].every((k) => tuijian.text.includes(k)), '/vpn-tuijian/ 正文应覆盖「机场 VPN 推荐」「VPN 机场推荐」');
check(indexable.some((p) => p.title.includes('VPN 加速器')), '没有以「VPN 加速器」为题的页面');
for (const p of indexable) {
  // 关键词堆砌检查：单个核心词在正文中的占比不应过高
  for (const kw of ['VPN 推荐', '机场 VPN', 'VPN 加速器']) {
    const n = p.text.split(kw).length - 1;
    const density = (n * kw.length) / Math.max(p.text.length, 1);
    check(density < 0.06, `${p.url}「${kw}」密度 ${(density * 100).toFixed(1)}%，可能堆砌`, 'warn');
  }
}

/* ───────── 5b. 关键词分工（防止页面互相抢词） ───────── */

group('关键词分工（一个词只由一个页面承接，页面之间不抢词）');
const SITE_SUFFIX = ' - 机场加速';
const bareTitle = (p) => (p.url === '/' ? p.title : p.title.replace(SITE_SUFFIX, ''));
const h1Of = (p) => p.headings.find((h) => h.level === 1)?.text ?? '';
// 关键词 → 唯一承接页。allow 是因为词与词之间的包含关系而必然带上该词的页面。
// 新增页面或改标题时，如果想用这里的词，应该改去加强承接页，而不是另起一页。
const KEYWORD_OWNERS = [
  { kw: 'VPN 推荐', owner: '/vpn-tuijian/' },
  { kw: '机场 VPN 推荐', owner: '/vpn-tuijian/' },
  { kw: 'VPN 机场推荐', owner: '/vpn-tuijian/' },
  { kw: 'VPN 加速器', owner: '/xuangou/vpn-jiasuqi-jichang-zijian/' },
  { kw: 'VPN 是什么', owner: '/vpn-zhishi/vpn-shi-shenme/', allow: ['/vpn-zhishi/jichang-vpn-shi-shenme/'] },
  { kw: '机场 VPN 是什么', owner: '/vpn-zhishi/jichang-vpn-shi-shenme/' },
  { kw: '机场 VPN 品牌库', owner: '/jichang/' },
  { kw: '优惠码', owner: '/youhuima/' },
];
const ownerOf = new Map(KEYWORD_OWNERS.map((k) => [k.kw, k]));

// 1) 标题与 H1：这些词只能出现在承接页
for (const { kw, owner, allow = [] } of KEYWORD_OWNERS) {
  const ownerPage = byUrl.get(owner);
  check(!!ownerPage && (bareTitle(ownerPage).includes(kw) || h1Of(ownerPage).includes(kw) || ownerPage.description.includes(kw)), `「${kw}」的承接页 ${owner} 不存在，或标题 / H1 / 描述里没有这个词`);
  for (const p of indexable) {
    if (p.url === owner || allow.includes(p.url)) continue;
    check(!bareTitle(p).includes(kw) && !h1Of(p).includes(kw), `${p.url} 的标题或 H1 含「${kw}」，会和承接页 ${owner} 抢词`);
  }
}
// 「机场加速」是站名，只有首页的标题以它开头
for (const p of indexable) if (p.url !== '/') check(!bareTitle(p).startsWith('机场加速'), `${p.url} 的标题以站名「机场加速」开头，会和首页抢词`);

// 2) H2 / H3：其他页面的小标题不要再用这些词（文章列表里原样列出承接页标题的除外）
for (const kw of ['VPN 推荐', '机场 VPN 推荐', 'VPN 机场推荐', 'VPN 加速器', '机场 VPN 是什么']) {
  const { owner, allow = [] } = ownerOf.get(kw);
  const ownerH1 = h1Of(byUrl.get(owner) ?? { headings: [] });
  for (const p of indexable) {
    if (p.url === owner || allow.includes(p.url)) continue;
    const bad = p.headings.filter((h) => (h.level === 2 || h.level === 3) && h.text.includes(kw) && h.text !== ownerH1);
    check(bad.length === 0, `${p.url} 的小标题「${bad[0]?.text.slice(0, 24)}」含「${kw}」，会和承接页 ${owner} 抢词`);
  }
}

// 3) 品牌名：每个品牌名只出现在自己品牌页的标题 / H1 里，品牌名之间互不包含
for (const a of source.airports) {
  const own = `/jichang/${a.slug}/`;
  const ownPage = byUrl.get(own);
  check(!!ownPage && bareTitle(ownPage).includes(a.name) && h1Of(ownPage).includes(a.name), `${own} 的标题或 H1 里没有品牌名「${a.name}」`);
  for (const p of indexable) {
    if (p.url === own) continue;
    check(!bareTitle(p).includes(a.name) && !h1Of(p).includes(a.name), `${p.url} 的标题或 H1 含品牌名「${a.name}」，会和品牌页 ${own} 抢词`);
  }
  for (const b of source.airports) {
    if (a !== b) check(!b.name.includes(a.name), `品牌名「${a.name}」被「${b.name}」包含，搜索时两页会互相干扰`);
  }
}

// 4) 标题主词（冒号前的部分）全站唯一
const headOwner = new Map();
for (const p of indexable) {
  const head = bareTitle(p).split(/[：:]/)[0].trim();
  check(!headOwner.has(head), `${p.url} 与 ${headOwner.get(head)} 的标题主词相同：「${head}」`);
  headOwner.set(head, p.url);
}

// 5) 结构化数据里的 keywords：通用大词只归首页与承接页，品牌页、专题页、文章页不声明
for (const p of indexable) {
  for (const raw of p.jsonld) {
    let items = [];
    try {
      items = String(JSON.parse(raw).keywords ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    } catch {
      /* 解析失败已在技术 SEO 一组里报过 */
    }
    for (const item of items) {
      check(item !== 'VPN' && item !== '机场 VPN', `${p.url} 的结构化数据 keywords 里有通用大词「${item}」，这类词只归首页`);
      const k = ownerOf.get(item);
      if (k) check(p.url === k.owner || (k.allow ?? []).includes(p.url), `${p.url} 的结构化数据 keywords 里有「${item}」，这个词归 ${k.owner}`);
    }
  }
}

// 6) 内链锚文本：含这些词的站内链接必须指向承接页；同一段锚文本不应指向不同页面
const anchorTargets = new Map();
for (const p of indexable) {
  for (const m of p.html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)) {
    const href = decode(m[1].match(/href="([^"]*)"/)?.[1] ?? '');
    if (!href.startsWith('/') || href.startsWith('//')) continue; // 只看站内链接；页内锚点和外链不算
    const text = strip(m[2]);
    const target = href.split('#')[0];
    if (!text) continue;
    for (const kw of ['VPN 推荐', 'VPN 机场推荐', 'VPN 加速器', '机场 VPN 是什么', '机场 VPN 品牌库']) {
      if (text.includes(kw)) check(target === ownerOf.get(kw).owner, `${p.url} 有锚文本「${text.slice(0, 24)}」含「${kw}」却指向 ${target}，应指向 ${ownerOf.get(kw).owner}`);
    }
    if (text.length >= 4 && text.length <= 30) {
      if (!anchorTargets.has(text)) anchorTargets.set(text, new Set());
      anchorTargets.get(text).add(target);
    }
  }
}
for (const [text, targets] of anchorTargets) {
  check(targets.size === 1, `锚文本「${text}」同时指向 ${[...targets].join('、')}`, 'warn');
}

/* ───────── 6. 品牌资料真实性 ───────── */

group('品牌资料真实性（页面内容与资料库逐项核对）');
check(home.description.includes(`${source.airports.length} 家`), `站点描述里的品牌数量与资料库（${source.airports.length} 家）不一致`);
for (const a of source.airports) {
  const p = byUrl.get(`/jichang/${a.slug}/`);
  if (!p) {
    check(false, `资料库品牌「${a.listName}」没有生成页面`);
    continue;
  }
  const h1 = p.headings.find((h) => h.level === 1)?.text ?? '';
  check(h1 === a.title.replace(/\s+/g, ' '), `${p.url} H1 与资料库标题不一致`);
  const aff = p.links.filter((l) => l.href === a.affUrl);
  check(aff.length >= 1, `${p.url} 没有该品牌的推广链接`);
  check(p.links.filter((l) => affUrls.has(l.href) && l.href !== a.affUrl && !/acard|btn/.test(l.tag)).length === 0, `${p.url} 正文混入了其他品牌的推广链接`);
  if (a.coupon) check(p.text.includes(a.coupon), `${p.url} 没有出现资料库中的优惠码 ${a.coupon}`);
  check(p.text.includes(a.updated), `${p.url} 没有标注资料核对日期 ${a.updated}`);
  if (a.entryPlan) check(p.text.includes(`¥${a.entryPlan.prices['月付']}`), `${p.url} 没有出现月付起价 ¥${a.entryPlan.prices['月付']}`);
  const m = a.title.match(/月付\s*¥\s*([\d.]+)/);
  if (m && a.entryPlan) check(parseFloat(m[1]) === a.entryPlan.prices['月付'], `${a.listName} 标题价格 ¥${m[1]} 与解析出的月付起价 ¥${a.entryPlan.prices['月付']} 不一致`);
  for (const sec of a.sections) check(p.ids.has(sec.id), `${p.url} 缺少小节 #${sec.id}`);
  for (const t of a.latencyTests) {
    check(p.text.includes(`平均延迟 ${t.avg} ms`) || p.text.includes(`平均 ${t.avg} ms`), `${p.url} 没有出现实测平均延迟 ${t.avg} ms`);
    const line = a.sections[9].lines.find((l) => /响应率\s*[\d.]+%/.test(l));
    const rate = line?.match(/响应率\s*([\d.]+)%/)?.[1];
    if (rate) check(Math.abs(parseFloat(rate) - t.rate) < 0.06, `${a.listName} 响应率：资料库 ${rate}% 与按表格重算的 ${t.rate}% 不一致`);
  }
  if (a.testPending) check(p.text.includes('待观察实测中'), `${p.url} 应标注「待观察实测中」`);
  check(p.text.includes('推广链接'), `${p.url} 没有明示推广关系`);
}
check(pages.filter((p) => p.url.startsWith('/jichang/') && p.url !== '/jichang/').length === source.airports.length, '品牌页数量与资料库不一致');

/* ───────── 7. Bing 抓取可访问性 ───────── */

group('Bing 抓取可访问性（robots / sitemap / IndexNow / noindex）');
const robotsFile = path.join(DIST, 'robots.txt');
const robots = fs.existsSync(robotsFile) ? fs.readFileSync(robotsFile, 'utf8') : '';
check(/User-agent: \*/.test(robots) && /Allow: \//.test(robots), 'robots.txt 缺少 User-agent / Allow');
check(!/Disallow: \/\s*$/m.test(robots), 'robots.txt 屏蔽了全站');
check(robots.includes(`Sitemap: ${SITE}/sitemap.xml`), 'robots.txt 没有声明 sitemap');
const sitemapFile = path.join(DIST, 'sitemap.xml');
const sitemap = fs.existsSync(sitemapFile) ? fs.readFileSync(sitemapFile, 'utf8') : '';
const smUrls = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)].map((m) => ({ loc: m[1], lastmod: m[2] }));
check(smUrls.length > 0, 'sitemap.xml 为空或不存在');
const smSet = new Set(smUrls.map((u) => u.loc.replace(SITE, '')));
for (const u of smUrls) {
  check(u.loc.startsWith(`${SITE}/`), `sitemap 中出现站外地址：${u.loc}`);
  check(byUrl.has(u.loc.replace(SITE, '')), `sitemap 中的地址没有对应页面：${u.loc}`);
  check(/^\d{4}-\d{2}-\d{2}$/.test(u.lastmod), `sitemap lastmod 格式错误：${u.loc}`);
}
for (const p of indexable) check(smSet.has(p.url), `可索引页面不在 sitemap 中：${p.url}`);
for (const p of pages.filter((x) => /noindex/.test(x.robots))) {
  check(NOINDEX_OK.has(p.url), `${p.url} 被标记为 noindex，但不在允许清单里`);
  check(!smSet.has(p.url), `noindex 页面出现在 sitemap 中：${p.url}`);
}
const keyFiles = fs.readdirSync(DIST).filter((f) => /^[a-f0-9]{32}\.txt$/.test(f));
check(keyFiles.length === 1, `IndexNow 密钥文件应有且只有 1 个，实际 ${keyFiles.length} 个`);
if (keyFiles.length === 1) check(fs.readFileSync(path.join(DIST, keyFiles[0]), 'utf8').trim() === keyFiles[0].replace('.txt', ''), 'IndexNow 密钥文件内容与文件名不一致');
check(fs.existsSync(path.join(DIST, 'rss.xml')), '缺少 rss.xml');
check(fs.existsSync(path.join(DIST, 'favicon.ico')) && fs.existsSync(path.join(DIST, 'og-default.png')), '缺少 favicon.ico 或 og-default.png');
check(fs.existsSync(path.join(DIST, '404.html')), '缺少 404.html');
for (const p of indexable) {
  // 正文必须在不执行脚本的情况下可读：主要内容不依赖 JS 渲染
  check(p.text.length >= 300, `${p.url} 无脚本时正文只有 ${p.text.length} 字`);
  const ext = [...p.html.matchAll(/<(?:script|link|img|iframe)\s[^>]*(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith(SITE));
  check(ext.length === 0, `${p.url} 加载了站外资源：${ext[0]}`);
}

/* ───────── 8. 仓库首页 README ───────── */

group('仓库首页 README（与资料库和文章保持同步）');
const { renderReadme } = await import('./make-readme.mjs');
const readmeExpected = await renderReadme();
const readmeFile = path.join(ROOT, 'README.md');
const readmeActual = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, 'utf8').replace(/\r\n/g, '\n') : '';
check(readmeActual === readmeExpected, 'README.md 不是最新：资料库或文章有改动后需要运行 npm run readme');
check(readmeActual.includes('推广声明') && readmeActual.includes('推广链接'), 'README.md 没有明示推广关系');
check(!/(综合评分|推荐指数|★|⭐|排名第[一二三\d]|第一名的)/.test(readmeActual), 'README.md 出现评分 / 排名类措辞');
for (const a of source.airports) {
  check(readmeActual.includes(`](${a.affUrl})`), `README.md 缺少 ${a.listName} 的官网推广链接`);
  check(readmeActual.includes(`${SITE}/jichang/${a.slug}/`), `README.md 缺少 ${a.listName} 的资料页链接`);
  if (a.coupon) check(readmeActual.includes(`\`${a.coupon}\``), `README.md 缺少 ${a.listName} 的优惠码 ${a.coupon}`);
}
// README 里指向本站的链接必须都有对应页面
for (const m of readmeActual.matchAll(/\]\((https:\/\/jichangjiasu\.blog[^)#\s]*)(#[^)\s]*)?\)/g)) {
  const u = m[1].replace(SITE, '') || '/';
  check(byUrl.has(u), `README.md 里的链接没有对应页面：${m[1]}`);
}
// README 里的站外链接只能是资料库里的推广链接
for (const m of readmeActual.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
  if (!m[1].startsWith(SITE)) check(affUrls.has(m[1]), `README.md 出现资料库之外的站外链接：${m[1]}`);
}

/* ───────── 报告 ───────── */

let fails = 0;
let warns = 0;
console.log(`\n机场加速 · 全站审计报告`);
console.log(`页面 ${pages.length} 个（可索引 ${indexable.length}）｜品牌 ${source.airports.length} 家｜文章 ${articlePages.length} 篇｜sitemap ${smUrls.length} 条\n`);
for (const g of groups) {
  const status = g.fail.length ? 'FAIL' : g.warn.length ? 'WARN' : 'PASS';
  console.log(`[${status}] ${g.name}`);
  console.log(`       通过 ${g.pass} 项，警告 ${g.warn.length} 项，失败 ${g.fail.length} 项`);
  for (const m of g.fail.slice(0, 25)) console.log(`       ✗ ${m}`);
  if (g.fail.length > 25) console.log(`       … 另有 ${g.fail.length - 25} 项失败`);
  for (const m of g.warn.slice(0, 12)) console.log(`       ! ${m}`);
  if (g.warn.length > 12) console.log(`       … 另有 ${g.warn.length - 12} 项警告`);
  fails += g.fail.length;
  warns += g.warn.length;
}
console.log(`\n合计：失败 ${fails} 项，警告 ${warns} 项。${fails ? '请修复失败项后再发布。' : '可以发布。'}`);
process.exit(fails ? 1 : 0);
