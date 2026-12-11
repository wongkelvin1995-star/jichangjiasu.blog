// 全站常量：站点信息、导航、栏目定义。改站名 / 域名 / 导航只需要动这一个文件。

export const SITE = {
  name: '机场加速',
  domain: 'jichangjiasu.blog',
  url: 'https://jichangjiasu.blog',
  tagline: 'VPN 网络知识 · 机场 VPN 资料库',
  description:
    '机场加速是独立的第三方 VPN 科技博客：整理 34 家机场 VPN 的套餐价格、线路节点与实测延迟数据，并持续更新 VPN 网络知识、客户端教程与 VPN 推荐选购指南。',
  locale: 'zh-CN',
  editor: '机场加速编辑部',
  /** 站点首次上线日期（文章与静态页面的默认发布日期） */
  launched: '2026-12-11',
  ogImage: '/og-default.png',
} as const;

export type CategoryId = 'vpn-zhishi' | 'kehuduan' | 'xuangou';

export const CATEGORIES: Record<CategoryId, { name: string; title: string; description: string; intro: string }> = {
  'vpn-zhishi': {
    name: 'VPN 知识',
    title: 'VPN 网络知识百科：原理、专线、协议与测速',
    description:
      'VPN 网络知识百科：VPN 与机场 VPN 的工作原理、IEPL / IPLC 专线、代理协议、节点倍率与流量规则、延迟与带宽测速方法，一篇讲清一个概念。',
    intro:
      '这一栏是本站的网络技术百科。每篇文章只讲清一个概念：VPN 和机场 VPN 到底是什么、专线和中转有什么区别、协议怎么选、测速数字该怎么读。文章不依赖任何品牌，读完再去看品牌资料页，会更容易分辨哪些参数真正影响使用体验。',
  },
  kehuduan: {
    name: '客户端教程',
    title: 'VPN 客户端教程：Clash、小火箭与订阅链接',
    description:
      'VPN 客户端教程：Clash / Mihomo 订阅导入与规则模式、Shadowrocket 小火箭用法、订阅链接的获取与保管、TUN 模式与系统代理的区别，以及各平台客户端怎么选。',
    intro:
      '机场 VPN 的服务端由品牌方维护，用户真正每天接触的是客户端。这一栏整理主流客户端的概念与用法：订阅链接是什么、规则模式和全局模式差在哪里、TUN 模式解决什么问题，以及 Windows、macOS、Android、iOS 各平台常见的客户端选择。',
  },
  xuangou: {
    name: '选购指南',
    title: 'VPN 推荐选购指南：机场 VPN 怎么选、怎么避坑',
    description:
      'VPN 推荐与机场 VPN 选购指南：按流量、线路、价格和使用场景挑选的方法，VPN 加速器、机场与自建方案的区别，以及长周期付费前的风险检查清单。',
    intro:
      '这一栏不做「第一名」式的结论，只给方法：怎样估算自己每月需要多少流量、看套餐时该比较哪些字段、VPN 加速器与机场各适合谁，以及付费之前应该核对的风险点。方法配合品牌资料库里的真实数据使用。',
  },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export const NAV: { label: string; href: string; match: string }[] = [
  { label: '首页', href: '/', match: 'home' },
  { label: 'VPN 推荐', href: '/vpn-tuijian/', match: 'vpn-tuijian' },
  { label: '机场 VPN 品牌库', href: '/jichang/', match: 'jichang' },
  { label: 'VPN 知识', href: '/vpn-zhishi/', match: 'vpn-zhishi' },
  { label: '客户端教程', href: '/kehuduan/', match: 'kehuduan' },
  { label: '选购指南', href: '/xuangou/', match: 'xuangou' },
  { label: '节点测速', href: '/cesu/', match: 'cesu' },
  { label: '专题', href: '/zhuanti/', match: 'zhuanti' },
  { label: '优惠码', href: '/youhuima/', match: 'youhuima' },
];

/** 推广链接统一使用的 rel：sponsored 向搜索引擎声明商业关系 */
export const AFF_REL = 'sponsored nofollow noopener';
export const EXT_REL = 'nofollow noopener';
