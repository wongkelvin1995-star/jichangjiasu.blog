import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { CATEGORIES, SITE } from '../consts.ts';
import { getArticles, articleUrl } from '../lib/articles.ts';

export const GET: APIRoute = async (context) => {
  const articles = await getArticles();
  return rss({
    title: `${SITE.name} - ${SITE.tagline}`,
    description: SITE.description,
    site: context.site ?? SITE.url,
    items: articles.map((a) => ({
      title: a.data.title,
      description: a.data.description,
      link: articleUrl(a),
      pubDate: a.data.pubDate,
      categories: [CATEGORIES[a.data.category].name, ...a.data.keywords],
    })),
    customData: `<language>zh-cn</language>`,
  });
};
