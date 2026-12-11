import type { APIRoute } from 'astro';
import { abs } from '../lib/seo.ts';
import { getRoutes } from '../lib/routes.ts';

export const GET: APIRoute = async () => {
  const routes = await getRoutes();
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    routes.map((r) => `  <url><loc>${abs(r.path)}</loc><lastmod>${r.lastmod}</lastmod></url>`).join('\n') +
    `\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
