// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';

/**
 * 给 Markdown 文章里的表格包一层可横向滚动的容器，
 * 避免窄屏上表格把页面撑宽（移动端优先）。
 * @type {import('satteri').HastPluginDefinition}
 */
const wrapTables = {
  name: 'wrap-tables',
  element: {
    filter: ['table'],
    visit(node, ctx) {
      ctx.wrapNode(node, { raw: '<div class="table-wrap"></div>' });
    },
  },
};

// 机场加速 · jichangjiasu.blog
// 纯静态输出（SSG）。sitemap.xml / robots.txt / rss.xml 均由 src/pages 下的端点生成，
// 以便 lastmod 取自真实的资料更新日期，而不是构建时间。
export default defineConfig({
  site: 'https://jichangjiasu.blog',
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
    inlineStylesheets: 'auto',
  },
  compressHTML: true,
  markdown: {
    syntaxHighlight: false,
    processor: satteri({ hastPlugins: [wrapTables] }),
  },
});
