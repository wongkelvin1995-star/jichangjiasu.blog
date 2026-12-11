import { getCollection, type CollectionEntry } from 'astro:content';
import { CATEGORY_IDS, type CategoryId } from '../consts.ts';

export type Article = CollectionEntry<'articles'>;

/** 全部文章：先按发布日期（新→旧），同日按栏目顺序与栏目内 order */
export async function getArticles(): Promise<Article[]> {
  const all = await getCollection('articles');
  return all.sort(
    (a, b) =>
      b.data.pubDate.valueOf() - a.data.pubDate.valueOf() ||
      a.data.order - b.data.order ||
      CATEGORY_IDS.indexOf(a.data.category) - CATEGORY_IDS.indexOf(b.data.category) ||
      a.id.localeCompare(b.id),
  );
}

export async function getArticlesByCategory(cat: CategoryId): Promise<Article[]> {
  const all = await getCollection('articles', (e) => e.data.category === cat);
  return all.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export const articleUrl = (a: Article) => `/${a.data.category}/${a.id}/`;

export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

export const modifiedOf = (a: Article) => a.data.updatedDate ?? a.data.pubDate;
