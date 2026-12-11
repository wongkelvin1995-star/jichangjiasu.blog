// 专题页定义。每个专题 = 一条写明的筛选口径 + 一张由资料库字段生成的对照表。
// 专题不排名、不打分：进不进表只看是否满足口径，表内顺序按写明的字段排序。
// 本文件不读取资料库（品牌列表由调用方传入），所以 scripts/ 下的 Node 脚本也能直接引用。
// 页面请从 topics.ts 引用，那里补上了绑定资料库的 topicAirports。
import { entryPrice, gb, yuan, type Faq } from './format.ts';
import type { Airport, Plan } from './parse.ts';

export interface TopicColumn {
  head: string;
  cell: (a: Airport) => string;
  num?: boolean;
}

export interface Topic {
  slug: string;
  name: string;
  title: string;
  description: string;
  keywords: string[];
  intro: string[];
  criteria: string;
  sortNote: string;
  filter: (a: Airport) => boolean;
  sort?: (a: Airport, b: Airport) => number;
  columns: TopicColumn[];
  notes: string[];
  articles: string[];
  faq: Faq[];
}

const perGB = (price: number | undefined, g: number | undefined) =>
  price !== undefined && g ? `约 ¥${(price / g).toFixed(2)}` : '—';

const topPlan = (a: Airport): Plan | undefined =>
  (a.planGroups.find((g) => g.kind === 'cycle')?.plans ?? [])
    .filter((p) => p.trafficGB !== undefined)
    .sort((x, y) => y.trafficGB! - x.trafficGB!)[0];

const packs = (a: Airport, kind: 'unlimited' | 'custom') => a.planGroups.find((g) => g.kind === kind)?.plans ?? [];

const packText = (p: Plan) => {
  const price = p.detail.match(/(?:一次性\s*)?¥\s*[\d.]+(?:\s*\/\s*[年月天周])?/)?.[0] ?? '';
  return `${p.trafficText ?? ''}${p.trafficText && price ? ' ' : ''}${price}`.trim() || p.detail;
};

const byRank = (a: Airport, b: Airport) => a.rank - b.rank;

export const TOPICS: Topic[] = [
  {
    slug: 'iepl-zhuanxian',
    name: 'IEPL 专线机场',
    title: 'IEPL 专线机场 VPN：线路说明与品牌对照',
    description:
      'IEPL 专线机场 VPN 专题：解释 IEPL 国际以太网专线与普通中转线路的区别，并按资料库「线路类型」字段列出标注使用 IEPL 专线的机场 VPN 及其月付起价、节点数量。',
    keywords: ['IEPL 专线', 'IEPL 机场', 'IEPL 专线机场 VPN', 'IEPL 专线机场对照'],
    intro: [
      'IEPL（International Ethernet Private Line，国际以太网专线）是运营商出售给企业的跨境专用线路。它在两端之间提供独占带宽，数据不经过公共互联网的国际出口，因此晚高峰时段延迟和丢包的波动通常比走公网的线路小。',
      '机场 VPN 说「IEPL 专线」，一般指跨境这一段用了专线：用户先连到境内入口，再经专线到达境外落地节点。专线成本高，所以这类套餐的每 GB 价格往往高于普通中转，但也有品牌只在部分档位或部分地区使用专线——下表保留了资料库里的线路原文，方便看清这一点。',
    ],
    criteria: '资料库「线路类型」字段的原文中出现「IEPL」的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => a.hasIEPL,
    sort: byRank,
    columns: [
      { head: '线路类型（资料库原文）', cell: (a) => a.lineType ?? '—' },
      { head: '月付起价', cell: (a) => yuan(entryPrice(a)), num: true },
      { head: '节点数', cell: (a) => a.nodeCountText ?? '—', num: true },
    ],
    notes: [
      '「专线」描述的是线路类型，不等于速度承诺。同样标注 IEPL 的两家机场，入口质量、带宽余量和落地节点都可能不同。',
      '部分品牌只有高档位或特定套餐使用 IEPL（见线路原文），购买前请在品牌资料页核对自己要买的那一档。',
    ],
    articles: ['iepl-iplc-zhuanxian', 'wangaofeng-biansu', 'yanchi-doudong-daikuan'],
    faq: [
      {
        q: 'IEPL 专线机场一定比普通机场快吗？',
        a: '不一定。IEPL 解决的是跨境段的拥堵和波动问题，对晚高峰的稳定性帮助较大；但下载速度还取决于入口带宽、落地节点带宽和同时在线人数。判断一家机场是否适合自己，仍然要看它在你常用时段的实测表现。',
      },
      {
        q: 'IEPL 和 IPLC 应该选哪个？',
        a: '对普通用户而言两者体验接近，都属于不走公网国际出口的专线。IPLC 是传统的专用电路，IEPL 基于以太网、带宽配置更灵活。比起纠结名称，更应该看该品牌的实测延迟、流量价格和退款政策。',
      },
    ],
  },
  {
    slug: 'iplc-zhuanxian',
    name: 'IPLC 专线机场',
    title: 'IPLC 专线机场 VPN：线路说明与品牌对照',
    description:
      'IPLC 专线机场 VPN 专题：说明 IPLC 国际专线的含义与适用场景，并按资料库「线路类型」字段列出标注使用 IPLC 专线的机场 VPN、月付起价与节点数量。',
    keywords: ['IPLC 专线', 'IPLC 机场', 'IPLC 专线机场 VPN', 'IPLC 专线机场对照'],
    intro: [
      'IPLC（International Private Leased Circuit，国际专用租用线路）是点对点的跨境专用电路。和 IEPL 一样，它不经过公共互联网的国际出口，带宽由租用方独占，是机场 VPN 里最常见的两种专线之一。',
      '资料库里标注 IPLC 的品牌数量最多。有的品牌全部套餐都走 IPLC，有的只在年付小包或轻量版上使用 IPLC、主力套餐使用 IEPL。下表同样保留线路原文，请以原文为准。',
    ],
    criteria: '资料库「线路类型」字段的原文中出现「IPLC」的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => a.hasIPLC,
    sort: byRank,
    columns: [
      { head: '线路类型（资料库原文）', cell: (a) => a.lineType ?? '—' },
      { head: '月付起价', cell: (a) => yuan(entryPrice(a)), num: true },
      { head: '节点数', cell: (a) => a.nodeCountText ?? '—', num: true },
    ],
    notes: [
      '线路类型来自品牌方公开资料，本站核对的是资料与官网是否一致，没有能力逐条验证物理线路。',
      '同一品牌的不同套餐可能使用不同线路，请到品牌资料页查看套餐说明。',
    ],
    articles: ['iepl-iplc-zhuanxian', 'wangaofeng-biansu', 'jichang-vpn-shi-shenme'],
    faq: [
      {
        q: 'IPLC 专线机场适合什么人？',
        a: '适合主要在晚高峰使用、对延迟波动比较敏感的人，例如视频会议、远程办公和实时性较强的应用。如果只是偶尔浏览网页，普通线路的低价套餐通常也够用。',
      },
      {
        q: '怎么确认一家机场真的用了 IPLC？',
        a: '用户很难直接验证物理线路，比较可行的办法是观察晚高峰（20:00–23:00）的延迟是否稳定、是否明显低于同价位的公网中转线路，并优先选择可以月付或有退款政策的品牌先试用。',
      },
    ],
  },
  {
    slug: 'pianyi-jichang',
    name: '便宜机场',
    title: '便宜机场 VPN：月付 ¥20 以内的套餐对照',
    description:
      '便宜机场 VPN 专题：按资料库价格筛出周期套餐月付不超过 ¥20 的机场 VPN，列出对应套餐、每月流量、折合每 GB 价格与年付小包价格，并说明低价套餐的常见限制。',
    keywords: ['便宜机场', '便宜 VPN', '低价机场 VPN', '便宜机场 VPN'],
    intro: [
      '「便宜」有两种算法：一种看每月最少要付多少钱，一种看每 GB 流量折合多少钱。前者适合用量小、只想保留一个可用工具的人，后者适合用量大的人。这张表把两种数字放在一起。',
      '表里的月付起价指常规周期套餐中最低的月付价格，不含标注为限时、试用、体验的小包（这些会在品牌资料页单独列出）。低价不代表划算：流量少、设备数受限、不参加优惠，都是低价套餐里常见的条件，购买前请看清备注。',
    ],
    criteria: '常规周期套餐的最低月付价格不超过 ¥20 的品牌。',
    sortNote: '按月付起价从低到高排列，价格相同时按资料库收录顺序。',
    filter: (a) => (entryPrice(a) ?? Infinity) <= 20,
    sort: (a, b) => entryPrice(a)! - entryPrice(b)! || a.rank - b.rank,
    columns: [
      { head: '月付起价', cell: (a) => yuan(entryPrice(a)), num: true },
      { head: '对应套餐', cell: (a) => a.entryPlan?.name ?? '—' },
      { head: '每月流量', cell: (a) => gb(a.entryPlan?.trafficGB), num: true },
      { head: '折合每 GB', cell: (a) => perGB(entryPrice(a), a.entryPlan?.trafficGB), num: true },
      { head: '年付小包', cell: (a) => (a.yearlyMini?.yearPrice !== undefined ? `${yuan(a.yearlyMini.yearPrice)}/年` : '—'), num: true },
    ],
    notes: [
      '折合每 GB 价格 = 月付价格 ÷ 每月流量，是本站根据资料库数字计算的，仅用于比较单价。',
      '使用优惠码后的实付金额会更低，各品牌优惠码与适用范围见优惠码汇总页。',
      '新品牌的低价套餐风险相对更高，首次购买建议只买月付。',
    ],
    articles: ['liuliang-taocan-zenme-xuan', 'yuefu-nianfu-zenme-xuan', 'jichang-paolu-fangpian'],
    faq: [
      {
        q: '便宜的机场 VPN 能用吗？',
        a: '能不能用取决于线路和节点负载，而不只是价格。低价套餐通常流量较少，适合网页浏览、AI 工具和偶尔看视频。建议先月付试用，并在晚高峰实际使用几天再决定是否续费。',
      },
      {
        q: '月付和年付小包哪个更省钱？',
        a: '年付小包折合到每月通常不到 ¥10，但每月流量也只有 40–80 GB 左右，且一次付清一年。用量小而稳定的人适合年付小包，用量不确定或第一次购买的人更适合月付。',
      },
    ],
  },
  {
    slug: 'daliuliang-jichang',
    name: '大流量机场',
    title: '大流量机场 VPN：每月 1000 GB 以上的套餐对照',
    description:
      '大流量机场 VPN 专题：筛出周期套餐最高档每月流量达到 1000 GB 的机场 VPN，对照最高档流量、月付价格与折合每 GB 价格，适合多设备家庭与重度视频用户参考。',
    keywords: ['大流量机场', '大流量 VPN', '大流量机场 VPN', '1TB 机场'],
    intro: [
      '每月几百 GB 的流量对多数人已经足够，但家庭多人共用、长期看 4K 视频或经常下载大文件的用户，一个月用掉 500 GB 以上并不少见。这个专题只看各品牌周期套餐里流量最大的一档。',
      '大流量套餐的每 GB 单价通常是该品牌最低的，但总价也最高。是否值得，取决于你是否真的用得完——资料库里多数品牌的周期流量每月重置，用不完的部分不会结转。',
    ],
    criteria: '周期套餐中流量最大的一档达到或超过每月 1000 GB 的品牌。',
    sortNote: '按最高档每月流量从大到小排列。',
    filter: (a) => (a.maxTrafficGB ?? 0) >= 1000,
    sort: (a, b) => b.maxTrafficGB! - a.maxTrafficGB! || a.rank - b.rank,
    columns: [
      { head: '最高档套餐', cell: (a) => topPlan(a)?.name ?? '—' },
      { head: '每月流量', cell: (a) => gb(topPlan(a)?.trafficGB), num: true },
      { head: '该档月付', cell: (a) => yuan(topPlan(a)?.prices['月付']), num: true },
      { head: '折合每 GB', cell: (a) => perGB(topPlan(a)?.prices['月付'], topPlan(a)?.trafficGB), num: true },
      { head: '设备数', cell: (a) => a.devices ?? '—' },
    ],
    notes: [
      '「不限速」是品牌方的套餐描述，实际速度受节点负载和本地网络影响。',
      '多数品牌的周期流量按月重置、不结转，买大流量档之前先估算真实用量。',
    ],
    articles: ['liuliang-taocan-zenme-xuan', 'jiedian-beilv-liuliang', 'yuefu-nianfu-zenme-xuan'],
    faq: [
      {
        q: '每月 1000 GB 流量大概能用多少？',
        a: '按常见码率估算，1080p 视频每小时约 2–3 GB，4K 视频每小时约 7–16 GB。1000 GB 大约相当于 60–140 小时的 4K 视频，或 300 小时以上的 1080p 视频。具体取决于平台码率和节点倍率。',
      },
      {
        q: '大流量套餐可以全家一起用吗？',
        a: '资料库里多数品牌标注不限同时在线设备数、所有设备共享同一份流量，这种情况下可以多设备共用；也有品牌按套餐限制设备数量。请在品牌资料页的「设备与客户端」一节确认。',
      },
    ],
  },
  {
    slug: 'buxianshi-liuliangbao',
    name: '不限时流量包',
    title: '不限时流量包机场 VPN：流量不过期的套餐对照',
    description:
      '不限时流量包机场 VPN 专题：列出资料库中提供「流量不过期、用完为止」一次性流量包的机场 VPN，对照各档流量与价格，并说明它与周期套餐的区别和适用人群。',
    keywords: ['不限时流量包', '永久流量机场', '不过期流量', '不限时流量包机场 VPN'],
    intro: [
      '不限时流量包是一次性购买的流量：没有每月重置，也没有到期日，用完为止。它适合使用频率很低的人——比如出差时才用、或者只作为备用线路——这类用户买周期套餐，大部分流量都会在月底作废。',
      '代价是单价。不限时流量包的每 GB 价格通常明显高于同品牌的周期套餐，部分品牌还会限制可同时使用的设备数。另外，「不过期」的前提是品牌持续运营，这一点和任何预付费服务一样需要自己判断。',
    ],
    criteria: '资料库「套餐与价格」中列有「不限时流量包（流量不过期，用完为止）」的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => a.hasUnlimitedPack,
    sort: byRank,
    columns: [
      { head: '不限时流量包（各档）', cell: (a) => packs(a, 'unlimited').map(packText).join(' ｜ ') || '—' },
      {
        head: '最小档折合每 GB',
        cell: (a) => {
          const p = packs(a, 'unlimited')[0];
          const price = p?.detail.match(/¥\s*([\d.]+)/)?.[1];
          return perGB(price ? parseFloat(price) : undefined, p?.trafficGB);
        },
        num: true,
      },
      { head: '周期套餐月付起价', cell: (a) => yuan(entryPrice(a)), num: true },
    ],
    notes: [
      '环球云的流量包有效期为 365 天，不属于「不限时」，因此没有列入本表。',
      '部分品牌的不限时流量包限制设备数或不参加优惠码活动，详见各品牌资料页。',
    ],
    articles: ['yuefu-nianfu-zenme-xuan', 'jiedian-beilv-liuliang', 'jichang-paolu-fangpian'],
    faq: [
      {
        q: '不限时流量包真的永久有效吗？',
        a: '「不限时」指流量没有到期日，前提是服务本身还在运营。品牌停止运营时，未用完的流量通常无法追回。因此不建议一次购买远超实际需要的大包。',
      },
      {
        q: '不限时流量包和年付小包怎么选？',
        a: '每月都会用一点的人，年付小包折合单价更低；几个月才用一次的人，不限时流量包更不容易浪费。两者都属于预付费，第一次购买建议从最小档开始。',
      },
    ],
  },
  {
    slug: 'nianfu-xiaobao',
    name: '年付小包',
    title: '年付小包机场 VPN：一年百元左右的轻量套餐',
    description:
      '年付小包机场 VPN 专题：对照资料库内各家机场 VPN 的年付轻量套餐，列出每月流量、年付价格与折合每月价格，含学生套餐，适合用量小、想长期保留一条线路的用户。',
    keywords: ['年付机场', '年付小包', '学生机场', '年付小包机场 VPN'],
    intro: [
      '年付小包是机场 VPN 里最常见的入门产品：一次付一年，价格多在 ¥80–¥120 之间，每月给 40–80 GB 流量，折合每月不到 ¥10。它的定位是「够用」，适合主要用来查资料、用 AI 工具、偶尔看视频的人。',
      '资料库里有两家品牌提供名称带「学生」的年付套餐（飞猫云学生版、环球云学生套餐），也一并列在表中。年付意味着把一年的风险一次付清，建议先用该品牌的月付套餐确认线路合适，再考虑年付。',
    ],
    criteria: '资料库「套餐与价格」中列有年付小包（或年付轻量版）且标明年付价格的品牌，取其中第一档。',
    sortNote: '按年付价格从低到高排列。',
    filter: (a) => a.yearlyMini?.yearPrice !== undefined,
    sort: (a, b) => a.yearlyMini!.yearPrice! - b.yearlyMini!.yearPrice! || a.rank - b.rank,
    columns: [
      { head: '年付小包', cell: (a) => a.yearlyMini?.name ?? '—' },
      { head: '每月流量', cell: (a) => gb(a.yearlyMini?.trafficGB), num: true },
      { head: '年付价格', cell: (a) => yuan(a.yearlyMini?.yearPrice), num: true },
      {
        head: '折合每月',
        cell: (a) => (a.yearlyMini?.yearPrice !== undefined ? `约 ¥${(a.yearlyMini.yearPrice / 12).toFixed(1)}` : '—'),
        num: true,
      },
      { head: '备注', cell: (a) => a.yearlyMini?.note ?? '—' },
    ],
    notes: [
      '年付小包通常不参加优惠码活动，具体以各品牌资料页「优惠码」一节为准。',
      '部分品牌的年付小包使用与主力套餐不同的线路（表中套餐名称里有标注）。',
    ],
    articles: ['yuefu-nianfu-zenme-xuan', 'liuliang-taocan-zenme-xuan', 'jichang-paolu-fangpian'],
    faq: [
      {
        q: '年付小包每月几十 GB 够用吗？',
        a: '网页浏览、即时通讯和 AI 工具每月通常用不到 20 GB；每天看一小时 1080p 视频，一个月大约 60–90 GB。以浏览和 AI 为主的用户够用，经常看视频的用户建议选周期套餐。',
      },
      {
        q: '学生套餐需要学生认证吗？',
        a: '资料库没有记录这两家品牌的学生认证要求。是否需要验证学生身份，请在购买前向官方客服确认。',
      },
    ],
  },
  {
    slug: 'clash-jichang',
    name: '支持 Clash 的机场',
    title: '支持 Clash 的机场 VPN：订阅获取方式对照',
    description:
      '支持 Clash 的机场 VPN 专题：对照资料库内各家机场 VPN 是否可导入 Clash / Mihomo、订阅链接的获取方式与支持的系统，说明官方客户端与第三方客户端的区别。',
    keywords: ['Clash 机场', '支持 Clash 的机场', 'Clash 订阅获取', '支持 Clash 的机场 VPN'],
    intro: [
      'Clash（及其后继内核 Mihomo）是使用最广的代理客户端之一，靠一条订阅链接导入全部节点和分流规则。很多用户选机场 VPN 时会先问一句：能不能导入 Clash？',
      '资料库收录的品牌都标注可以导入 Clash，但获取订阅链接的方式不同：多数品牌以官方客户端为主，订阅链接不在用户中心直接显示，需要购买后联系客服开通。如果你打算主要用 Clash 或小火箭，这一步最好在付款前就问清楚。',
    ],
    criteria: '资料库「设备与客户端」中「可导入 Clash」一项标注为支持的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => /支持/.test(a.clash ?? ''),
    sort: byRank,
    columns: [
      { head: '订阅链接获取方式', cell: (a) => a.subscription ?? '—' },
      { head: '支持系统', cell: (a) => a.systems ?? '—' },
    ],
    notes: [
      '订阅链接等同于账号凭证，不要发给别人，也不要粘贴到来历不明的「订阅转换」网站。',
      '官方客户端与第三方客户端使用的是同一套节点，区别主要在规则自定义能力和上手难度。',
    ],
    articles: ['clash-mihomo-rumen', 'dingyue-lianjie', 'shadowrocket-xiaohuojian', 'kehuduan-zenme-xuan'],
    faq: [
      {
        q: '为什么有的机场不直接显示订阅链接？',
        a: '以官方客户端为主的品牌通常把订阅链接作为可选功能，需要联系客服开通。这样做便于品牌统一维护节点，也能减少订阅链接被转卖和盗用。',
      },
      {
        q: '用官方客户端还是 Clash？',
        a: '新手用官方客户端更省事，登录即可连接。需要自定义分流规则、在软路由或多个客户端间共用配置的用户，更适合用 Clash / Mihomo 导入订阅。',
      },
    ],
  },
  {
    slug: 'ai-gongju-jichang',
    name: 'AI 工具可用的机场',
    title: 'ChatGPT、Claude 等 AI 工具：机场 VPN 标注情况对照',
    description:
      'AI 工具专题：对照资料库内各家机场 VPN 资料中标注可用的 AI 工具（ChatGPT、Claude、Gemini 等）与节点地区，并说明 AI 服务对出口地区和 IP 类型的常见要求。',
    keywords: ['ChatGPT 机场', 'Claude VPN', 'AI 工具 VPN', 'AI 工具机场 VPN'],
    intro: [
      'AI 工具对网络的要求和看视频不一样：它几乎不占带宽，但对出口地区和 IP 的「干净程度」比较挑剔。同一家机场，换一个地区的节点，结果可能完全不同。',
      '下表整理的是各品牌资料里列出的 AI 工具，属于品牌方的标注，不是本站的持续监测结果。少数品牌有站长的实际打开记录，会在品牌资料页的「流媒体与 AI」和「节点测速与实测」两节注明日期与节点。',
    ],
    criteria: '资料库「流媒体与 AI」中「AI 工具」一项有内容的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => !!a.aiTools,
    sort: byRank,
    columns: [
      { head: '资料中列出的 AI 工具', cell: (a) => a.aiTools ?? '—' },
      { head: '节点地区', cell: (a) => a.regions.join('、') + (a.regionsOpen ? ' 等' : '') },
    ],
    notes: [
      '所有品牌资料都注明：流媒体与 AI 工具的可用性不作持续保证，以实测为准。',
      'AI 服务商会调整地区政策与风控规则，今天可用的节点不代表长期可用。',
      '请遵守所使用 AI 服务的用户协议与所在地法律法规。',
    ],
    articles: ['liumeiti-ai-jiesuo', 'yanchi-doudong-daikuan', 'jichang-vpn-shi-shenme'],
    faq: [
      {
        q: '用 AI 工具选哪个地区的节点？',
        a: '一般选择该 AI 服务正式开放的国家或地区，例如美国、日本、新加坡、台湾。香港节点对部分 AI 服务不可用，这是服务商的地区政策决定的，与机场线路质量无关。',
      },
      {
        q: '为什么同一个节点有时能用、有时不能用？',
        a: 'AI 服务商会根据 IP 的使用情况动态调整风控。共享节点被大量用户同时使用时，更容易触发验证或限制。更换同地区的其他节点，通常可以恢复。',
      },
    ],
  },
  {
    slug: 'liumeiti-jichang',
    name: '流媒体机场',
    title: '流媒体机场 VPN：Netflix、Disney+ 等标注情况对照',
    description:
      '流媒体机场 VPN 专题：对照各机场 VPN 资料中标注支持的流媒体平台（Netflix、Disney+、YouTube 等），并说明流媒体解锁与带宽、出口 IP 类型之间的关系。',
    keywords: ['流媒体机场', 'Netflix 机场', '流媒体解锁 VPN', '流媒体机场 VPN'],
    intro: [
      '看流媒体需要同时满足两个条件：一是平台认可出口 IP 所在的地区（俗称「解锁」），二是带宽足够支撑想看的清晰度。前者决定能不能看、能看哪个区的片库，后者决定清不清楚、卡不卡。',
      '下表是各品牌资料里列出的流媒体平台，同样属于品牌方标注。解锁状态变化很快，流媒体平台会定期封禁数据中心 IP 段，所以请把这张表当作「品牌声称支持什么」，实际效果以自己的测试为准。',
    ],
    criteria: '资料库「流媒体与 AI」中「流媒体」一项有内容的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => !!a.streaming,
    sort: byRank,
    columns: [
      { head: '资料中列出的流媒体', cell: (a) => a.streaming ?? '—' },
      { head: '节点地区', cell: (a) => a.regions.join('、') + (a.regionsOpen ? ' 等' : '') },
    ],
    notes: [
      '所有品牌资料都注明：流媒体与 AI 工具的可用性不作持续保证，以实测为准。',
      '延迟低不等于看视频流畅，清晰度取决于带宽；本站的延迟实测图不含带宽数据。',
    ],
    articles: ['liumeiti-ai-jiesuo', 'yanchi-doudong-daikuan', 'liuliang-taocan-zenme-xuan'],
    faq: [
      {
        q: '为什么能打开 Netflix 却只能看自制剧？',
        a: '这说明平台识别出了代理或数据中心 IP，只开放全球版权内容。需要更换到平台认可的节点（通常是原生 IP 或家宽 IP 节点）才能看到完整的地区片库。',
      },
      {
        q: '看 4K 视频需要多少带宽和流量？',
        a: '4K 视频一般需要 15–25 Mbps 的稳定带宽，每小时消耗约 7–16 GB 流量。经常看 4K 的用户应同时关注节点带宽和套餐流量。',
      },
    ],
  },
  {
    slug: 'dingzhi-zhuanxian',
    name: '独享与定制线路',
    title: '独享定制线路机场 VPN：独立 IP 与家宽 IP 方案对照',
    description:
      '独享与定制线路专题：对照提供独享带宽、独立公网 IP 或家宽 IP 定制方案的机场 VPN，列出流量、价格与交付说明，适合跨境电商、独立站与直播等固定 IP 场景参考。',
    keywords: ['独享专线', '家宽 IP', '独立 IP VPN', 'TikTok 专线'],
    intro: [
      '普通机场套餐里的节点是多人共享的：出口 IP 相同，带宽也共用。跨境电商店铺、独立站后台、社交媒体账号运营这类场景，往往需要长期固定且不与他人共用的出口 IP，这就是独享或定制线路的用途。',
      '资料库里有十余家品牌提供这类方案，价格多在每月 ¥550–¥700，通常包含独立带宽和独立公网 IP，部分标注为原生或家宽 IP，交付需要 2–3 个工作日。这类方案配置差异很大，表中内容只是公开报价，细节需要与客服确认。',
    ],
    criteria: '资料库「套餐与价格」中列有「独享 / 定制线路」或「独享专线」的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => a.hasCustomLine,
    sort: byRank,
    columns: [
      { head: '方案名称', cell: (a) => packs(a, 'custom').map((p) => p.name).join('；') || '—' },
      { head: '流量与价格（资料库原文）', cell: (a) => packs(a, 'custom').map((p) => p.detail).join('；') || '—' },
    ],
    notes: [
      '「原生 IP」「家宽 IP」为品牌方描述，本站未做独立验证。',
      '定制线路多为按配置报价，表中价格以资料库核对日的公开报价为准。',
      '请遵守相关平台的服务条款与所在地法律法规。',
    ],
    articles: ['liumeiti-ai-jiesuo', 'iepl-iplc-zhuanxian', 'vpn-jiasuqi-jichang-zijian'],
    faq: [
      {
        q: '独享线路和普通套餐有什么区别？',
        a: '普通套餐的节点由多人共享出口 IP 与带宽；独享线路为单个用户分配独立带宽和独立公网 IP，IP 不会因为其他用户的行为而被平台风控，但价格通常是普通套餐的十倍以上。',
      },
      {
        q: '什么是家宽 IP？',
        a: '家宽 IP 指归属于住宅宽带运营商的 IP 地址，区别于数据中心 IP。一些平台对数据中心 IP 的风控更严格，因此对账号环境要求高的业务会选择家宽 IP。',
      },
    ],
  },
  {
    slug: 'duodiqu-jiedian',
    name: '多地区节点机场',
    title: '多地区节点机场 VPN：覆盖 5 个以上地区的品牌',
    description:
      '多地区节点机场 VPN 专题：筛出节点覆盖超过香港、台湾、日本、新加坡、美国五个常见地区的机场 VPN，对照节点地区与节点数量，适合需要欧洲、东南亚或南美节点的用户。',
    keywords: ['多地区节点', '全球节点机场', '欧洲节点 VPN', '多地区节点机场 VPN'],
    intro: [
      '资料库里多数机场 VPN 的节点集中在五个地区：香港、台湾、日本、新加坡和美国。这五个地区已经能覆盖绝大部分使用场景，但有些需求必须用到其他地区——比如访问只在欧洲提供的服务、查看韩国或东南亚的本地内容、或者测试某个国家的网站访问效果。',
      '这个专题列出节点地区超过五个的品牌。需要注意，冷门地区的节点数量通常只有 1–3 个，带宽和稳定性未必与主力地区一致。',
    ],
    criteria: '资料库「节点地区」列出的地区超过 5 个，或注明另有其他地区的品牌。',
    sortNote: '表内顺序为资料库收录顺序。',
    filter: (a) => a.regions.length > 5 || a.regionsOpen,
    sort: byRank,
    columns: [
      { head: '节点地区（资料库原文）', cell: (a) => a.regionsText ?? '—' },
      { head: '节点数', cell: (a) => a.nodeCountText ?? '—', num: true },
    ],
    notes: [
      '节点地区与数量来自品牌方资料和客户端截图，品牌会不定期增减节点。',
      '有些品牌注明「其他地区需联系客服增加」，这类情况未计入本表。',
    ],
    articles: ['jichang-vpn-shi-shenme', 'yanchi-doudong-daikuan', 'liumeiti-ai-jiesuo'],
    faq: [
      {
        q: '节点地区越多越好吗？',
        a: '不一定。多数人日常只会用到两三个地区，节点多不代表每个节点的带宽充足。地区数量应该服务于你的具体需求，而不是作为单独的比较指标。',
      },
      {
        q: '为什么欧美节点延迟明显更高？',
        a: '延迟主要由物理距离决定。到香港、日本、新加坡等亚洲地区的节点通常只有几十毫秒，到美国要高出一截，到欧洲更高。这是正常现象，不代表线路有问题。另外，不同客户端测量延迟的方法不同，数字只适合在同一客户端内比较。',
      },
    ],
  },
];

export const getTopic = (slug: string) => TOPICS.find((t) => t.slug === slug);

/** 按专题口径从给定的品牌列表里筛选并排序 */
export const pickAirports = (t: Topic, all: Airport[]): Airport[] => {
  const list = all.filter(t.filter);
  return t.sort ? [...list].sort(t.sort) : list;
};

export const topicUrl = (t: Topic) => `/zhuanti/${t.slug}/`;
