# 机场加速 · jichangjiasu.blog

VPN 网络知识、机场 VPN 品牌资料与网络性能数据的静态博客。
Astro 7 + TypeScript + SSG，零运行时依赖：不加载任何第三方脚本、字体或统计。

## 常用命令

```powershell
npm install        # 安装依赖（Node ≥ 22.23）
npm run dev        # 本地预览 http://localhost:4321
npm run build      # 生成静态站点到 dist/
npm run audit      # 对 dist/ 做全站审计
npm run verify     # 类型检查 + 构建 + 审计，一步完成（发布前跑这个）
```

`dist/` 是纯静态文件，可部署到任何静态托管（Cloudflare Pages、Vercel、Netlify、Nginx 等）。
构建命令 `npm run build`，输出目录 `dist`。站点网址在 `astro.config.mjs` 与 `src/consts.ts` 中。

## 内容原则（写进了代码与审计）

- **第三方编辑视角**：本站不运营任何服务；品牌自述会标明「品牌方自述」。
- **只提取、不补全**：资料库里没有的字段显示为「—」或「资料库未记录」。
- **不评分、不排名**：资料库的序号显示为「收录序号」；JSON-LD 不输出评分标记，审计会拦截评分类措辞。
- **测速标明来源**：站长实测 / 站长提供的截图 / 品牌方提供，三类分开呈现，图表只画已有数据。
- **推广关系公开**：所有推广链接带 `rel="sponsored nofollow noopener"` 和可见的「推广」标签。

## 更新品牌资料

1. 用新版资料库的全文覆盖 `src/data/airports.source.txt`（格式保持不变：总表 + 每个品牌十个小节）。
2. 新增品牌时，在 `src/data/slugs.ts` 里为它补一个 slug（名称要与总表「机场」一列完全一致）。
3. 运行 `npm run verify`。

解析器（`src/lib/parse.ts`）会在以下情况直接让构建失败，而不是生成错误页面：
品牌没有 slug、小节不是 10 个、总表与正文的推广链接不一致、slug 重复。
审计还会逐家核对页面上的标题、推广链接、优惠码、月付起价、核对日期和实测数字是否与资料库一致。

## 添加实测截图（可选）

把原始截图放到 `public/images/shice/<品牌 slug>.webp`（或 `.png` / `.jpg`），
对应品牌页的「节点测速与实测」一节会自动显示，并用资料库里的「图片说明」作为 alt 文本。
没有图片时不显示任何占位图。

## 写文章

在 `src/content/articles/` 新建 `<slug>.md`，网址为 `/<category>/<slug>/`。frontmatter 字段见 `src/content.config.ts`：

```yaml
title: 标题（8–45 字）
description: 摘要（60–160 字，同时用作 meta description）
category: vpn-zhishi | kehuduan | xuangou
pubDate: 2026-12-11
updatedDate: 2026-12-20   # 可选，修改后填写
order: 9                  # 栏目内排序
keywords: [关键词一, 关键词二]
points: [本文要点一, 本文要点二]
faq:
  - q: 问题
    a: 回答
topics: [iepl-zhuanxian]  # 文末关联的专题 slug
```

正文从 `##` 开始写（H1 由模板输出）。专题定义在 `src/lib/topics.ts`，每个专题是一条写明的筛选口径加一张对照表。

## 关键词分工（避免页面互相抢词）

一个关键词只由一个页面承接，其他页面可以在正文里提到它并链接过去，但标题、H1、小标题不再使用。`npm run audit` 的「关键词分工」一组会逐页检查，违反时构建验收失败。

| 关键词 | 承接页 |
|---|---|
| 机场加速、VPN、机场 VPN | 首页 `/` |
| VPN 推荐、机场 VPN 推荐、VPN 机场推荐 | `/vpn-tuijian/` |
| VPN 加速器 | `/xuangou/vpn-jiasuqi-jichang-zijian/` |
| VPN 是什么 | `/vpn-zhishi/vpn-shi-shenme/` |
| 机场 VPN 是什么 | `/vpn-zhishi/jichang-vpn-shi-shenme/` |
| 机场 VPN 怎么选 | `/xuangou/jichang-vpn-zenme-xuan/` |
| 机场 VPN 品牌库 | `/jichang/` |
| 机场 VPN 优惠码 | `/youhuima/` |
| 各品牌名（如「灵动云」） | 该品牌自己的 `/jichang/<slug>/` |

写新文章或改标题前先对一下这张表：想用表里的词，就去加强承接页，不要另起一页。要调整分工，改 `scripts/audit.mjs` 里的 `KEYWORD_OWNERS`。

## Bing 收录

1. **验证站点**：在 [Bing Webmaster Tools](https://www.bing.com/webmasters) 添加站点，把验证码填进 `.env` 的 `PUBLIC_BING_SITE_VERIFICATION`（参考 `.env.example`），重新构建发布。
2. **提交 sitemap**：`https://jichangjiasu.blog/sitemap.xml`（`robots.txt` 里已声明）。`lastmod` 取自真实的资料核对日期与文章更新日期。
3. **IndexNow**：密钥文件在 `public/` 下（32 位十六进制文件名），上线后可访问 `https://jichangjiasu.blog/<密钥>.txt`。

```powershell
npm run indexnow                               # 预览将提交的网址，不发请求
npm run indexnow -- --submit                   # 提交全部网址
npm run indexnow -- --submit --since 2026-12-09  # 只提交该日期之后更新的网址
```

## 目录

```
src/data/airports.source.txt   品牌资料库源文件（唯一数据来源）
src/data/slugs.ts              品牌名 → 网址 slug
src/lib/parse.ts               资料库解析器
src/lib/render.ts              资料块 → 语义化 HTML（价格表、资料表）
src/lib/topics.ts              专题定义
src/lib/chart.ts               延迟条形图（内联 SVG）
src/lib/seo.ts                 JSON-LD 结构化数据
src/lib/routes.ts              sitemap 与站内搜索共用的页面清单
src/content/articles/          原创文章（Markdown）
src/pages/                     页面与 sitemap / robots / rss / search.json 端点
scripts/audit.mjs              全站审计
scripts/indexnow.mjs           IndexNow 提交
scripts/make-assets.mjs        生成 favicon / logo / OG 图
```
