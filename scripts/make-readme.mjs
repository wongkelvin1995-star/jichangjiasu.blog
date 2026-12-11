// 生成仓库首页 README.md：机场资讯（品牌资料 + 官网推广链接）、VPN 机场文章与专题索引。
// 内容全部取自资料库（src/data/airports.source.txt）和文章 frontmatter，不手写任何品牌数据，
// 取数与格式化用的是网站页面的同一套函数（src/lib/format.ts、topic-defs.ts）。
// 用法：npm run readme        npm run verify 会先自动执行一次；审计会检查 README 是否最新。
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const README = path.join(ROOT, 'README.md');
const lib = (file) => import(pathToFileURL(path.join(ROOT, 'src', file)).href);

/** 表格单元格里的竖线要转义，否则会被当成分列 */
const cell = (s) => String(s ?? '—').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const html = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function readArticles(categoryIds) {
  const dir = path.join(ROOT, 'src/content/articles');
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const front = fs.readFileSync(path.join(dir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      const get = (key) => front.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^(['"])(.*)\1$/, '$2');
      const a = { slug: f.replace(/\.md$/, ''), title: get('title'), description: get('description'), category: get('category'), order: Number(get('order') ?? 99) };
      if (!a.title || !a.description || !categoryIds.includes(a.category)) throw new Error(`文章 ${f} 的 frontmatter 缺少 title / description / category`);
      return a;
    })
    .sort((x, y) => categoryIds.indexOf(x.category) - categoryIds.indexOf(y.category) || x.order - y.order || x.slug.localeCompare(y.slug));
}

export async function renderReadme() {
  const { parseSource } = await lib('lib/parse.ts');
  const F = await lib('lib/format.ts');
  const { TOPICS, pickAirports, topicUrl } = await lib('lib/topic-defs.ts');
  const { SITE, CATEGORIES, CATEGORY_IDS } = await lib('consts.ts');

  const { airports, updated } = parseSource(fs.readFileSync(path.join(ROOT, 'src/data/airports.source.txt'), 'utf8'));
  const articles = readArticles(CATEGORY_IDS);
  const site = (p) => `${SITE.url}${p}`;
  const n = airports.length;
  const nodes = (a) => `${a.nodeCountText ?? '—'} 个 · ${a.regions.length}${a.regionsOpen ? '+' : ''} 个地区`;
  const couponShort = (a) => (a.coupon ? `\`${a.coupon}\`${a.discount ? `（${a.discount.split('（')[0]}）` : ''}` : '—');
  const latency = airports.filter((a) => a.latencyTests.length).map((a) => ({ a, t: a.latencyTests[0] })).sort((x, y) => x.t.startHour - y.t.startHour);
  const pending = airports.filter((a) => a.testPending).length;

  const out = [];
  const P = (...lines) => out.push(...lines);

  P(
    '<!-- 本文件由 scripts/make-readme.mjs 根据资料库和文章自动生成，请勿手改。更新资料或文章后运行 npm run readme。 -->',
    '',
    `# ${SITE.name}：VPN 机场推荐与机场 VPN 资料库`,
    '',
    `[${SITE.name}](${site('/')})（${SITE.domain}）是独立的第三方科技博客，专注 VPN 与机场 VPN：整理 ${n} 家机场 VPN 的套餐价格、线路节点、优惠码与官网入口，并用原创文章讲清 VPN 是什么、机场 VPN 怎么选、专线与测速数据怎么看。这一页是全站内容的索引，机场资讯在前，VPN 机场文章在后。品牌资料最近核对于 ${updated}。`,
    '',
    `> **推广声明**：本页各品牌的「官网」链接均为推广链接，你通过它注册购买时本站可能获得佣金，你支付的价格不会因此增加。本站不评分、不排名，表格按资料库收录顺序排列，先后不代表优劣。详见[推广声明](${site('/tuiguang-shengming/')})。`,
    '',
    '**目录**：[机场资讯](#jichang) · [各品牌核心资料](#pinpai) · [节点延迟实测](#cesu) · [VPN 机场文章](#wenzhang) · [机场 VPN 专题](#zhuanti) · [内容原则](#yuanze)',
    '',
    '**网站入口**：',
    '',
    `- [VPN 推荐与机场 VPN 推荐：${n} 家参数对比](${site('/vpn-tuijian/')})`,
    `- [机场 VPN 品牌库](${site('/jichang/')})：每个品牌一页完整资料`,
    `- [机场 VPN 优惠码汇总](${site('/youhuima/')})`,
    `- [机场 VPN 节点测速数据](${site('/cesu/')})`,
    `- [机场 VPN 专题](${site('/zhuanti/')})：按线路、价格、流量与用途筛选`,
    '',
  );

  P(
    '<a name="jichang"></a>',
    '',
    `## 机场资讯：${n} 家机场 VPN 资料与官网入口`,
    '',
    `价格为资料库 ${updated} 核对的标价，未计优惠码，实付金额以各品牌官网结算页为准。「月付起价」指常规周期套餐中最低的月付价格，不含限时、试用类小包。点击品牌名查看完整资料页。`,
    '',
    '| 品牌 | 月付起价 | 最高档流量 | 线路 | 节点 | 优惠码 | 官网（推广链接） |',
    '|---|---|---|---|---|---|---|',
    ...airports.map(
      (a) =>
        `| [${cell(a.name)}](${site(F.airportUrl(a))}) | ${cell(F.entryText(a))} | ${a.maxTrafficGB !== undefined ? `${F.gb(a.maxTrafficGB)}/月` : '—'} | ${cell(F.lineShort(a))} | ${cell(nodes(a))} | ${couponShort(a)} | [前往官网](${a.affUrl}) |`,
    ),
    '',
  );

  P('<a name="pinpai"></a>', '', '## 各品牌核心资料', '', '点击展开。只列资料库里有记录的项目；流媒体与 AI 工具是资料库记录的支持范围，平台的识别规则会变化，实际情况以使用时为准。', '');
  for (const a of airports) {
    const rows = [];
    const add = (k, v) => v && rows.push(`- **${k}**：${v}`);
    const mini = a.yearlyMini?.yearPrice !== undefined ? a.yearlyMini : undefined;
    add('月付起价', `${F.entryText(a)}${a.entryPlan ? `，套餐「${a.entryPlan.name}」` : ''}`);
    add('最高档流量', a.maxTrafficGB !== undefined ? `${F.gb(a.maxTrafficGB)}/月` : undefined);
    add('年付小包', mini ? `${F.yuan(mini.yearPrice)}/年${mini.trafficText ? ` · ${mini.trafficText}` : ''}，套餐「${mini.name}」` : undefined);
    add('线路', a.lineType ? `${a.lineType}${a.protocols.length ? `；协议：${a.protocols.join(' / ')}` : ''}` : undefined);
    add('节点', a.regionsText);
    add('倍率', a.multiplier);
    add('设备', a.devices);
    add('流媒体', a.streaming);
    add('AI 工具', a.aiTools);
    add('支付', a.payment);
    add('退款', a.refund);
    add('试用', a.trial);
    add('优惠码', a.coupon ? `\`${a.coupon}\`${a.discount ? `，${a.discount}` : ''}` : undefined);
    add('资料核对', a.updated);
    P(
      '<details>',
      `<summary><b>${html(a.name)}</b>${a.enName ? `（${html(a.enName)}）` : ''}${a.positioning ? `：${html(a.positioning)}` : ''}</summary>`,
      '',
      ...rows,
      '',
      `[查看${F.sp(a.name)}完整资料](${site(F.airportUrl(a))}) · [前往${F.sp(a.name)}官网](${a.affUrl})（推广链接）`,
      '',
      '</details>',
      '',
    );
  }

  P(
    '<a name="cesu"></a>',
    '',
    '## 节点延迟实测',
    '',
    `资料库中 ${latency.length} 家品牌附有节点延迟实测，下表按测试时段先后排列。读数是客户端显示的节点延迟，不含带宽；各品牌测试时段不同，不宜直接横向比较，也不代表长期表现。另有 ${pending} 家标注为「待观察实测中」。`,
    '',
    '| 品牌 | 测试时段（北京时间） | 节点数 | 响应率 | 平均延迟 |',
    '|---|---|---|---|---|',
    ...latency.map(({ a, t }) => `| [${cell(a.name)}](${site(`${F.airportUrl(a)}#cesu`)}) | ${cell(t.window)} | ${t.total} | ${t.rate}% | ${t.avg} ms |`),
    '',
    `完整数据、图表与读数说明见[机场 VPN 节点测速数据](${site('/cesu/')})。`,
    '',
  );

  P('<a name="wenzhang"></a>', '', `## VPN 机场文章（${articles.length} 篇）`, '', '全部为原创的技术与方法说明，不含推广链接，也不针对任何品牌给出评分。', '');
  for (const id of CATEGORY_IDS) {
    const list = articles.filter((x) => x.category === id);
    P(`### ${CATEGORIES[id].name}（${list.length} 篇）`, '', ...list.map((x) => `- [${x.title}](${site(`/${x.category}/${x.slug}/`)})：${x.description}`), '');
  }

  P(
    '<a name="zhuanti"></a>',
    '',
    `## 机场 VPN 专题（${TOPICS.length} 个）`,
    '',
    '每个专题是一条写明的筛选口径加一张对照表，进不进表只看是否满足口径。',
    '',
    ...TOPICS.map((t) => `- [${t.name}（${pickAirports(t, airports).length} 家）](${site(topicUrl(t))})：${t.criteria}`),
    '',
  );

  P(
    '<a name="yuanze"></a>',
    '',
    '## 内容原则',
    '',
    '- **第三方视角**：本站不运营任何 VPN 或机场服务，品牌资料来自官网公开信息与站长核实数据，每一页都标注核对日期。',
    '- **不评分、不排名**：只做参数对照和按口径筛选，把判断留给读者。',
    '- **只提取、不补全**：资料库里没有记录的项目不显示，不用猜测填充。',
    '- **测速标明来源**：每组数据都写明测试时间、测试内容和数据来源，区分站长实测与品牌方提供。',
    `- **推广关系公开**：本页与网站上的品牌官网链接均为推广链接，详见[推广声明](${site('/tuiguang-shengming/')})与[编辑准则](${site('/bianji-zhunze/')})。`,
    '',
    '合规提示：本页内容仅供网络技术学习与资料参考，不构成任何使用建议。请遵守你所在国家和地区的法律法规，以及所访问服务的用户协议。',
    '',
    '## 关于本仓库',
    '',
    `本仓库是 ${SITE.domain} 的站点源码（Astro 静态站）。本地运行、更新资料、发布与收录的说明见 [DEVELOPMENT.md](DEVELOPMENT.md)。`,
    '',
  );

  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const text = await renderReadme();
  const before = fs.existsSync(README) ? fs.readFileSync(README, 'utf8').replace(/\r\n/g, '\n') : '';
  if (before === text) console.log('README.md 已是最新');
  else {
    fs.writeFileSync(README, text, 'utf8');
    console.log(`README.md 已更新（${text.split('\n').length} 行）`);
  }
}
