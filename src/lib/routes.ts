// 全站可索引页面清单：sitemap.xml 与站内搜索索引共用。
// lastmod 取真实日期：品牌页用资料核对日期，文章用更新日期，数据聚合页用二者中较新的一个。
import { CATEGORIES, CATEGORY_IDS, SITE } from '../consts.ts';
import { airports, airportUrl, AIRPORT_COUNT, DATA_UPDATED } from './airports.ts';
import { getArticles, articleUrl, fmtDate, modifiedOf } from './articles.ts';
import { TOPICS, topicUrl } from './topics.ts';

export interface Route {
  path: string;
  lastmod: string;
  /** 站内搜索用 */
  kind: '页面' | '品牌' | '文章' | '专题' | '栏目';
  title: string;
  description: string;
  keywords: string;
}

const later = (a: string, b: string) => (a > b ? a : b);

export async function getRoutes(): Promise<Route[]> {
  const articles = await getArticles();
  const newestArticle = articles.map((a) => fmtDate(modifiedOf(a))).sort().pop() ?? SITE.launched;
  const dataDate = later(DATA_UPDATED, SITE.launched);
  const siteDate = later(dataDate, newestArticle);

  const routes: Route[] = [
    { path: '/', lastmod: siteDate, kind: '页面', title: `${SITE.name}首页`, description: SITE.description, keywords: 'VPN 机场 VPN 机场加速' },
    {
      path: '/vpn-tuijian/',
      lastmod: dataDate,
      kind: '页面',
      title: `VPN 推荐与机场 VPN 推荐：${AIRPORT_COUNT} 家参数对比与选择方法`,
      description: '月付起价、流量、节点、线路与优惠码的对比表，以及按需求查找的入口。',
      keywords: 'VPN 推荐 机场 VPN 推荐 VPN 机场推荐 对比',
    },
    {
      path: '/jichang/',
      lastmod: dataDate,
      kind: '页面',
      title: '机场 VPN 品牌库',
      description: `${AIRPORT_COUNT} 家机场 VPN 的套餐价格、线路节点、客户端与优惠码资料。`,
      keywords: '机场 VPN 品牌 资料库 机场推荐',
    },
    {
      path: '/cesu/',
      lastmod: dataDate,
      kind: '页面',
      title: '机场 VPN 节点测速数据',
      description: '节点延迟实测、站长测速记录与品牌方提供的测速。',
      keywords: '测速 延迟 节点 实测 晚高峰',
    },
    {
      path: '/youhuima/',
      lastmod: dataDate,
      kind: '页面',
      title: '机场 VPN 优惠码汇总',
      description: '各品牌优惠码、折扣与适用范围。',
      keywords: '优惠码 折扣码 优惠券',
    },
    { path: '/zhuanti/', lastmod: dataDate, kind: '页面', title: '机场 VPN 专题', description: '按线路、价格、流量与用途筛选的对照表。', keywords: '专题' },
    ...CATEGORY_IDS.map(
      (id): Route => ({
        path: `/${id}/`,
        lastmod: later(
          SITE.launched,
          articles
            .filter((a) => a.data.category === id)
            .map((a) => fmtDate(modifiedOf(a)))
            .sort()
            .pop() ?? SITE.launched,
        ),
        kind: '栏目',
        title: CATEGORIES[id].title,
        description: CATEGORIES[id].description,
        keywords: CATEGORIES[id].name,
      }),
    ),
    ...TOPICS.map(
      (t): Route => ({
        path: topicUrl(t),
        lastmod: dataDate,
        kind: '专题',
        title: t.title,
        description: t.description,
        keywords: t.keywords.join(' '),
      }),
    ),
    ...airports.map(
      (a): Route => ({
        path: airportUrl(a),
        lastmod: a.updated,
        kind: '品牌',
        title: a.title,
        description: a.description,
        keywords: [a.name, a.listName, a.enName, a.aliases, a.coupon, a.slug].filter(Boolean).join(' '),
      }),
    ),
    ...articles.map(
      (a): Route => ({
        path: articleUrl(a),
        lastmod: fmtDate(modifiedOf(a)),
        kind: '文章',
        title: a.data.title,
        description: a.data.description,
        keywords: a.data.keywords.join(' '),
      }),
    ),
    { path: '/about/', lastmod: SITE.launched, kind: '页面', title: `关于${SITE.name}`, description: '本站的定位、内容来源与更新方式。', keywords: '关于' },
    { path: '/bianji-zhunze/', lastmod: SITE.launched, kind: '页面', title: '编辑准则', description: '资料怎么核对、数据怎么呈现。', keywords: '编辑准则 原则' },
    { path: '/tuiguang-shengming/', lastmod: SITE.launched, kind: '页面', title: '推广声明', description: '本站与品牌的商业关系说明。', keywords: '推广 声明 佣金 affiliate' },
    { path: '/yinsi/', lastmod: SITE.launched, kind: '页面', title: '隐私说明', description: '本站收集什么、不收集什么。', keywords: '隐私' },
  ];
  return routes;
}
