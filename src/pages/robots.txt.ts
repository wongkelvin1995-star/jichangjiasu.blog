import type { APIRoute } from 'astro';
import { SITE } from '../consts.ts';

// 全站允许抓取。站内搜索结果页通过 <meta name="robots" content="noindex"> 排除，
// 不在这里 Disallow，否则爬虫读不到 noindex。
export const GET: APIRoute = () => {
  const body = [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${SITE.url}/sitemap.xml`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
