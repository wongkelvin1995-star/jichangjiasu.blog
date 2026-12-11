import type { APIRoute } from 'astro';
import { getRoutes } from '../lib/routes.ts';

// 站内搜索索引：只含标题、摘要与关键词，供 /search/ 页面在浏览器本地匹配。
export const GET: APIRoute = async () => {
  const routes = await getRoutes();
  const index = routes.map((r) => ({ u: r.path, k: r.kind, t: r.title, d: r.description, w: r.keywords }));
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
